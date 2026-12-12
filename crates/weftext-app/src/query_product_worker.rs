use super::*;
use base64::Engine as _;
use std::collections::BTreeMap;
use weftext_engine::{FrozenQueryProduct, FrozenQuerySource, StyleModule};

pub(super) const BATCH_NOTES: usize = 96;
const MAX_FILES_BYTES: usize = 64 * 1024 * 1024;

pub(super) fn build_identity() -> Option<&'static str> {
    // A package version does not identify a compiler image. In particular,
    // the Linux broker reselects an administrator-pinned image on each launch.
    #[cfg(windows)]
    {
        crate::artifact_catalog::Catalog::get()
            .ok()
            .map(crate::artifact_catalog::Catalog::build_id)
    }
    #[cfg(not(windows))]
    {
        None
    }
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct BatchRequest<Files = BTreeMap<String, String>> {
    root: PathBuf,
    style: Option<StyleModule>,
    frozen_files: Files,
    query_sources: Vec<FrozenQuerySource>,
}

type Product = std::result::Result<FrozenQueryProduct, ErrorDescription>;

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub(super) struct BatchOutput {
    query_products: Vec<Product>,
}

impl BatchRequest {
    pub(super) fn render(
        self,
        engine: impl FnOnce() -> Result<weftext_engine::Engine, weftext_engine::EngineError>,
    ) -> Result<BatchOutput, Box<dyn std::error::Error>> {
        if self.query_sources.is_empty()
            || self.query_sources.len() > BATCH_NOTES
            || self
                .query_sources
                .iter()
                .any(|note| note.source.len() > weftext_core::MAX_SOURCE_BYTES)
        {
            return Err(
                ErrorDescription::new(UiMessage::error_api_worker_render_input_budget()).into(),
            );
        }
        let mut size = 0;
        let mut files = BTreeMap::new();
        for (name, value) in self.frozen_files {
            let bytes = base64::engine::general_purpose::STANDARD.decode(value)?;
            if bytes.len() > MAX_FILES_BYTES - size {
                return Err(ErrorDescription::new(
                    UiMessage::error_api_worker_render_frozen_files_budget(),
                )
                .into());
            }
            size += bytes.len();
            files.insert(name, bytes);
        }
        let engine = engine()?;
        Ok(BatchOutput {
            query_products: engine.frozen_query_products(
                &self.root,
                &files,
                self.style.as_ref(),
                &self.query_sources,
            )?,
        })
    }
}

pub(super) fn encode_files(files: &BTreeMap<String, Vec<u8>>) -> Arc<BTreeMap<String, String>> {
    Arc::new(
        files
            .iter()
            .map(|(path, bytes)| {
                (
                    path.clone(),
                    base64::engine::general_purpose::STANDARD.encode(bytes),
                )
            })
            .collect(),
    )
}

pub(super) async fn run(
    state: &AppState,
    root: PathBuf,
    style: Option<StyleModule>,
    frozen_files: Arc<BTreeMap<String, String>>,
    query_sources: Vec<FrozenQuerySource>,
) -> Result<Vec<Product>, ApiError> {
    let length = query_sources.len();
    let permit = tokio::select! {
        biased;
        () = crate::query_runs::cancellation() => return Err(crate::query_runs::cancelled()),
        permit = state.render_gate.clone().acquire_owned() => permit
            .map_err(|_| ApiError::internal(UiMessage::error_compile_service_unavailable()))?,
    };
    let payload = value(BatchRequest {
        root,
        style,
        frozen_files: frozen_files.as_ref(),
        query_sources,
    })?;
    let output = spawn_admitted_compiler_worker(permit, move |permit| {
        owned_compiler_worker(
            permit,
            payload,
            compiler_worker::Role::Render,
            compiler_worker::Transport::default(),
        )
    })
    .await
    .map_err(|_| ApiError::internal(UiMessage::error_compile_service_unavailable()))??;
    let output: BatchOutput = serde_json::from_value(output)
        .map_err(|_| ApiError::internal(UiMessage::error_compiler_output_invalid()))?;
    if output.query_products.len() != length {
        return Err(ApiError::internal(
            UiMessage::error_compiler_output_invalid(),
        ));
    }
    Ok(output.query_products)
}
