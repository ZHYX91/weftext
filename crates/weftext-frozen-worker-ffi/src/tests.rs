use super::*;

unsafe extern "C" fn collect(context: *mut c_void, bytes: *const u8, length: usize) -> c_int {
    // SAFETY: the test supplies its own buffer and the ABI loans this chunk.
    let output = unsafe { &mut *context.cast::<Vec<u8>>() };
    output.extend_from_slice(unsafe { std::slice::from_raw_parts(bytes, length) });
    0
}

unsafe extern "C" fn reject(_: *mut c_void, _: *const u8, _: usize) -> c_int {
    1
}

fn invoke(abi: u32, role: u32, original: &[u8], output: &mut Vec<u8>) -> u32 {
    // SAFETY: both lifetimes remain in this call, and the callback cannot unwind.
    unsafe {
        weftext_frozen_worker_v1(
            abi,
            role,
            original.as_ptr(),
            original.len(),
            std::ptr::from_mut(output).cast(),
            Some(collect),
        )
    }
}

#[test]
fn wrong_abi_role_and_input_do_not_consume_original_bytes() {
    let mut output = Vec::new();
    assert_eq!(invoke(ABI + 1, 1, b"{", &mut output), INVALID);
    assert_eq!(invoke(ABI, 3, b"{", &mut output), INVALID);
    assert_eq!(invoke(ABI, 1, b"", &mut output), INVALID);
    assert!(output.is_empty());
    // SAFETY: the null input and missing sink are invalid and cannot be opened.
    assert_eq!(
        unsafe {
            weftext_frozen_worker_v1(
                ABI,
                1,
                std::ptr::null(),
                MAX_INPUT_BYTES + 1,
                std::ptr::null_mut(),
                None,
            )
        },
        INVALID
    );
}

#[test]
fn typed_render_failure_notes_failure_and_sink_failure_remain_distinct() {
    let mut output = Vec::new();
    assert_eq!(invoke(ABI, 1, b"{", &mut output), OK);
    assert!(
        std::str::from_utf8(&output)
            .unwrap()
            .contains("\"weftextRenderWorkerFailure\"")
    );
    output.clear();
    assert_eq!(invoke(ABI, 2, b"{", &mut output), FAILED);
    assert!(output.is_empty());
    // SAFETY: the test owns the original byte and the callback ignores context.
    assert_eq!(
        unsafe {
            weftext_frozen_worker_v1(ABI, 1, b"{".as_ptr(), 1, std::ptr::null_mut(), Some(reject))
        },
        OUTPUT_FAILED
    );
}
