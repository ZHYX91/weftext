use super::*;

impl AndroidPrivateStorage {
    pub(super) fn create_directory(&self, parent: &File, leaf: &CStr) -> io::Result<File> {
        // SAFETY: the qualified parent and fixed leaf outlive mkdirat.
        syscall(unsafe { libc::mkdirat(parent.as_raw_fd(), leaf.as_ptr(), 0o700) })?;
        self.open_owned(parent, leaf, Kind::Directory)
    }

    pub(super) fn create_file(&self, parent: &File, leaf: &CStr) -> io::Result<File> {
        // SAFETY: the held parent and terminated leaf are valid for openat.
        let fd = syscall(unsafe {
            libc::openat(
                parent.as_raw_fd(),
                leaf.as_ptr(),
                libc::O_WRONLY | libc::O_CREAT | libc::O_EXCL | libc::O_NOFOLLOW | libc::O_CLOEXEC,
                0o600,
            )
        })?;
        // SAFETY: successful openat gives this caller one owned descriptor.
        let file = unsafe { File::from_raw_fd(fd) };
        qualify_metadata(&file, self.uid, Kind::File)?;
        require_mount(&file, self.mount)?;
        Ok(file)
    }
}

pub(super) fn set_token(file: &File, token: [u8; TOKEN_BYTES]) -> io::Result<()> {
    // SAFETY: the file and token outlive the bounded create-only descriptor operation.
    syscall(unsafe {
        libc::fsetxattr(
            file.as_raw_fd(),
            OBJECT_TOKEN_ATTRIBUTE.as_ptr(),
            token.as_ptr().cast(),
            token.len(),
            libc::XATTR_CREATE,
        )
    })?;
    Ok(())
}

fn syscall(result: libc::c_int) -> io::Result<libc::c_int> {
    if result < 0 {
        Err(io::Error::last_os_error())
    } else {
        Ok(result)
    }
}
