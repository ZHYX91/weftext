import type { QueryPlan } from "./query-plan";
import { message, UiError } from "./ui-locale";
import { resolveShape, type Shape, type DataSchema } from "./native-value-form";

export type QueryGroup = NonNullable<QueryPlan["group"]>;
export type AggregateOp = QueryGroup["aggregates"][number]["op"];
type Field = { key: string; expr: string };
type GroupColumn = QueryGroup["keys"][number] | QueryGroup["aggregates"][number];

/** Keep direct sorts attached to their output while a name is being edited. */
export function groupColumnRenamer(plan: QueryPlan): (column: GroupColumn, name: string) => void {
    const bindings = new WeakMap<QueryPlan["order"][number], GroupColumn>();
    return (column, name) => {
        const columns = [...plan.group?.keys ?? [], ...plan.group?.aggregates ?? []];
        for (const order of plan.order) {
            const bound = bindings.get(order);
            if (bound && (!columns.includes(bound) || order.expr !== bound.name)) bindings.delete(order);
            if (!bindings.has(order)) {
                const matches = columns.filter(candidate => candidate.name === order.expr);
                if (matches.length === 1 && /^[A-Za-z_][A-Za-z0-9_]*$/.test(order.expr))
                    bindings.set(order, matches[0]);
            }
        }
        // Preserve bindings through an incomplete or temporarily duplicate name.
        // Computed author CEL is not a direct column reference and stays intact.
        for (const order of plan.order)
            if (bindings.get(order) === column) order.expr = name;
        column.name = name;
    };
}

/** Mirrors compile_aggregate for known shapes. Computed expressions remain for Core to check. */
export function supportsAggregate(op: AggregateOp, shape: Shape | undefined, schema: DataSchema): boolean {
    if (!shape || ["count", "countValues", "countDistinct"].includes(op)) return true;
    const type = resolveShape(shape, schema);
    if (op === "sum" || op === "avg")
        return type.kind === "scalar" && ["int", "decimal", "exact_decimal"].includes(type.semantic);
    return type.kind === "enum" || type.kind === "scalar" && !["none", "schema_ref"].includes(type.semantic);
}

function unusedName(group: QueryGroup, base: string): string {
    const names = new Set([...group.keys, ...group.aggregates].map(item => item.name));
    let name = base, suffix = 2;
    while (names.has(name)) name = base + "_" + suffix++;
    return name;
}

/** Preserve all authored aliases, expressions and order when adding a grouping key. */
export function groupWithKey(original: QueryGroup | undefined, key?: Field): QueryGroup {
    const group: QueryGroup = { keys: [...original?.keys ?? []], aggregates: [...original?.aggregates ?? []] };
    if (key && !group.keys.some(item => item.expr === key.expr))
        group.keys.push({ name: unusedName(group, key.key), expr: key.expr });
    return group;
}

export function extendQueryGroup(original: QueryGroup | undefined, key: Field | undefined, op: AggregateOp, value?: Field) {
    const group = groupWithKey(original, key);
    const expr = op === "count" ? undefined : value?.expr;
    if (op !== "count" && !expr) throw new UiError(message("error.data.query.aggregateExpressionRequired"));
    let metric = group.aggregates.find(item => item.op === op && (item.expr ?? undefined) === expr);
    if (!metric) {
        const name = unusedName(group, op === "count" ? "count" : op + "_" + value!.key);
        metric = expr === undefined ? { name, op } : { name, op, expr };
        group.aggregates.push(metric);
    }
    return { group, metric: metric.name };
}
