//! Bounded original-byte ABI used only inside a platform's isolated worker.
use std::{
    ffi::{c_int, c_void},
    io::{self, Write},
};
use weftext_app::frozen_worker::{self, MAX_INPUT_BYTES, Role};

const ABI: u32 = 1;
const OK: u32 = 0;
const INVALID: u32 = 1;
const FAILED: u32 = 2;
const OUTPUT_FAILED: u32 = 3;
const PANICKED: u32 = 4;
type Output = unsafe extern "C" fn(*mut c_void, *const u8, usize) -> c_int;

/// Receives an immutable frozen byte view and delivers bounded original chunks.
///
/// # Safety
///
/// Valid nonempty input must be readable and immutable for the duration of the
/// call. The callback and context must be callable for that execution, may read
/// each chunk only during the callback, and must not unwind or reenter this API.
/// The caller supplies its actual process isolation and independent receipt.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn weftext_frozen_worker_v1(
    abi: u32,
    role: u32,
    input: *const u8,
    length: usize,
    context: *mut c_void,
    write: Option<Output>,
) -> u32 {
    // SAFETY: forwarded with the same pointer and callback contract.
    unsafe {
        dispatch(
            abi,
            role,
            input,
            length,
            context,
            write,
            |role, original, writer| frozen_worker::run(role, original, writer),
        )
    }
}

unsafe fn dispatch(
    abi: u32,
    role: u32,
    input: *const u8,
    length: usize,
    context: *mut c_void,
    write: Option<Output>,
    run: impl FnOnce(Role, &[u8], &mut Writer) -> Result<(), Box<dyn std::error::Error>>
    + std::panic::UnwindSafe,
) -> u32 {
    if abi != ABI || input.is_null() || !(1..=MAX_INPUT_BYTES).contains(&length) {
        return INVALID;
    }
    let role = match role {
        1 => Role::Render,
        2 => Role::Notes,
        _ => return INVALID,
    };
    let Some(write) = write else {
        return INVALID;
    };
    // SAFETY: this original readable view is part of the caller's contract.
    let input = unsafe { std::slice::from_raw_parts(input, length) };
    let result = std::panic::catch_unwind(|| {
        let mut writer = Writer {
            callback: write,
            context,
            failed: false,
        };
        match run(role, input, &mut writer) {
            _ if writer.failed => OUTPUT_FAILED,
            Ok(()) => OK,
            Err(_) => FAILED,
        }
    });
    result.unwrap_or(PANICKED)
}

struct Writer {
    callback: Output,
    context: *mut c_void,
    failed: bool,
}

impl Write for Writer {
    fn write(&mut self, bytes: &[u8]) -> io::Result<usize> {
        if bytes.is_empty() {
            return Ok(0);
        }
        // SAFETY: expose this exact borrowed slice only during the call.
        if !self.failed
            && unsafe { (self.callback)(self.context, bytes.as_ptr(), bytes.len()) } == 0
        {
            return Ok(bytes.len());
        }
        self.failed = true;
        Err(io::Error::new(
            io::ErrorKind::BrokenPipe,
            "Worker output callback failed",
        ))
    }

    fn flush(&mut self) -> io::Result<()> {
        Ok(())
    }
}

#[cfg(target_os = "android")]
mod android;

#[cfg(test)]
mod tests;
