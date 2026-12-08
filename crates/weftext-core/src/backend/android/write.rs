use super::*;
use std::io::Write;

pub(super) struct WriteParent<'owner> {
    original: AndroidOriginalDirectory<'owner>,
    route: &'owner Path,
    identity: AndroidExtIdentity,
}

impl<'owner> WriteParent<'owner> {
    pub(super) fn bind(
        directory: &AndroidOriginalDirectory<'owner>,
        route: &'owner Path,
    ) -> io::Result<Self> {
        Ok(Self {
            original: AndroidOriginalDirectory {
                directory: directory.directory.try_clone()?,
                owner: directory.owner,
                token: directory.token,
            },
            route,
            identity: directory.ext_identity()?,
        })
    }

    pub(super) fn create_stage(
        &self,
        leaf: &CStr,
        token: AndroidStorageToken,
        bytes: &[u8],
    ) -> io::Result<AndroidOriginalFile<'owner>> {
        self.verify()?;
        let original = &self.original;
        let mut file = original.owner.create_file(&original.directory, leaf)?;
        create::set_token(&file, token.0)?;
        file.write_all(bytes)?;
        let staged = original.owner.open_original_file_from(
            &original.directory,
            OsStr::from_bytes(leaf.to_bytes()),
            token,
        )?;
        require_same_file(&staged.file, &file)?;
        Ok(staged)
    }

    fn verify(&self) -> io::Result<()> {
        require_identity(self.original.ext_identity()?, self.identity)?;
        let current = self
            .original
            .owner
            .open_original_directory(self.route, self.original.token)?;
        require_identity(current.ext_identity()?, self.identity)
    }
}

pub(super) struct HeldWrite<'owner> {
    parent: WriteParent<'owner>,
    read: File,
    write: File,
    leaf: CString,
    token: AndroidStorageToken,
    identity: AndroidExtIdentity,
}

impl<'owner> HeldWrite<'owner> {
    pub(super) fn open_existing(
        parent: WriteParent<'owner>,
        leaf: &CStr,
        original: &AndroidOriginalFile<'_>,
    ) -> io::Result<Self> {
        let owner = parent.original.owner;
        if !std::ptr::eq(owner, original.owner) {
            return Err(denied("Android write requires the original storage lease"));
        }
        parent.verify()?;
        let token = original.token;
        let identity = original.ext_identity()?;
        let read = original.file.try_clone()?;
        let current = owner.open_owned(&parent.original.directory, leaf, Kind::File)?;
        require_identity(
            identity::observe(owner, &current, Kind::File, token)?,
            identity,
        )?;
        let write = open_relative_with_access(
            &parent.original.directory,
            leaf,
            Kind::File,
            Access::ReadWrite,
        )?;
        let held = Self {
            parent,
            read,
            write,
            leaf: leaf.to_owned(),
            token,
            identity,
        };
        held.verify_at(leaf)?;
        Ok(held)
    }

    fn verify_at(&self, leaf: &CStr) -> io::Result<()> {
        self.parent.verify()?;
        let owner = self.parent.original.owner;
        let current = owner.open_owned(&self.parent.original.directory, leaf, Kind::File)?;
        for file in [&self.read, &self.write, &current] {
            require_identity(
                identity::observe(owner, file, Kind::File, self.token)?,
                self.identity,
            )?;
        }
        Ok(())
    }

    pub(super) fn identities(&self) -> (crate::FileIdentity, crate::FileIdentity) {
        (
            self.parent.identity.for_original_journal(),
            self.identity.for_original_journal(),
        )
    }

    pub(super) fn retain_write_fd(&self) -> io::Result<File> {
        self.verify_at(&self.leaf)?;
        self.write.try_clone()
    }

    pub(super) fn with_original_contents<T>(
        &mut self,
        expected_parent: &crate::FileIdentity,
        expected_source: &crate::FileIdentity,
        action: impl FnOnce(&mut File) -> crate::Result<T>,
    ) -> crate::Result<T> {
        if &self.parent.identity.for_original_journal() != expected_parent
            || &self.identity.for_original_journal() != expected_source
        {
            return Err(denied("Android original journal identities changed").into());
        }
        self.verify_at(&self.leaf)?;
        let value = action(&mut self.write)?;
        self.verify_at(&self.leaf)?;
        Ok(value)
    }

    pub(super) fn publish(&mut self, destination: &CStr) -> Result<(), AndroidPublicationError> {
        self.publish_with_existing_draft(destination, None)
    }

    pub(super) fn publish_with_existing_draft(
        &mut self,
        destination: &CStr,
        existing: Option<(&File, AndroidExtIdentity)>,
    ) -> Result<(), AndroidPublicationError> {
        self.verify_at(&self.leaf)
            .map_err(AndroidPublicationError::BeforeRename)?;
        self.write
            .sync_all()
            .map_err(AndroidPublicationError::FileSync)?;
        self.verify_at(&self.leaf)
            .map_err(AndroidPublicationError::BeforeRename)?;

        let parent = &self.parent.original.directory;
        let publish = if let Some((held, expected)) = existing {
            let qualify = || {
                let owner = self.parent.original.owner;
                let token = observed_token(held)?;
                let current = owner.open_owned(parent, destination, Kind::File)?;
                require_identity(identity::observe(owner, held, Kind::File, token)?, expected)?;
                require_identity(
                    identity::observe(owner, &current, Kind::File, token)?,
                    expected,
                )
            };
            qualify().map_err(AndroidPublicationError::BeforeRename)?;
            rename_relative(parent, &self.leaf, destination, 0)
        } else {
            rename_noreplace(parent, &self.leaf, destination)
        };
        if let Err(error) = publish {
            return Err(if error.raw_os_error() == Some(libc::EEXIST) {
                AndroidPublicationError::Occupied(error)
            } else {
                AndroidPublicationError::Unconfirmed(error)
            });
        }

        // From here on, keep the physical outcome intact on every error.
        // Recovery must inspect the original operation before any new publish.
        parent
            .sync_all()
            .map_err(AndroidPublicationError::Unconfirmed)?;
        self.verify_at(destination)
            .map_err(AndroidPublicationError::Unconfirmed)?;
        match open_relative(parent, &self.leaf, Kind::File) {
            Err(error) if error.raw_os_error() == Some(libc::ENOENT) => Ok(()),
            Err(error) => Err(AndroidPublicationError::Unconfirmed(error)),
            Ok(_) => Err(AndroidPublicationError::Unconfirmed(io::Error::new(
                io::ErrorKind::AlreadyExists,
                "The Android publication stage is still present",
            ))),
        }
    }
}

fn require_identity(observed: AndroidExtIdentity, expected: AndroidExtIdentity) -> io::Result<()> {
    if observed != expected {
        return Err(io::Error::new(
            io::ErrorKind::InvalidData,
            "The original Android storage identity changed",
        ));
    }
    Ok(())
}

/// Physical outcome of the instrumentation-only publication path.
#[derive(Debug)]
pub enum AndroidPublicationError {
    /// The route or identity could not be established before any rename.
    BeforeRename(io::Error),
    /// The original staging file did not sync and was never renamed.
    FileSync(io::Error),
    /// The no-replace operation refused an occupied destination.
    Occupied(io::Error),
    /// The namespace or durability outcome requires inspection under the lease.
    Unconfirmed(io::Error),
}

/// Bridge for the disposable Android instrumentation package's synthetic input.
/// Known fixture names are fixed here; the normal Android host lacks this feature.
pub struct AndroidFixturePublication<'owner>(HeldWrite<'owner>);

impl<'owner> AndroidFixturePublication<'owner> {
    pub fn qualify(
        directory: &AndroidOriginalDirectory<'owner>,
        staged: &AndroidOriginalFile<'_>,
    ) -> io::Result<Self> {
        let route = Path::new("weftext-core-publication-fixture/profile");
        let parent = WriteParent::bind(directory, route)?;
        let held = HeldWrite::open_existing(parent, c"staged.typ", staged)?;
        // SAFETY: the fixture observes the flags of the original live write FD.
        let flags = unsafe { libc::fcntl(held.write.as_raw_fd(), libc::F_GETFL) };
        if flags < 0 {
            return Err(io::Error::last_os_error());
        }
        if flags & libc::O_ACCMODE != libc::O_RDWR {
            return Err(denied(
                "The fixture did not acquire a read/write descriptor",
            ));
        }
        Ok(Self(held))
    }

    pub fn try_occupied_name(&mut self) -> Result<(), AndroidPublicationError> {
        self.0.publish(c"occupied.typ")
    }

    pub fn publish(&mut self) -> Result<(), AndroidPublicationError> {
        self.0.publish(c"published.typ")
    }
}
