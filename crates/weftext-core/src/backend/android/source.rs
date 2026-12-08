//! First private Typst source bound to the exact selected profile and file.
use super::*;
use std::ffi::OsString;

pub(super) const LIBRARY: &CStr = c"library";
const DRAFTS: &CStr = c"drafts";
const DRAFT_HISTORY: &CStr = c"draft-history";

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
    profile: AndroidEmptyJournalProfile,
    library: HeldObject,
    source: HeldObject,
    drafts: HeldObject,
    draft_history: HeldObject,
}

impl AndroidEmptyJournalProfile {
    /// Bind an existing source and prove that this initial read scope has no
    /// retained Draft entries requiring normalization or recovery.
    pub fn bind_original_source(
        self,
        selection: AndroidOriginalSourceSelection,
    ) -> io::Result<AndroidOriginalSource> {
        self.verify()?;
        // SAFETY: profile owns this originally qualified lock FD for the
        // entire lifetime of the source reader.
        if unsafe { libc::flock(self.instance.as_raw_fd(), libc::LOCK_EX | libc::LOCK_NB) } != 0 {
            return Err(io::Error::last_os_error());
        }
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
        require_empty_directory(&drafts.file)?;
        let draft_history = HeldObject::open(
            owner,
            root,
            DRAFT_HISTORY.to_owned(),
            selection.draft_history_token,
            Kind::Directory,
        )?;
        require_empty_directory(&draft_history.file)?;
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

    pub(super) fn profile(&self) -> &AndroidEmptyJournalProfile {
        &self.profile
    }

    pub(super) fn leaf(&self) -> &OsStr {
        OsStr::from_bytes(self.source.parent_leaf.to_bytes())
    }

    pub(super) fn enrollment_tokens(&self) -> ([u8; TOKEN_BYTES], [u8; TOKEN_BYTES]) {
        (self.profile.profile.expected.0, self.source.token.0)
    }

    pub(super) fn open_fd(&self) -> io::Result<File> {
        self.profile.verify()?;
        let owner = &self.profile.profile.owner;
        let root = &self.profile.profile.directory;
        require_empty_directory(&self.drafts.reopen(owner, root)?)?;
        require_empty_directory(&self.draft_history.reopen(owner, root)?)?;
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
}
