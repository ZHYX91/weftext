use crate::{Cell, NativeValue, Result, query_checkpoint};
use std::{collections::BTreeMap, iter::Enumerate, vec::IntoIter};

pub(crate) enum RowExpansion<'a> {
    Single(Option<&'a str>),
    Array {
        base_key: &'a str,
        binding: &'a str,
        items: Enumerate<IntoIter<NativeValue>>,
    },
}

pub(crate) enum RowExpansionStep {
    Row(String),
    Done,
    BudgetExhausted,
}

impl<'a> RowExpansion<'a> {
    pub(crate) fn single(key: &'a str) -> Self {
        Self::Single(Some(key))
    }

    pub(crate) fn array(base_key: &'a str, binding: &'a str, values: Vec<NativeValue>) -> Self {
        Self::Array {
            base_key,
            binding,
            items: values.into_iter().enumerate(),
        }
    }

    /// The caller evaluates each candidate against the same input cells. Only
    /// the item binding changes, and its updated value is never a base column.
    pub(crate) fn advance(
        &mut self,
        cells: &mut BTreeMap<String, Cell>,
        retained: usize,
        limit: usize,
    ) -> Result<RowExpansionStep> {
        let pending = match self {
            Self::Single(key) => key.is_some(),
            Self::Array { items, .. } => items.len() != 0,
        };
        if !pending {
            return Ok(RowExpansionStep::Done);
        }
        query_checkpoint()?;
        if retained >= limit {
            return Ok(RowExpansionStep::BudgetExhausted);
        }
        let key = match self {
            Self::Single(key) => key.take().expect("checked pending key").into(),
            Self::Array {
                base_key,
                binding,
                items,
            } => {
                let (index, value) = items.next().expect("checked pending value");
                let value = Cell::value(value);
                if let Some(slot) = cells.get_mut(*binding) {
                    *slot = value;
                } else {
                    cells.insert((*binding).into(), value);
                }
                format!("{base_key}/item/{index}")
            }
        };
        Ok(RowExpansionStep::Row(key))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{DataErrorKind, with_query_stop};
    use std::sync::{
        Arc,
        atomic::{AtomicBool, Ordering},
    };

    #[test]
    fn checks_cancellation_and_budget_before_rebinding_an_item() {
        let mut rows = RowExpansion::array(
            "note",
            "item",
            vec![NativeValue::Int("7".into()), NativeValue::Int("8".into())],
        );
        let mut cells = BTreeMap::new();
        let stop = Arc::new(AtomicBool::new(false));
        with_query_stop(stop.clone(), || {
            assert!(matches!(
                rows.advance(&mut cells, 0, 1).unwrap(),
                RowExpansionStep::Row(key) if key == "note/item/0"
            ));
            assert!(matches!(
                rows.advance(&mut cells, 1, 1).unwrap(),
                RowExpansionStep::BudgetExhausted
            ));
            stop.store(true, Ordering::Release);
            assert!(matches!(
                rows.advance(&mut cells, 1, 1),
                Err(error) if error.kind() == DataErrorKind::Unavailable
            ));
            assert!(
                matches!(&cells["item"], Cell::Value { value: NativeValue::Int(value) } if value == "7")
            );
        });
        assert!(matches!(
            rows.advance(&mut cells, 1, 2).unwrap(),
            RowExpansionStep::Row(key) if key == "note/item/1"
        ));
        assert!(matches!(
            rows.advance(&mut cells, 2, 2).unwrap(),
            RowExpansionStep::Done
        ));
    }
}
