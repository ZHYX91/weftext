//! Trusted GTK startup recovery. The original proof stays in this adapter.
use super::desktop::{Bytes, Owner, path_arg};
use std::{
    ffi::{CStr, c_char, c_int},
    path::PathBuf,
    ptr,
    sync::LazyLock,
};
use tokio::runtime::Runtime;
use weftext_app::{
    local_service::native::{
        ManagedNoteLaunch, ManagedSaveRecoveryObservation, ManagedSaveRecoveryReadback,
        ManagedSaveRecoveryTarget, NativeLocalHost, NativeManagedSaveRecovery,
    },
    native_assets::NativeAssetPack,
};
use weftext_knowledge::NodeRef;
use weftext_messages::{UiLocale, UiMessage};

pub(super) struct Recovery {
    owner: Option<Box<NativeManagedSaveRecovery>>,
    review: Option<ManagedSaveRecoveryReadback>,
    runtime: Option<Runtime>,
    assets: &'static NativeAssetPack,
}

#[repr(C)]
pub(super) struct ReviewSources {
    before: Bytes,
    after: Bytes,
}

#[repr(i32)]
enum Observation {
    Unavailable,
    Before,
    After,
    ThirdState,
    Committed,
    Resolved,
}

impl From<ManagedSaveRecoveryObservation> for Observation {
    fn from(observation: ManagedSaveRecoveryObservation) -> Self {
        match observation {
            ManagedSaveRecoveryObservation::Unavailable => Self::Unavailable,
            ManagedSaveRecoveryObservation::Before => Self::Before,
            ManagedSaveRecoveryObservation::After => Self::After,
            ManagedSaveRecoveryObservation::ThirdState => Self::ThirdState,
            ManagedSaveRecoveryObservation::Committed => Self::Committed,
            ManagedSaveRecoveryObservation::Resolved => Self::Resolved,
        }
    }
}

fn target(
    path: PathBuf,
    root: PathBuf,
    workspace_id: &str,
    node_id: &str,
) -> Option<ManagedSaveRecoveryTarget> {
    fn canonical_id(value: &str) -> bool {
        uuid::Uuid::parse_str(value).is_ok_and(|id| id.to_string() == value)
    }
    if !path.is_absolute()
        || !root.is_absolute()
        || !canonical_id(workspace_id)
        || !canonical_id(node_id)
    {
        return None;
    }
    Some(ManagedSaveRecoveryTarget {
        root,
        path,
        owner: NodeRef {
            workspace_id: workspace_id.into(),
            node_id: node_id.into(),
        },
    })
}

// Called only by the native toolkit. The renderer never receives this ABI or
// a recovery handle. One GTK worker owns a handle during inspection/decision.
#[unsafe(no_mangle)]
unsafe extern "C" fn wf_gtk_owner_open_managed(
    profile: *const c_char,
    enrollment: *const c_char,
    policy: *const c_char,
    note: *const c_char,
    root: *const c_char,
    workspace: *const c_char,
    node: *const c_char,
    out_recovery: *mut *mut Recovery,
) -> *mut Owner {
    if out_recovery.is_null() {
        return ptr::null_mut();
    }
    unsafe { out_recovery.write(ptr::null_mut()) };
    if [profile, enrollment, policy, note, root, workspace, node]
        .into_iter()
        .any(|arg| arg.is_null())
    {
        return ptr::null_mut();
    }
    let Ok(workspace) = unsafe { CStr::from_ptr(workspace) }.to_str() else {
        return ptr::null_mut();
    };
    let Ok(node) = unsafe { CStr::from_ptr(node) }.to_str() else {
        return ptr::null_mut();
    };
    let Some(target) = target(
        unsafe { path_arg(note) },
        unsafe { path_arg(root) },
        workspace,
        node,
    ) else {
        return ptr::null_mut();
    };
    unsafe {
        open_launch(out_recovery, |runtime| {
            runtime.block_on(NativeLocalHost::open_controlled_managed_note(
                path_arg(profile),
                path_arg(enrollment),
                path_arg(policy),
                target,
            ))
        })
    }
}

#[unsafe(no_mangle)]
unsafe extern "C" fn wf_gtk_owner_open_personal_library(
    profile: *const c_char,
    enrollment: *const c_char,
    policy: *const c_char,
    out_recovery: *mut *mut Recovery,
) -> *mut Owner {
    if out_recovery.is_null() {
        return ptr::null_mut();
    }
    unsafe { out_recovery.write(ptr::null_mut()) };
    if [profile, enrollment, policy]
        .into_iter()
        .any(|arg| arg.is_null())
    {
        return ptr::null_mut();
    }
    unsafe {
        open_launch(out_recovery, |runtime| {
            runtime.block_on(NativeLocalHost::open_controlled_personal_library(
                path_arg(profile),
                path_arg(enrollment),
                path_arg(policy),
            ))
        })
    }
}

unsafe fn open_launch(
    out_recovery: *mut *mut Recovery,
    start: impl FnOnce(&Runtime) -> std::io::Result<ManagedNoteLaunch>,
) -> *mut Owner {
    let opened = || -> Result<_, Box<dyn std::error::Error>> {
        let assets = NativeAssetPack::product()?;
        let runtime = Runtime::new()?;
        let launch = start(&runtime)?;
        match launch {
            ManagedNoteLaunch::Editor(host) => Ok(Box::into_raw(Box::new(Owner::from_host(
                host, runtime, assets, true,
            )?))),
            ManagedNoteLaunch::Recovery(owner) => {
                let original = Box::new(Recovery {
                    owner: Some(Box::new(owner)),
                    review: None,
                    runtime: Some(runtime),
                    assets,
                });
                unsafe { out_recovery.write(Box::into_raw(original)) };
                Ok(ptr::null_mut())
            }
        }
    };
    opened().unwrap_or_else(|error| {
        eprintln!("Could not qualify the original author note for GTK startup: {error}");
        ptr::null_mut()
    })
}

#[unsafe(no_mangle)]
unsafe extern "C" fn wf_gtk_recovery_operation_id(recovery: *const Recovery) -> Bytes {
    unsafe { &*recovery }
        .owner
        .as_ref()
        .map_or(&[][..], |owner| owner.operation_id().as_bytes())
        .into()
}

#[unsafe(no_mangle)]
unsafe extern "C" fn wf_gtk_recovery_inspect(
    recovery: *mut Recovery,
    sources: *mut ReviewSources,
) -> c_int {
    let recovery = unsafe { &mut *recovery };
    recovery.review = recovery
        .owner
        .as_ref()
        .zip(recovery.runtime.as_ref())
        .and_then(|(owner, runtime)| runtime.block_on(owner.inspect()).ok());
    let (state, before, after) =
        recovery
            .review
            .as_ref()
            .map_or((Observation::Unavailable, &[][..], &[][..]), |review| {
                (
                    review.observation().into(),
                    review.before_source().as_bytes(),
                    review.after_source().as_bytes(),
                )
            });
    unsafe {
        sources.write(ReviewSources {
            before: before.into(),
            after: after.into(),
        })
    };
    state as c_int
}

#[unsafe(no_mangle)]
unsafe extern "C" fn wf_gtk_recovery_keep_current(recovery: *mut Recovery) -> c_int {
    let recovery = unsafe { &mut *recovery };
    let Some(review) = recovery.review.take() else {
        return 0;
    };
    c_int::from(
        recovery
            .owner
            .as_ref()
            .zip(recovery.runtime.as_ref())
            .is_some_and(|(owner, runtime)| runtime.block_on(owner.keep_current(&review)).is_ok()),
    )
}

#[unsafe(no_mangle)]
unsafe extern "C" fn wf_gtk_recovery_open_editor(recovery: *mut Recovery) -> *mut Owner {
    let recovery = unsafe { &mut *recovery };
    if !recovery.review.take().is_some_and(|review| {
        matches!(
            review.observation(),
            ManagedSaveRecoveryObservation::Committed | ManagedSaveRecoveryObservation::Resolved
        )
    }) {
        return ptr::null_mut();
    }
    let Some(runtime) = recovery.runtime.as_ref() else {
        return ptr::null_mut();
    };
    let Some(owner) = recovery.owner.take() else {
        return ptr::null_mut();
    };
    match runtime.block_on(owner.into_editor()) {
        Ok(host) => Owner::from_host(
            host,
            recovery.runtime.take().unwrap(),
            recovery.assets,
            true,
        )
        .map_or(ptr::null_mut(), |owner| Box::into_raw(Box::new(owner))),
        Err((original, _)) => {
            recovery.owner = Some(original);
            ptr::null_mut()
        }
    }
}

#[unsafe(no_mangle)]
unsafe extern "C" fn wf_gtk_recovery_close(recovery: *mut Recovery) -> c_int {
    let recovery = unsafe { Box::from_raw(recovery) };
    c_int::from(
        recovery
            .owner
            .as_ref()
            .zip(recovery.runtime.as_ref())
            .is_none_or(|(owner, runtime)| runtime.block_on(owner.drain()).is_ok()),
    )
}

fn labels(locale: UiLocale) -> [String; 17] {
    // Indices follow WfGtkRecoveryLabel in owner.h.
    [
        UiMessage::shell_inspect_file_recovery(),
        UiMessage::linux_recovery_original_operation(),
        UiMessage::shell_pre_operation_content(),
        UiMessage::shell_planned_content(),
        UiMessage::common_refresh(),
        UiMessage::linux_recovery_keep_current_file(),
        UiMessage::linux_recovery_open_editor(),
        UiMessage::common_close(),
        UiMessage::home_loading(),
        UiMessage::linux_recovery_unavailable(),
        UiMessage::shell_recovery_complete_before(),
        UiMessage::shell_recovery_complete_planned(),
        UiMessage::linux_recovery_third_state(),
        UiMessage::recovery_original_decision_exists(),
        UiMessage::recovery_current_file_retained(),
        UiMessage::error_core_transaction_recovery_after_verification_changed_before_original_decision(),
        UiMessage::linux_recovery_editor_unavailable(),
    ].map(|message| message.render(locale))
}

#[unsafe(no_mangle)]
extern "C" fn wf_gtk_recovery_label(key: usize, chinese: c_int) -> Bytes {
    static CHINESE: LazyLock<[String; 17]> = LazyLock::new(|| labels(UiLocale::ZhCn));
    static ENGLISH: LazyLock<[String; 17]> = LazyLock::new(|| labels(UiLocale::EnUs));
    let selected = if chinese == 1 { &*CHINESE } else { &*ENGLISH };
    selected
        .get(key)
        .map_or(&[][..], |label| label.as_bytes())
        .into()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn native_coordinates_require_absolute_paths_and_canonical_managed_ids() {
        let workspace = "5d5d6668-5ab6-47f2-a71a-b654836d14da";
        let node = "8885f39f-628e-4773-b7fc-b46e79c217aa";
        let root = || PathBuf::from("/managed");
        let note = || root().join("Note.typ");
        let qualified = target(note(), root(), workspace, node).unwrap();
        assert_eq!(qualified.owner.workspace_id, workspace);
        assert_eq!(qualified.owner.node_id, node);
        assert!(target(note(), root(), &workspace.to_uppercase(), node).is_none());
        assert!(target(note(), root(), workspace, "Note").is_none());
        assert!(target("Note.typ".into(), root(), workspace, node).is_none());
    }
}
