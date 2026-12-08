use super::*;

struct WriteParent<'owner> {
    original: AndroidOriginalDirectory<'owner>,
    route: &'owner Path,
    identity: AndroidExtIdentity,
}

impl WriteParent<'_> {
    fn verify(&self) -> io::Result<()> {
        require_identity(self.original.ext_identity()?, self.identity)?;
        let current = self
            .original
            .owner
            .open_original_directory(self.route, self.original.token)?;
        require_identity(current.ext_identity()?, self.identity)
    }
}

struct HeldWrite<'owner> {
    parent: WriteParent<'owner>,
    read: File,
    write: File,
    leaf: CString,
    token: AndroidStorageToken,
    identity: AndroidExtIdentity,
}

impl<'owner> HeldWrite<'owner> {
    fn open_existing(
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

    fn publish(&mut self, destination: &CStr) -> Result<(), AndroidPublicationError> {
        self.verify_at(&self.leaf)
            .map_err(AndroidPublicationError::BeforeRename)?;
        self.write
            .sync_all()
            .map_err(AndroidPublicationError::FileSync)?;
        self.verify_at(&self.leaf)
            .map_err(AndroidPublicationError::BeforeRename)?;

        let parent = &self.parent.original.directory;
        if let Err(error) = rename_noreplace(parent, &self.leaf, destination) {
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
        let parent = WriteParent {
            original: AndroidOriginalDirectory {
                directory: directory.directory.try_clone()?,
                owner: directory.owner,
                token: directory.token,
            },
            route,
            identity: directory.ext_identity()?,
        };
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
