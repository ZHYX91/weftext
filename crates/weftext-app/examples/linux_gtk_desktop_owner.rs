//! The controlled GTK viewer's single Rust App/Core owner.

#[cfg(any(target_os = "linux", test))]
fn viewer_call(kind: weftext_app::client_protocol::CallKind) -> bool {
    use weftext_app::client_protocol::CallKind::*;
    matches!(
        kind,
        Capabilities
            | LibraryInspect
            | Open
            | SessionRelease
            | Render
            | EditorSnapshot
            | EmbeddedQueryDiscover
    )
}

#[cfg(any(target_os = "linux", test))]
fn viewer_wire(wire: &[u8]) -> bool {
    use weftext_app::client_protocol::{CallKind, MAX_WIRE_BYTES};

    #[derive(serde::Deserialize)]
    struct Intent {
        kind: CallKind,
    }

    wire.len() <= MAX_WIRE_BYTES
        && serde_json::from_slice::<Intent>(wire).is_ok_and(|call| viewer_call(call.kind))
}

#[cfg(any(target_os = "linux", test))]
fn business_not_submitted(error: weftext_app::local_service::native::DispatchError) -> bool {
    use weftext_app::local_service::native::DispatchError::*;
    // A duplicate request ID or lost capability cannot attest the original call.
    matches!(error, RequestBusy | OperationUnavailable | AuthorFrozen)
}

#[cfg(target_os = "linux")]
#[path = "linux_gtk_desktop_owner/author.rs"]
mod author;

#[cfg(target_os = "linux")]
#[path = "linux_gtk_desktop_owner/recovery.rs"]
mod recovery;

#[cfg(target_os = "linux")]
mod desktop {
    use super::author;
    use std::{
        ffi::{CStr, OsStr, c_char, c_int, c_void},
        os::unix::ffi::OsStrExt,
        path::PathBuf,
        ptr, slice,
        sync::Arc,
    };
    use tokio::runtime::Runtime;
    use weftext_app::{
        client_protocol::MAX_WIRE_BYTES,
        local_service::{
            InitialDocument,
            native::{NativeLocalHost, NativeSurface},
        },
        native_assets::{CONTENT_SECURITY_POLICY, NativeAssetPack},
    };

    #[repr(C)]
    pub struct Bytes {
        data: *const u8,
        len: usize,
    }

    impl From<&[u8]> for Bytes {
        fn from(bytes: &[u8]) -> Self {
            Self {
                data: bytes.as_ptr(),
                len: bytes.len(),
            }
        }
    }

    type Complete = unsafe extern "C" fn(*mut c_void, c_int, Bytes);

    pub struct Owner {
        pub(super) host: Arc<NativeLocalHost>,
        pub(super) surface: Arc<NativeSurface>,
        pub(super) author: Option<Arc<author::AuthorControl>>,
        handshake: Vec<u8>,
        assets: &'static NativeAssetPack,
        pub(super) runtime: Runtime,
    }

    fn open(
        profile: PathBuf,
        enrollment: PathBuf,
        policy: PathBuf,
        entry: InitialDocument,
        author_mode: bool,
    ) -> Result<Owner, Box<dyn std::error::Error>> {
        if !entry.path.is_absolute() || !entry.root.as_ref().is_some_and(|path| path.is_absolute())
        {
            return Err(
                "the controlled viewer requires an explicit absolute managed note and root".into(),
            );
        }
        let assets = NativeAssetPack::product()?;
        let runtime = Runtime::new()?;
        let host = runtime.block_on(NativeLocalHost::open_controlled(
            profile,
            enrollment,
            policy,
            Some(entry),
        ))?;
        Owner::from_host(host, runtime, assets, author_mode)
    }

    impl Owner {
        pub(super) fn from_host(
            host: NativeLocalHost,
            runtime: Runtime,
            assets: &'static NativeAssetPack,
            author_mode: bool,
        ) -> Result<Self, Box<dyn std::error::Error>> {
            let surface = if author_mode {
                host.issue_author_surface()?
            } else {
                host.issue_surface()?
            };
            let mut handshake = serde_json::to_value(host.surface_contract(&surface)?)?;
            let author = if author_mode {
                Some(Arc::new(author::AuthorControl::new(&handshake)?))
            } else {
                handshake["calls"]
                    .as_array_mut()
                    .ok_or("the native surface contract did not contain its call list")?
                    .retain(|call| {
                        serde_json::from_value(call["kind"].clone()).is_ok_and(super::viewer_call)
                    });
                None
            };
            let handshake = serde_json::to_vec(&serde_json::json!({
                "localContract": handshake,
                "viewerRole": if author_mode { "linuxControlledAuthor" } else { "linuxControlledReadOnly" },
            }))?;
            Ok(Owner {
                runtime,
                host: Arc::new(host),
                surface: Arc::new(surface),
                author,
                handshake,
                assets,
            })
        }
    }

    // The Linux toolkit adapter is trusted. Raw pointers must refer to live
    // arguments or owner handles issued by these calls.
    pub(super) unsafe fn path_arg(arg: *const c_char) -> PathBuf {
        PathBuf::from(OsStr::from_bytes(unsafe { CStr::from_ptr(arg) }.to_bytes()))
    }

    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn wf_gtk_owner_open(
        profile: *const c_char,
        enrollment: *const c_char,
        policy: *const c_char,
        note: *const c_char,
        root: *const c_char,
        author_mode: c_int,
    ) -> *mut Owner {
        if !matches!(author_mode, 0 | 1)
            || [profile, enrollment, policy, note, root]
                .iter()
                .any(|arg| arg.is_null())
        {
            return ptr::null_mut();
        }
        let path = |arg| unsafe { path_arg(arg) };
        let entry = InitialDocument {
            path: path(note),
            root: Some(path(root)),
        };
        match open(
            path(profile),
            path(enrollment),
            path(policy),
            entry,
            author_mode == 1,
        ) {
            Ok(owner) => Box::into_raw(Box::new(owner)),
            Err(error) => {
                eprintln!("Could not open the controlled GTK viewer: {error}");
                ptr::null_mut()
            }
        }
    }

    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn wf_gtk_owner_handshake(owner: *const Owner) -> Bytes {
        unsafe { &*owner }.handshake.as_slice().into()
    }

    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn wf_gtk_owner_csp() -> Bytes {
        CONTENT_SECURITY_POLICY.as_bytes().into()
    }

    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn wf_gtk_owner_asset(
        owner: *const Owner,
        path: *const c_char,
        bytes: *mut Bytes,
        media_type: *mut Bytes,
    ) -> c_int {
        let owner = unsafe { &*owner };
        let Some(asset) = unsafe { CStr::from_ptr(path) }
            .to_str()
            .ok()
            .and_then(|path| owner.assets.get(path))
        else {
            return 0;
        };
        unsafe {
            bytes.write(asset.bytes().into());
            media_type.write(asset.media_type().as_bytes().into());
        }
        1
    }

    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn wf_gtk_owner_submit(
        owner: *const Owner,
        wire: *const u8,
        length: usize,
        complete: Complete,
        context: *mut c_void,
    ) -> c_int {
        if wire.is_null() || length == 0 || length > MAX_WIRE_BYTES {
            return 0;
        }
        let owner = unsafe { &*owner };
        let wire = unsafe { slice::from_raw_parts(wire, length) };
        if owner.author.is_none() && !super::viewer_wire(wire) {
            return 2;
        }
        let call = match owner.host.dispatch(&owner.surface, wire) {
            Ok(call) => call,
            Err(error) if super::business_not_submitted(error) => return 3,
            Err(_) => return 0,
        };
        let context_address = context.expose_provenance();
        owner.runtime.spawn(async move {
            let result = call.reply().await;
            let context = ptr::with_exposed_provenance_mut(context_address);
            match result {
                Ok(reply) => unsafe { complete(context, 1, reply.as_bytes().into()) },
                Err(error) => unsafe { complete(context, 0, error.code().as_bytes().into()) },
            }
        });
        1
    }

    #[unsafe(no_mangle)]
    pub unsafe extern "C" fn wf_gtk_owner_close(owner: *mut Owner) -> c_int {
        let owner = unsafe { Box::from_raw(owner) };
        let retired = if owner.author.is_none() {
            owner
                .host
                .retire_delivery(&owner.surface)
                .map_err(std::io::Error::other)
        } else {
            Ok(())
        };
        let drained = owner
            .runtime
            .block_on(owner.host.stop_admission_and_drain());
        match retired.and(drained) {
            Ok(()) => 1,
            Err(error) => {
                eprintln!("Could not close the original controlled GTK viewer: {error}");
                0
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{business_not_submitted, viewer_call, viewer_wire};
    use weftext_app::client_protocol::CallKind::*;

    #[test]
    fn controlled_viewer_may_render_but_cannot_mutate_originals_or_prepare_writes() {
        for kind in [Capabilities, Open, Render, SessionRelease] {
            assert!(viewer_call(kind), "{kind:?}");
        }
        for kind in [
            Save,
            SaveAs,
            LibraryCreate,
            NoteCreate,
            DraftPersist,
            DraftResume,
            OperationCommit,
            OperationSettle,
            SyncEnable,
        ] {
            assert!(!viewer_call(kind), "{kind:?}");
        }
    }

    #[test]
    fn original_request_discriminator_cannot_switch_to_a_mutation() {
        assert!(viewer_wire(br#"{"kind":"render","bodyBase64":"e30="}"#));
        assert!(!viewer_wire(br#"{"kind":"save","bodyBase64":"e30="}"#));
        assert!(!viewer_wire(br#"{"kind":"render","kind":"save"}"#));
        assert!(!viewer_wire(br#"{"kind":"save","kind":"render"}"#));
    }

    #[test]
    fn only_qualified_pre_dispatch_refusals_prove_no_submission() {
        use weftext_app::local_service::native::DispatchError::*;
        for refusal in [RequestBusy, OperationUnavailable, AuthorFrozen] {
            assert!(business_not_submitted(refusal), "{refusal:?}");
        }
        for unknown in [
            HostClosing,
            OwnerUnavailable,
            SurfaceUnavailable,
            EnvelopeInvalid,
            RequestAlreadyActive,
            ResultUnknown,
        ] {
            assert!(!business_not_submitted(unknown), "{unknown:?}");
        }
    }
}
