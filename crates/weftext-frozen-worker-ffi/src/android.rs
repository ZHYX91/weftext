use super::{INVALID, Output, dispatch, frozen_worker};
use memmap2::{Mmap, MmapOptions};
use std::{
    ffi::{CString, c_char, c_int, c_void},
    fs::File,
    os::fd::FromRawFd,
};

type AndroidWorker = unsafe extern "C" fn(
    u32,
    u32,
    *const u8,
    usize,
    *mut c_void,
    *mut c_void,
    Option<Output>,
) -> u32;

unsafe extern "C" {
    fn weftext_worker_android_register(vm: *mut c_void, run: AndroidWorker) -> c_int;
    fn weftext_worker_android_open_font(
        assets: *mut c_void,
        leaf: *const c_char,
        length: usize,
        offset: *mut i64,
    ) -> c_int;
}

/// # Safety
///
/// Android must supply the original JNI VM.
#[unsafe(no_mangle)]
pub unsafe extern "system" fn JNI_OnLoad(vm: *mut c_void, _reserved: *mut c_void) -> c_int {
    if vm.is_null() {
        return -1;
    }
    // SAFETY: JNI calls this with its own VM and registration retains only code.
    unsafe { weftext_worker_android_register(vm, run) }
}

unsafe extern "C" fn run(
    abi: u32,
    role: u32,
    input: *const u8,
    length: usize,
    assets: *mut c_void,
    context: *mut c_void,
    write: Option<Output>,
) -> u32 {
    if assets.is_null() {
        return INVALID;
    }
    // SAFETY: JNI holds the original request and Java AssetManager until the
    // call returns. Only the independently owned read-only maps survive it.
    unsafe {
        dispatch(
            abi,
            role,
            input,
            length,
            context,
            write,
            |role, original, writer| {
                frozen_worker::run_with_distribution_fonts(role, original, writer, |font| {
                    map_font(assets, font.file(), font.byte_length())
                })
            },
        )
    }
}

fn map_font(assets: *mut c_void, leaf: &str, expected: usize) -> Option<Mmap> {
    let leaf = CString::new(leaf).ok()?;
    let mut offset = 0i64;
    // SAFETY: assets stays live for this invocation, the leaf is a fixed C
    // string and C lends no pointers. A nonnegative FD is transferred to Rust.
    let raw =
        unsafe { weftext_worker_android_open_font(assets, leaf.as_ptr(), expected, &mut offset) };
    if raw < 0 {
        return None;
    }
    // SAFETY: successful C return transfers sole ownership of this descriptor.
    let file = unsafe { File::from_raw_fd(raw) };
    let offset = u64::try_from(offset).ok()?;
    let metadata = file.metadata().ok()?;
    if !metadata.is_file() || offset.checked_add(expected as u64)? > metadata.len() {
        return None;
    }
    // SAFETY: AssetManager issued a bounded read-only implementation FD to
    // this process's original installed APK. The isolated process cannot
    // mutate that object. Package replacement cannot modify the held mapping.
    unsafe {
        MmapOptions::new()
            .offset(offset)
            .len(expected)
            .map(&file)
            .ok()
    }
}
