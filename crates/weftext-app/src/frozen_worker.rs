//! Read and execute the frozen compiler products inside an isolated worker.
use crate::{
    NotesWorkerRequest, RenderWorkerInput, WorkerRequest, flow_render_response,
    write_render_worker_failure,
};
use base64::{Engine as _, engine::general_purpose::STANDARD};
use serde_json::json;
use std::{
    collections::BTreeMap,
    error::Error,
    io::{self, Write},
};
use weftext_engine::{DistributionFont, Engine, EngineError, FrozenRenderRequest};
use weftext_messages::{DiagnosticOrigin, ErrorDescription, UiMessage};

pub const MAX_INPUT_BYTES: usize = 96 * 1024 * 1024;
pub const MAX_OUTPUT_BYTES: usize = 24 * 1024 * 1024;
const MAX_FROZEN_BYTES: usize = 64 * 1024 * 1024;

/// The worker owner qualifies this role outside the request bytes. Render also
/// accepts the existing batch Query form.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Role {
    Render,
    Notes,
}

/// Executes one authorized frozen request in the isolated worker. The
/// platform supplies its own process isolation, bounded input and terminal
/// receipt. An error means the writer's bytes must not be delivered as a
/// successful response. This function does not open any Core or author file.
pub fn run(role: Role, original: &[u8], writer: &mut impl Write) -> Result<(), Box<dyn Error>> {
    run_with_engine(role, original, writer, embedded_engine)
}

/// Uses the original native Engine fonts from an approved read-only platform
/// resource pack. Every product selects this same Engine factory.
pub fn run_with_distribution_fonts<B>(
    role: Role,
    original: &[u8],
    writer: &mut impl Write,
    source: impl FnMut(&DistributionFont) -> Option<B>,
) -> Result<(), Box<dyn Error>>
where
    B: AsRef<[u8]> + Send + Sync + 'static,
{
    run_with_engine(role, original, writer, || {
        Engine::new_with_distribution_fonts(source)
    })
}

fn embedded_engine() -> Result<Engine, EngineError> {
    Engine::new_with_system_fonts(false)
}

fn run_with_engine(
    role: Role,
    original: &[u8],
    writer: &mut impl Write,
    engine: impl FnOnce() -> Result<Engine, EngineError>,
) -> Result<(), Box<dyn Error>> {
    let mut output = Output::new(writer, MAX_OUTPUT_BYTES);
    let result = execute_with_engine(role, original, &mut output, engine);
    if let Err(error) = result {
        if role == Role::Render && output.is_unused() {
            return write_render_worker_failure(error, &mut output);
        }
        return Err(error);
    }
    output.flush()?;
    Ok(())
}

/// Stdio workers keep their original external stream supervision and failure
/// classification. Their process entry points use the same product execution.
pub(super) fn execute(
    role: Role,
    original: &[u8],
    writer: &mut impl Write,
) -> Result<(), Box<dyn Error>> {
    execute_with_engine(role, original, writer, embedded_engine)
}

fn execute_with_engine(
    role: Role,
    original: &[u8],
    writer: &mut impl Write,
    engine: impl FnOnce() -> Result<Engine, EngineError>,
) -> Result<(), Box<dyn Error>> {
    if original.len() > MAX_INPUT_BYTES {
        let message = match role {
            Role::Render => UiMessage::error_api_worker_render_input_budget(),
            Role::Notes => UiMessage::error_api_worker_notes_input_budget(),
        };
        return Err(ErrorDescription::new(message).into());
    }
    match role {
        Role::Render => render(original, writer, engine),
        Role::Notes => notes(original, writer, engine),
    }
}

fn render(
    original: &[u8],
    writer: &mut impl Write,
    engine: impl FnOnce() -> Result<Engine, EngineError>,
) -> Result<(), Box<dyn Error>> {
    // The established render pipe reads valid UTF-8 before interpreting JSON.
    let text = std::str::from_utf8(original).map_err(|_| {
        io::Error::new(
            io::ErrorKind::InvalidData,
            "stream did not contain valid UTF-8",
        )
    })?;
    let input = match serde_json::from_str::<RenderWorkerInput>(text)? {
        RenderWorkerInput::Document(input) => input,
        RenderWorkerInput::Query(batch) => {
            let output = batch.render(engine)?;
            serde_json::to_writer(writer, &output)?;
            return Ok(());
        }
    };
    if input.source.len() > weftext_core::MAX_SOURCE_BYTES {
        return Err("Compile source exceeds the local budget".into());
    }
    let engine = engine()?;
    let paged = input.paged;
    let request = frozen_request(input, Role::Render)?;
    let output = if paged {
        serde_json::to_value(engine.render_frozen_paged(&request)?)?
    } else {
        flow_render_response(&engine.render_frozen(&request)?, &request.source)?
    };
    drop(request);
    serde_json::to_writer(writer, &output)?;
    Ok(())
}

fn notes(
    original: &[u8],
    writer: &mut impl Write,
    engine: impl FnOnce() -> Result<Engine, EngineError>,
) -> Result<(), Box<dyn Error>> {
    let NotesWorkerRequest { input, request } =
        serde_json::from_slice(original).map_err(|error| {
            ErrorDescription::new(UiMessage::error_api_worker_request_invalid())
                .diagnostic(DiagnosticOrigin::Json, error.to_string())
        })?;
    let input = frozen_request(input, Role::Notes)?;
    if input.source.len() > weftext_core::MAX_SOURCE_BYTES {
        return Err(
            ErrorDescription::new(UiMessage::error_api_worker_notes_source_budget()).into(),
        );
    }
    let engine = engine()?;
    let output = engine.edit_notes_frozen_with_dependencies(&input, &request)?;
    drop(input);
    let output = serde_json::to_vec(&json!({
        "edit": output.edit,
        "dependencies": output.dependencies,
    }))?;
    if output.len() > MAX_OUTPUT_BYTES {
        return Err(
            ErrorDescription::new(UiMessage::error_api_worker_notes_result_budget()).into(),
        );
    }
    writer.write_all(&output)?;
    Ok(())
}

fn frozen_request(input: WorkerRequest, role: Role) -> Result<FrozenRenderRequest, Box<dyn Error>> {
    let mut files = BTreeMap::new();
    let mut remaining = MAX_FROZEN_BYTES;
    for (path, value) in input.frozen_files {
        let bytes = STANDARD.decode(value)?;
        if bytes.len() > remaining {
            let message = match role {
                Role::Render => UiMessage::error_api_worker_render_frozen_files_budget(),
                Role::Notes => UiMessage::error_api_worker_notes_frozen_files_budget(),
            };
            return Err(ErrorDescription::new(message).into());
        }
        remaining -= bytes.len();
        files.insert(path, bytes);
    }
    Ok(FrozenRenderRequest {
        source: input.source,
        path: input.path,
        root: input.root,
        files,
        style: input.style,
    })
}

struct Output<'a, W> {
    writer: &'a mut W,
    remaining: usize,
    started: bool,
}

impl<'a, W> Output<'a, W> {
    fn new(writer: &'a mut W, maximum: usize) -> Self {
        Self {
            writer,
            remaining: maximum,
            started: false,
        }
    }

    fn is_unused(&self) -> bool {
        !self.started
    }
}

impl<W: Write> Write for Output<'_, W> {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        if !bytes.is_empty() {
            // An attempted output, including a failed first write, prevents a
            // second frame on this stream.
            self.started = true;
        }
        if bytes.len() > self.remaining {
            return Err(io::Error::new(
                io::ErrorKind::FileTooLarge,
                "Frozen worker output exceeds its byte budget",
            ));
        }
        let length = self.writer.write(bytes)?;
        self.remaining -= length;
        Ok(length)
    }

    fn flush(&mut self) -> io::Result<()> {
        self.writer.flush()
    }
}

#[cfg(test)]
mod tests;
