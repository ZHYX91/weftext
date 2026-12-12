//! Test-only APFS pilot. Only the workflow's fresh synthetic profile is written.
//! Directory and flock observations here do not establish an App Sandbox or an
//! exclusion fence over a same-UID process that ignores the advisory lock.

use super::{
    DarwinApfsDescriptorKind, DarwinApfsPersistentIdentity, DarwinApfsPrivatePublicationError,
    DarwinApfsReadDirectory, DarwinApfsReadIdentity, qualify_apfs_read_descriptor,
    require_absent_acl,
};
use crate::darwin::placement::exact_entry_id;
use std::{
    ffi::{CStr, OsStr},
    fmt::Write as _,
    fs::{File, OpenOptions},
    io::{self, Read, Write},
    os::{
        fd::{AsRawFd, FromRawFd},
        unix::{
            ffi::OsStrExt,
            fs::{MetadataExt, OpenOptionsExt},
        },
    },
    path::{Path, PathBuf},
};

const PROFILE: &CStr = c"PrivateProfile";
const LOCK: &CStr = c"instance.lock";
const STAGE: &CStr = c"Staged";
const PUBLISHED: &CStr = c"Published";
const OCCUPIED: &CStr = c"Occupied";
const NEW_BYTES: &[u8] = b"new APFS profile fixture\n";
const OLD_BYTES: &[u8] = b"original APFS collision fixture\n";
const DIR_FLAGS: libc::c_int = libc::O_RDONLY | libc::O_DIRECTORY;
const CREATE_FILE: libc::c_int = libc::O_RDWR | libc::O_CREAT | libc::O_EXCL;
const ENTRY_LIMIT: usize = 64;

struct Observed {
    file: File,
    identity: DarwinApfsReadIdentity,
    device: u64,
    uid: libc::uid_t,
}

impl Observed {
    fn read(file: File, kind: DarwinApfsDescriptorKind, uid: libc::uid_t) -> io::Result<Self> {
        let identity = qualify_apfs_read_descriptor(&file)?;
        let metadata = file.metadata()?;
        if identity.kind != kind || metadata.ino() != identity.object_id {
            return Err(substituted());
        }
        let observed = Self {
            file,
            identity,
            device: metadata.dev(),
            uid,
        };
        observed.check_descriptor(&observed.file)?;
        Ok(observed)
    }

    fn check_descriptor(&self, descriptor: &File) -> io::Result<()> {
        let metadata = descriptor.metadata()?;
        let required_mode = match self.identity.kind {
            DarwinApfsDescriptorKind::Directory if metadata.is_dir() => 0o700,
            DarwinApfsDescriptorKind::RegularFile
                if metadata.is_file() && metadata.nlink() == 1 =>
            {
                0o600
            }
            _ => return Err(substituted()),
        };
        if metadata.dev() != self.device || metadata.ino() != self.identity.object_id {
            return Err(substituted());
        }
        if metadata.uid() != self.uid || metadata.mode() & 0o7777 != required_mode {
            return Err(not_private());
        }
        require_absent_acl(descriptor)
    }

    fn entry(&self, name: &CStr, kind: DarwinApfsDescriptorKind) -> io::Result<Self> {
        self.check_descriptor(&self.file)?;
        let (directory_kind, flags) = match kind {
            DarwinApfsDescriptorKind::Directory => (libc::DT_DIR, DIR_FLAGS),
            DarwinApfsDescriptorKind::RegularFile => (libc::DT_REG, libc::O_RDONLY),
        };
        let exact_inode = exact_entry_id(&self.file, name, directory_kind, ENTRY_LIMIT)?;
        let entry = Self::read(open_at(&self.file, name, flags)?, kind, self.uid)?;
        if self.device != entry.device || self.identity.volume_uuid != entry.identity.volume_uuid {
            return Err(io::Error::new(
                io::ErrorKind::CrossesDevices,
                "synthetic APFS profile entry crossed a volume",
            ));
        }
        if entry.identity.object_id != exact_inode {
            return Err(substituted());
        }
        Ok(entry)
    }

    fn require_current(&self, parent: &Self, name: &CStr) -> io::Result<()> {
        self.check_descriptor(&self.file)?;
        if parent.entry(name, self.identity.kind)?.identity != self.identity {
            return Err(substituted());
        }
        Ok(())
    }
}

struct LockedProfile<'a> {
    run: &'a ProbeRun,
    directory: Observed,
    lock_entry: Observed,
    lock_fd: File,
}

impl<'a> LockedProfile<'a> {
    fn create(run: &'a ProbeRun) -> io::Result<Self> {
        run.check()?;
        mkdir_at(&run.fixtures.file, PROFILE)?;
        let directory = run
            .fixtures
            .entry(PROFILE, DarwinApfsDescriptorKind::Directory)?;
        directory.require_current(&run.fixtures, PROFILE)?;
        let lock_fd = open_at(&directory.file, LOCK, CREATE_FILE)?;
        let lock_entry = directory.entry(LOCK, DarwinApfsDescriptorKind::RegularFile)?;
        lock_entry.check_descriptor(&lock_fd)?;
        lock_exclusive(&lock_fd)?;
        let profile = Self {
            run,
            directory,
            lock_entry,
            lock_fd,
        };
        profile.check()?;
        Ok(profile)
    }

    fn check(&self) -> io::Result<()> {
        self.run.check()?;
        self.directory
            .require_current(&self.run.fixtures, PROFILE)?;
        self.lock_entry.require_current(&self.directory, LOCK)?;
        self.lock_entry.check_descriptor(&self.lock_fd)
    }

    fn stage(&self, name: &CStr, bytes: &[u8]) -> io::Result<(File, Observed)> {
        self.check()?;
        let mut file = open_at(&self.directory.file, name, CREATE_FILE)?;
        let entry = self
            .directory
            .entry(name, DarwinApfsDescriptorKind::RegularFile)?;
        entry.check_descriptor(&file)?;
        file.write_all(bytes)?;
        Ok((file, entry))
    }

    fn publish(&self, file: &File, entry: &Observed, destination: &CStr) -> io::Result<()> {
        self.check()?;
        entry.check_descriptor(file)?;
        entry.require_current(&self.directory, STAGE)?;
        sync(file, "stage fsync")?;
        // SAFETY: F_FULLFSYNC is the Darwin command for this live staged FD.
        record_call(
            unsafe { libc::fcntl(file.as_raw_fd(), libc::F_FULLFSYNC, 0) },
            "stage F_FULLFSYNC",
        )?;
        self.check()?;
        entry.require_current(&self.directory, STAGE)?;
        // No fall back to a rename that can overwrite. A later sync or placement
        // error stops the experiment and preserves the observed fixture tree.
        rename_exclusive(&self.directory.file, STAGE, destination)?;
        println!("APFS profile renameatx_np(RENAME_EXCL) returned 0");
        sync(&self.directory.file, "profile directory fsync")?;
        sync(&self.run.fixtures.file, "profile parent fsync")?;
        self.check()?;
        entry.require_current(&self.directory, destination)
    }
}

fn open_at(parent: &File, name: &CStr, flags: libc::c_int) -> io::Result<File> {
    // SAFETY: a live directory descriptor and a fixed single NUL-terminated name.
    let fd = unsafe {
        libc::openat(
            parent.as_raw_fd(),
            name.as_ptr(),
            flags | libc::O_NOFOLLOW | libc::O_NONBLOCK | libc::O_CLOEXEC,
            libc::c_int::from(0o600_u16),
        )
    };
    checked(fd)?;
    // SAFETY: the successful open returned a new owned descriptor.
    Ok(unsafe { File::from_raw_fd(fd) })
}

fn mkdir_at(parent: &File, name: &CStr) -> io::Result<()> {
    // SAFETY: fixed name within the owned fixture directory.
    checked(unsafe { libc::mkdirat(parent.as_raw_fd(), name.as_ptr(), 0o700) })
}

fn lock_exclusive(file: &File) -> io::Result<()> {
    // SAFETY: the original writable lock descriptor is live; never block.
    checked(unsafe { libc::flock(file.as_raw_fd(), libc::LOCK_EX | libc::LOCK_NB) })
}

fn rename_exclusive(parent: &File, from: &CStr, to: &CStr) -> io::Result<()> {
    let fd = parent.as_raw_fd();
    // SAFETY: both fixed names are relative to this same held directory.
    checked(unsafe { libc::renameatx_np(fd, from.as_ptr(), fd, to.as_ptr(), libc::RENAME_EXCL) })
}

fn sync(file: &File, step: &str) -> io::Result<()> {
    // SAFETY: fsync operates on this live original descriptor.
    record_call(unsafe { libc::fsync(file.as_raw_fd()) }, step)
}

fn record_call(result: libc::c_int, step: &str) -> io::Result<()> {
    let status = checked(result);
    println!("APFS profile {step}: {status:?}");
    status
}

fn checked(result: libc::c_int) -> io::Result<()> {
    if result < 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

fn substituted() -> io::Error {
    io::Error::new(
        io::ErrorKind::InvalidData,
        "synthetic APFS placement changed",
    )
}

fn not_private() -> io::Error {
    io::Error::new(
        io::ErrorKind::PermissionDenied,
        "synthetic APFS profile owner, mode or extended ACL was not private",
    )
}

struct ProbeRun {
    output_path: PathBuf,
    output: Observed,
    fixtures: Observed,
}

impl ProbeRun {
    fn check(&self) -> io::Result<()> {
        self.output
            .check_descriptor(&open_output(&self.output_path)?)?;
        self.fixtures.require_current(&self.output, c"fixtures")
    }
}

fn open_output(path: &Path) -> io::Result<File> {
    OpenOptions::new()
        .read(true)
        .custom_flags(libc::O_DIRECTORY | libc::O_NOFOLLOW)
        .open(path)
}

fn approved_run() -> io::Result<ProbeRun> {
    let path = PathBuf::from(
        std::env::var_os("WEFTEXT_APFS_PRIVATE_PROFILE_RUN")
            .ok_or_else(|| io::Error::new(io::ErrorKind::InvalidInput, "missing APFS probe run"))?,
    );
    if !path.is_absolute() {
        return Err(io::Error::from(io::ErrorKind::InvalidInput));
    }
    // SAFETY: these calls only read this process's current credentials.
    let uid = unsafe { libc::geteuid() };
    if uid == 0 || uid != unsafe { libc::getuid() } {
        return Err(not_private());
    }
    let output = Observed::read(
        open_output(&path)?,
        DarwinApfsDescriptorKind::Directory,
        uid,
    )?;
    let expected = exact_entry_id(&output.file, c"result.json", libc::DT_REG, ENTRY_LIMIT)?;
    let receipt = open_at(&output.file, c"result.json", libc::O_RDONLY)?;
    if qualify_apfs_read_descriptor(&receipt)?.object_id != expected
        || receipt.metadata()?.dev() != output.device
        || receipt.metadata()?.uid() != uid
    {
        return Err(substituted());
    }
    let record: serde_json::Value = serde_json::from_reader(receipt.take(64 * 1024))?;
    let fixtures = output.entry(c"fixtures", DarwinApfsDescriptorKind::Directory)?;
    let mut volume = String::with_capacity(32);
    for byte in output.identity.volume_uuid {
        write!(volume, "{byte:02x}").expect("write to String");
    }
    if record["schemaVersion"] != 1
        || record["kind"] != "appleApfsStorageProbe"
        || record["state"] != "passed"
        || record["output"].as_str().map(PathBuf::from).as_ref() != Some(&path)
        || record["outputDevice"].as_u64() != Some(output.device)
        || record["outputInode"].as_u64() != Some(output.identity.object_id)
        || [&record["exercise"], &record["reopen"]]
            .iter()
            .any(|phase| {
                phase["directoryObject"]
                    .as_str()
                    .and_then(|id| u64::from_str_radix(id, 16).ok())
                    != Some(fixtures.identity.object_id)
                    || phase["volumeUuid"]
                        .as_str()
                        .map(|uuid| uuid.replace('-', ""))
                        .as_deref()
                        != Some(volume.as_str())
            })
    {
        return Err(substituted());
    }
    Ok(ProbeRun {
        output_path: path,
        output,
        fixtures,
    })
}

fn assert_bytes(directory: &Observed, name: &CStr, expected: &[u8]) -> io::Result<()> {
    let file = directory.entry(name, DarwinApfsDescriptorKind::RegularFile)?;
    let mut actual = Vec::new();
    file.file
        .take((expected.len() + 1) as u64)
        .read_to_end(&mut actual)?;
    assert_eq!(actual, expected);
    Ok(())
}

#[test]
#[ignore = "requires the existing APFS workflow's preserved fresh synthetic run"]
fn private_profile_observes_original_lock_and_exclusive_publication() -> io::Result<()> {
    let run = approved_run()?;
    let fixtures = &run.fixtures;
    let profile = LockedProfile::create(&run)?;
    println!(
        "APFS profile owned directory and lock: uid={} directory={:?} lock={:?}",
        fixtures.uid, profile.directory.identity, profile.lock_entry.identity
    );
    let contender = open_at(&profile.directory.file, LOCK, libc::O_RDWR)?;
    profile.lock_entry.check_descriptor(&contender)?;
    assert_eq!(
        lock_exclusive(&contender).unwrap_err().raw_os_error(),
        Some(libc::EWOULDBLOCK)
    );
    let duplicate = profile.lock_fd.try_clone()?;
    lock_exclusive(&duplicate)?;

    let (_, occupied) = profile.stage(OCCUPIED, OLD_BYTES)?;
    let (staged, original) = profile.stage(STAGE, NEW_BYTES)?;
    let conflict = profile.publish(&staged, &original, OCCUPIED).unwrap_err();
    assert_eq!(conflict.raw_os_error(), Some(libc::EEXIST));
    occupied.require_current(&profile.directory, OCCUPIED)?;
    original.require_current(&profile.directory, STAGE)?;
    assert_bytes(&profile.directory, OCCUPIED, OLD_BYTES)?;
    assert_bytes(&profile.directory, STAGE, NEW_BYTES)?;
    println!("APFS profile occupied target returned EEXIST, original object and bytes retained");
    profile.publish(&staged, &original, PUBLISHED)?;
    assert_bytes(&profile.directory, PUBLISHED, NEW_BYTES)?;
    assert_eq!(
        exact_entry_id(&profile.directory.file, STAGE, libc::DT_REG, ENTRY_LIMIT)
            .unwrap_err()
            .kind(),
        io::ErrorKind::NotFound
    );
    println!(
        "APFS profile published exact staged object {:?}",
        original.identity
    );

    // Change only this probe's mode and restore it through the original descriptor.
    // SAFETY: this descriptor owns the freshly created synthetic profile.
    checked(unsafe { libc::fchmod(profile.directory.file.as_raw_fd(), 0o750) })?;
    let mode_error = profile.check().unwrap_err();
    // SAFETY: the same held original descriptor is still open.
    checked(unsafe { libc::fchmod(profile.directory.file.as_raw_fd(), 0o700) })?;
    assert_eq!(mode_error.kind(), io::ErrorKind::PermissionDenied);
    assert_eq!(
        Observed::read(
            fixtures.file.try_clone()?,
            DarwinApfsDescriptorKind::Directory,
            fixtures.uid + 1
        )
        .err()
        .unwrap()
        .kind(),
        io::ErrorKind::PermissionDenied
    );

    rename_exclusive(&profile.directory.file, LOCK, c"LockOriginal")?;
    drop(open_at(&profile.directory.file, LOCK, CREATE_FILE)?);
    assert_eq!(
        profile.check().unwrap_err().kind(),
        io::ErrorKind::InvalidData
    );
    rename_exclusive(&profile.directory.file, LOCK, c"LockReplacement")?;
    rename_exclusive(&profile.directory.file, c"LockOriginal", LOCK)?;
    rename_exclusive(&fixtures.file, PROFILE, c"ProfileOriginal")?;
    mkdir_at(&fixtures.file, PROFILE)?;
    assert_eq!(
        profile.check().unwrap_err().kind(),
        io::ErrorKind::InvalidData
    );
    rename_exclusive(&fixtures.file, PROFILE, c"ProfileReplacement")?;
    rename_exclusive(&fixtures.file, c"ProfileOriginal", PROFILE)?;
    profile.check()?;
    println!("APFS profile rejected changed owner, group mode, lock object and directory object");

    drop(profile);
    assert_eq!(
        lock_exclusive(&contender).unwrap_err().raw_os_error(),
        Some(libc::EWOULDBLOCK)
    );
    drop(duplicate);
    lock_exclusive(&contender)?;
    println!("APFS profile independent lock returned EWOULDBLOCK until last original OFD closed");
    drop(contender);

    let support = DarwinApfsReadDirectory::from_authorized_descriptor(fixtures.file.try_clone()?)?;
    let profile_name = OsStr::from_bytes(PROFILE.to_bytes());
    let file_name = OsStr::from_bytes(PUBLISHED.to_bytes());
    let evidence = {
        let lease = support.lease_existing_profile(profile_name, ENTRY_LIMIT)?;
        assert!(
            lease
                .qualify_existing_file_for_write(OsStr::new("instance.lock"))
                .is_err()
        );
        assert_eq!(
            lease
                .qualify_existing_file_for_write(OsStr::new("Missing"))
                .err()
                .unwrap()
                .kind(),
            io::ErrorKind::NotFound,
        );
        let qualification = lease.qualify_existing_file_for_write(file_name)?;
        serde_json::to_vec(&qualification.recheck()?)?
    };
    let original_identities: (DarwinApfsPersistentIdentity, DarwinApfsPersistentIdentity) =
        serde_json::from_slice(&evidence)?;
    let lease = support.lease_existing_profile(profile_name, ENTRY_LIMIT)?;
    let qualification = lease.qualify_existing_file_for_write(file_name)?;
    assert_eq!(qualification.recheck()?, original_identities);
    assert_eq!(lease.read_leaf(file_name, NEW_BYTES.len())?, NEW_BYTES);
    assert_eq!(
        lease.read_private_source(file_name, original_identities, NEW_BYTES.len())?,
        NEW_BYTES
    );
    println!(
        "APFS private write qualification reopened the original parent and file: {original_identities:?}"
    );

    let directory = fixtures.entry(PROFILE, DarwinApfsDescriptorKind::Directory)?;
    rename_exclusive(&directory.file, PUBLISHED, c"PublishedOriginal")?;
    open_at(&directory.file, PUBLISHED, CREATE_FILE)?.write_all(NEW_BYTES)?;
    assert_eq!(
        qualification.recheck().unwrap_err().kind(),
        io::ErrorKind::InvalidData
    );
    let mut replacement_qualification = lease.qualify_existing_file_for_write(file_name)?;
    let replacement = replacement_qualification.recheck()?;
    assert_eq!(replacement.0, original_identities.0);
    assert_ne!(replacement.1, original_identities.1);
    assert_eq!(
        lease
            .read_private_source(file_name, original_identities, NEW_BYTES.len())
            .unwrap_err()
            .kind(),
        io::ErrorKind::InvalidData
    );
    assert_eq!(
        replacement_qualification
            .with_original_contents(original_identities, |_| -> io::Result<()> {
                panic!("the replacement must never reach the source writer");
            })
            .unwrap_err()
            .kind(),
        io::ErrorKind::InvalidData
    );
    assert_bytes(&directory, c"PublishedOriginal", NEW_BYTES)?;
    assert_bytes(&directory, PUBLISHED, NEW_BYTES)?;
    println!(
        "APFS private write qualification refused the same-byte replacement as the original file"
    );

    drop(replacement_qualification);
    drop(qualification);
    let writer = lease.into_private_writer()?;
    assert_eq!(
        support
            .lease_existing_profile(profile_name, ENTRY_LIMIT)
            .err()
            .unwrap()
            .kind(),
        io::ErrorKind::WouldBlock
    );
    mkdir_at(&directory.file, c"Journal")?;
    let journal = directory.entry(c"Journal", DarwinApfsDescriptorKind::Directory)?;
    mkdir_at(&journal.file, c"00")?;
    let bucket = journal.entry(c"00", DarwinApfsDescriptorKind::Directory)?;
    let parent = writer.open_private_directory(&[OsStr::new("Journal"), OsStr::new("00")])?;
    open_at(&bucket.file, c"Occupied.json", CREATE_FILE)?.write_all(OLD_BYTES)?;
    open_at(&bucket.file, c"Record.pending", CREATE_FILE)?.write_all(NEW_BYTES)?;
    let staged_name = OsStr::new("Record.pending");
    let staged = writer.qualify_staged_file(&parent, staged_name)?;
    let original = staged.recheck()?;
    let collision = writer.publish_private_create(staged, OsStr::new("Occupied.json"));
    assert!(
        matches!(collision, Err(DarwinApfsPrivatePublicationError::NotPublished(error))
                    if error.kind() == io::ErrorKind::AlreadyExists)
    );
    assert_bytes(&bucket, c"Occupied.json", OLD_BYTES)?;
    let staged = writer.qualify_staged_file(&parent, staged_name)?;
    assert_eq!(staged.recheck()?, original);
    assert_eq!(
        writer
            .publish_private_create(staged, OsStr::new("Original.json"))
            .map_err(io::Error::other)?,
        original
    );
    assert_bytes(&bucket, c"Original.json", NEW_BYTES)?;
    assert_eq!(
        writer
            .qualify_staged_file(&parent, staged_name)
            .err()
            .unwrap()
            .kind(),
        io::ErrorKind::NotFound
    );
    assert_eq!(
        writer
            .qualify_staged_file(&parent, OsStr::new("Original.json"))?
            .recheck()?,
        original
    );

    let created = writer
        .write_private_create(
            &parent,
            OsStr::new("Created.pending"),
            OsStr::new("Created.json"),
            NEW_BYTES,
        )
        .map_err(io::Error::other)?;
    assert_bytes(&bucket, c"Created.json", NEW_BYTES)?;
    assert_eq!(created.0, original.0);
    assert_ne!(created.1, original.1);

    let prior = writer
        .write_private_create(
            &parent,
            OsStr::new("DraftCreate.pending"),
            OsStr::new("Draft.json"),
            OLD_BYTES,
        )
        .map_err(io::Error::other)?;
    assert!(matches!(
        writer.replace_private_record(
            &parent,
            OsStr::new("InvalidDraft.pending"),
            OsStr::new("Draft.json"),
            (created, OLD_BYTES),
            NEW_BYTES,
        ),
        Err(DarwinApfsPrivatePublicationError::NotPublished(error))
            if error.kind() == io::ErrorKind::InvalidData
    ));
    assert_bytes(&bucket, c"Draft.json", OLD_BYTES)?;
    let replacement = writer
        .replace_private_record(
            &parent,
            OsStr::new("DraftPrevious.pending"),
            OsStr::new("Draft.json"),
            (prior, OLD_BYTES),
            NEW_BYTES,
        )
        .map_err(io::Error::other)?;
    assert_eq!(replacement.0, prior.0);
    assert_ne!(replacement.1, prior.1);

    let staged = writer.qualify_staged_file(&parent, OsStr::new("Original.json"))?;
    rename_exclusive(&journal.file, c"00", c"OriginalBucket")?;
    mkdir_at(&journal.file, c"00")?;
    let replaced = writer.publish_private_create(staged, OsStr::new("Invalid.json"));
    assert!(
        matches!(replaced, Err(DarwinApfsPrivatePublicationError::NotPublished(error))
                    if error.kind() == io::ErrorKind::InvalidData)
    );
    assert!(matches!(
        writer.write_private_create(
            &parent,
            OsStr::new("Refused.pending"),
            OsStr::new("Refused.json"),
            NEW_BYTES,
        ),
        Err(DarwinApfsPrivatePublicationError::NotPublished(error))
            if error.kind() == io::ErrorKind::InvalidData
    ));
    let original_bucket = journal.entry(c"OriginalBucket", DarwinApfsDescriptorKind::Directory)?;
    assert_bytes(&original_bucket, c"Original.json", NEW_BYTES)?;
    let replacement_bucket = journal.entry(c"00", DarwinApfsDescriptorKind::Directory)?;
    assert_eq!(
        exact_entry_id(
            &replacement_bucket.file,
            c"Invalid.json",
            libc::DT_REG,
            ENTRY_LIMIT
        )
        .unwrap_err()
        .kind(),
        io::ErrorKind::NotFound
    );
    assert!(
        exact_entry_id(
            &replacement_bucket.file,
            c"Refused.pending",
            libc::DT_REG,
            ENTRY_LIMIT
        )
        .is_err_and(|error| error.kind() == io::ErrorKind::NotFound)
    );
    drop(writer);
    let reopened = support.lease_existing_profile(profile_name, ENTRY_LIMIT)?;
    let journal_read = reopened.open_private_directory(&[OsStr::new("Journal")])?;
    assert_eq!(
        reopened
            .private_directory_entries(&journal_read, 1)
            .unwrap_err()
            .kind(),
        io::ErrorKind::FileTooLarge
    );
    let mut entries = reopened.private_directory_entries(&journal_read, 2)?;
    entries.sort_by(|a, b| a.0.cmp(&b.0));
    assert_eq!(
        entries,
        vec![
            ("00".into(), DarwinApfsDescriptorKind::Directory),
            ("OriginalBucket".into(), DarwinApfsDescriptorKind::Directory),
        ]
    );
    let moved =
        reopened.open_private_directory(&[OsStr::new("Journal"), OsStr::new("OriginalBucket")])?;
    assert_eq!(
        reopened.read_private_record(&moved, OsStr::new("Created.json"), 1024)?,
        (created, NEW_BYTES.to_vec())
    );
    assert_eq!(
        reopened.read_private_record(&moved, OsStr::new("Draft.json"), 1024)?,
        (replacement, NEW_BYTES.to_vec())
    );
    assert_eq!(
        reopened.read_private_record(&moved, OsStr::new("DraftPrevious.pending"), 1024)?,
        (prior, OLD_BYTES.to_vec())
    );
    println!(
        "APFS private publication preserved the collision, published original parent/file {original:?}, refused a replaced parent, and reopened the create-only record {created:?}"
    );
    Ok(())
}
