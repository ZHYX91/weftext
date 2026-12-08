//! First private Typst source bound to the exact selected profile and file.
use super::*;
use std::ffi::OsString;

pub(super) const LIBRARY: &CStr = c"library";
pub(super) const DRAFTS: &CStr = c"drafts";
const DRAFT_HISTORY: &CStr = c"draft-history";

#[derive(Clone, Copy)]
pub(super) enum OriginalSourceUse {
    Read,
    #[cfg(feature = "android-storage-fixture")]
    DraftAuthor,
    #[cfg(feature = "android-storage-fixture")]
    SaveFixture(super::save::SaveFixture),
}

impl OriginalSourceUse {
    pub(super) fn requires_empty_drafts(self) -> bool {
        match self {
            Self::Read => true,
            #[cfg(feature = "android-storage-fixture")]
            Self::DraftAuthor => false,
            #[cfg(feature = "android-storage-fixture")]
            Self::SaveFixture(_) => false,
        }
    }

    pub(super) fn requires_empty_journal(self) -> bool {
        match self {
            #[cfg(feature = "android-storage-fixture")]
            Self::SaveFixture(_) => false,
            _ => true,
        }
    }
}

/// Selected by the trusted Application from its original private profile
/// evidence. A source name alone conveys no filesystem authority.
pub struct AndroidOriginalSourceSelection {
    pub leaf: OsString,
    pub library_token: AndroidStorageToken,
    pub source_token: AndroidStorageToken,
    pub drafts_token: AndroidStorageToken,
    pub draft_history_token: AndroidStorageToken,
}

struct HeldObject {
    parent_leaf: CString,
    file: File,
    token: AndroidStorageToken,
    kind: Kind,
}

impl HeldObject {
    fn open(
        owner: &AndroidPrivateStorage,
        parent: &File,
        parent_leaf: CString,
        token: AndroidStorageToken,
        kind: Kind,
    ) -> io::Result<Self> {
        let file = owner.open_owned(parent, &parent_leaf, kind)?;
        require_original_token(&file, token)?;
        Ok(Self {
            parent_leaf,
            file,
            token,
            kind,
        })
    }

    fn reopen(&self, owner: &AndroidPrivateStorage, parent: &File) -> io::Result<File> {
        let file = owner.open_owned(parent, &self.parent_leaf, self.kind)?;
        require_same_file(&file, &self.file)?;
        require_original_token(&file, self.token)?;
        Ok(file)
    }
}

/// One already-selected original Typst source beneath the fixed app library.
/// The original profile lease and the original object descriptors stay live.
pub struct AndroidOriginalSource {
    profile: AndroidJournalLease,
    library: HeldObject,
    source: HeldObject,
    drafts: HeldObject,
    draft_history: HeldObject,
    usage: OriginalSourceUse,
}

impl AndroidEmptyJournalProfile {
    /// Bind an existing source and prove that this initial read scope has no
    /// retained Draft entries requiring normalization or recovery.
    pub fn bind_original_source(
        self,
        selection: AndroidOriginalSourceSelection,
    ) -> io::Result<AndroidOriginalSource> {
        self.lease.bind_source(selection, OriginalSourceUse::Read)
    }
}

impl AndroidJournalLease {
    pub(super) fn bind_source(
        self,
        selection: AndroidOriginalSourceSelection,
        usage: OriginalSourceUse,
    ) -> io::Result<AndroidOriginalSource> {
        self.verify(usage.requires_empty_journal())?;
        lock_exclusive(&self.instance)?;
        let leaf = name_component(selection.leaf.as_bytes())?;
        if selection.leaf.to_str().is_none()
            || Path::new(&selection.leaf)
                .extension()
                .is_none_or(|extension| !extension.eq_ignore_ascii_case("typ"))
        {
            return Err(invalid_input(
                "An Android original Typst source is required",
            ));
        }

        let owner = &self.profile.owner;
        let root = &self.profile.directory;
        let drafts = HeldObject::open(
            owner,
            root,
            DRAFTS.to_owned(),
            selection.drafts_token,
            Kind::Directory,
        )?;
        let draft_history = HeldObject::open(
            owner,
            root,
            DRAFT_HISTORY.to_owned(),
            selection.draft_history_token,
            Kind::Directory,
        )?;
        if usage.requires_empty_drafts() {
            require_empty_directory(&drafts.file)?;
            require_empty_directory(&draft_history.file)?;
        }
        let library = HeldObject::open(
            owner,
            root,
            LIBRARY.to_owned(),
            selection.library_token,
            Kind::Directory,
        )?;
        let source = HeldObject::open(
            owner,
            &library.file,
            leaf,
            selection.source_token,
            Kind::File,
        )?;
        Ok(AndroidOriginalSource {
            profile: self,
            library,
            source,
            drafts,
            draft_history,
            usage,
        })
    }
}

impl AndroidOriginalSource {
    /// Reopen from the original parent descriptors and compare the live file
    /// identity as well as the original token before exposing a read handle.
    pub fn open(&self) -> io::Result<AndroidOriginalFile<'_>> {
        Ok(AndroidOriginalFile {
            file: self.open_fd()?,
            owner: &self.profile.profile.owner,
            token: self.source.token,
        })
    }

    pub(super) fn profile(&self) -> &AndroidJournalLease {
        &self.profile
    }

    pub(super) fn verify_profile(&self) -> io::Result<()> {
        self.profile.verify(self.usage.requires_empty_journal())
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(super) fn save_scope(&self) -> Option<super::save::SaveFixture> {
        match self.usage {
            OriginalSourceUse::SaveFixture(scope) => Some(scope),
            _ => None,
        }
    }

    pub(super) fn leaf(&self) -> &OsStr {
        OsStr::from_bytes(self.source.parent_leaf.to_bytes())
    }

    pub(super) fn enrollment_tokens(&self) -> ([u8; TOKEN_BYTES], [u8; TOKEN_BYTES]) {
        (self.profile.profile.expected.0, self.source.token.0)
    }

    pub(super) fn open_fd(&self) -> io::Result<File> {
        self.verify_profile()?;
        let owner = &self.profile.profile.owner;
        let root = &self.profile.profile.directory;
        let drafts = self.drafts.reopen(owner, root)?;
        let history = self.draft_history.reopen(owner, root)?;
        if self.usage.requires_empty_drafts() {
            require_empty_directory(&drafts)?;
            require_empty_directory(&history)?;
        }
        let library = self.library.reopen(owner, root)?;
        match owner.open_owned(&library, c".weftext-workspace.json", Kind::File) {
            Err(error) if error.raw_os_error() == Some(libc::ENOENT) => {}
            Err(error) => return Err(error),
            Ok(_) => {
                return Err(denied(
                    "An Android managed workspace requires separate admission",
                ));
            }
        }
        self.source.reopen(owner, &library)
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(super) fn can_author_draft(&self) -> bool {
        !self.usage.requires_empty_drafts()
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(super) fn draft_source_identity(&self, file: &File) -> io::Result<crate::FileIdentity> {
        self.require_draft_author()?;
        require_same_file(file, &self.source.file)?;
        identity::observe(
            &self.profile.profile.owner,
            file,
            Kind::File,
            self.source.token,
        )
        .map(AndroidExtIdentity::for_original_journal)
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(super) fn draft_library(&self) -> io::Result<AndroidOriginalDirectory<'_>> {
        let owner = &self.profile.profile.owner;
        self.require_draft_author()?;
        self.verify_profile()?;
        let directory = self
            .library
            .reopen(owner, &self.profile.profile.directory)?;
        for marker in [
            c".weftext-workspace.json",
            c".weftext-format",
            c".weftext-mvp-commit.json",
        ] {
            match owner.open_owned(&directory, marker, Kind::File) {
                Err(error) if error.raw_os_error() == Some(libc::ENOENT) => {}
                Err(error) => return Err(error),
                Ok(_) => {
                    return Err(denied(
                        "Managed Android library requires separate admission",
                    ));
                }
            }
        }
        Ok(AndroidOriginalDirectory {
            directory,
            owner,
            token: self.library.token,
        })
    }

    #[cfg(feature = "android-storage-fixture")]
    pub(super) fn draft_directory(&self) -> io::Result<AndroidOriginalDirectory<'_>> {
        let owner = &self.profile.profile.owner;
        self.require_draft_author()?;
        self.verify_profile()?;
        let directory = self.drafts.reopen(owner, &self.profile.profile.directory)?;
        Ok(AndroidOriginalDirectory {
            directory,
            owner,
            token: self.drafts.token,
        })
    }

    #[cfg(feature = "android-storage-fixture")]
    fn require_draft_author(&self) -> io::Result<()> {
        if !self.can_author_draft() {
            return Err(denied("Android source has no Draft authority"));
        }
        Ok(())
    }
}
