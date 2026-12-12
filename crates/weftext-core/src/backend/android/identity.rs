use super::*;

const FS_IOC_GETVERSION: libc::Ioctl = libc::_IOR::<libc::c_long>(b'v' as u32, 1);

/// Comparable evidence about an open object in the qualified application scope.
/// Compare it after a new open from the original route under a qualified root.
/// The device number must still match. The mount ID qualifies only the live
/// owner and may change on restart. Equality carries no authority against the
/// same UID or root and grants no authority to write.
#[derive(Clone, Copy, PartialEq, Eq)]
pub struct AndroidExtIdentity {
    uid: u32,
    device: u64,
    inode: u64,
    generation: u32,
    kind: Kind,
    token: AndroidStorageToken,
}

#[cfg(feature = "android-storage-fixture")]
impl AndroidExtIdentity {
    pub(super) fn for_original_journal(self) -> crate::FileIdentity {
        crate::FileIdentity::AndroidExt {
            uid: self.uid,
            device: self.device,
            inode: self.inode,
            generation: self.generation,
            directory: self.kind == Kind::Directory,
            token: self.token.0,
        }
    }
}

impl AndroidOriginalDirectory<'_> {
    /// Observe the held directory using the ext-family inode generation ABI.
    pub fn ext_identity(&self) -> io::Result<AndroidExtIdentity> {
        observe(self.owner, &self.directory, Kind::Directory, self.token)
    }
}

impl AndroidOriginalFile<'_> {
    /// Observe the held single-link file using the ext-family inode generation ABI.
    pub fn ext_identity(&self) -> io::Result<AndroidExtIdentity> {
        observe(self.owner, &self.file, Kind::File, self.token)
    }
}

pub(super) fn observe(
    owner: &AndroidPrivateStorage,
    object: &File,
    kind: Kind,
    token: AndroidStorageToken,
) -> io::Result<AndroidExtIdentity> {
    let root = qualify_metadata(&owner.root, owner.uid, Kind::Directory)?;
    let metadata = qualify_metadata(object, owner.uid, kind)?;
    require_mount(&owner.root, owner.mount)?;
    require_mount(object, owner.mount)?;
    if metadata.dev() != root.dev() {
        return Err(io::Error::from_raw_os_error(libc::EXDEV));
    }
    require_original_token(object, token)?;

    let mut filesystem = MaybeUninit::<libc::statfs>::zeroed();
    // SAFETY: the descriptor is held and the output has the Android statfs layout.
    if unsafe { libc::fstatfs(object.as_raw_fd(), filesystem.as_mut_ptr()) } != 0 {
        return Err(io::Error::last_os_error());
    }
    // SAFETY: fstatfs succeeded and filled the zero-initialized output buffer.
    let filesystem = unsafe { filesystem.assume_init() };
    // The ext family shares this statfs signature.
    if filesystem.f_type != 0xef53 {
        return Err(io::Error::new(
            io::ErrorKind::Unsupported,
            "Android inode identity requires an ext-family filesystem",
        ));
    }

    // UAPI encodes a C long in the request. Ext returns one native 32-bit int,
    // whose exact bits are retained, including when the high bit is set.
    let mut generation = [0_u32; size_of::<libc::c_long>() / size_of::<u32>()];
    // SAFETY: the descriptor is held and the buffer fits the encoded request.
    let status = unsafe {
        libc::ioctl(
            object.as_raw_fd(),
            FS_IOC_GETVERSION,
            generation.as_mut_ptr(),
        )
    };
    if status != 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(AndroidExtIdentity {
        uid: owner.uid,
        device: metadata.dev(),
        inode: metadata.ino(),
        generation: generation[0],
        kind,
        token,
    })
}
