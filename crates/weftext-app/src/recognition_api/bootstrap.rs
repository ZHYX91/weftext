//! Identity of the explicitly operator-selected Python tool, not an installer
//! byte attestation. No third-party runtime code runs before qualification.
use std::{
    collections::BTreeMap,
    fs::{self, File, OpenOptions},
    io::{self, Read},
    os::windows::{
        fs::{MetadataExt, OpenOptionsExt},
        io::AsRawHandle,
    },
    path::{Component, Path},
};
use windows::Win32::{
    Foundation::HANDLE,
    Storage::FileSystem::{FILE_ID_INFO, FileIdInfo, GetFileInformationByHandleEx},
};

fn refused() -> io::Error {
    io::Error::new(
        io::ErrorKind::PermissionDenied,
        "The selected recognition Python identity is not qualified",
    )
}
fn identity(file: &File) -> io::Result<(u64, [u8; 16])> {
    let mut value = FILE_ID_INFO::default();
    unsafe {
        GetFileInformationByHandleEx(
            HANDLE(file.as_raw_handle()),
            FileIdInfo,
            (&mut value as *mut FILE_ID_INFO).cast(),
            std::mem::size_of::<FILE_ID_INFO>() as u32,
        )
    }
    .map_err(io::Error::other)?;
    Ok((value.VolumeSerialNumber, value.FileId.Identifier))
}

pub(super) struct Bootstrap {
    files: Vec<(File, (u64, [u8; 16]))>,
}
impl Bootstrap {
    fn retain(&mut self, path: &Path, directory: bool) -> io::Result<()> {
        if !path.is_absolute() || path.components().any(|c| matches!(c, Component::ParentDir)) {
            return Err(refused());
        }
        for ancestor in path
            .ancestors()
            .skip(1)
            .collect::<Vec<_>>()
            .into_iter()
            .rev()
        {
            let file = OpenOptions::new()
                .access_mode(0x80)
                .share_mode(3)
                .custom_flags(0x02000000 | 0x00200000)
                .open(ancestor)?;
            let metadata = file.metadata()?;
            if !metadata.is_dir() || metadata.file_attributes() & 0x400 != 0 {
                return Err(refused());
            }
            let id = identity(&file)?;
            self.files.push((file, id));
        }
        let file = OpenOptions::new()
            .read(true)
            .share_mode(if directory { 3 } else { 1 })
            .custom_flags(0x00200000 | if directory { 0x02000000 } else { 0 })
            .open(path)?;
        let metadata = file.metadata()?;
        if metadata.file_attributes() & 0x400 != 0 || metadata.is_dir() != directory {
            return Err(refused());
        }
        let id = identity(&file)?;
        self.files.push((file, id));
        Ok(())
    }
    pub(super) fn select(root: &Path) -> io::Result<Self> {
        let mut selected = Self { files: vec![] };
        selected.retain(root, true)?;
        selected.retain(&root.join("installation.json"), false)?;
        let mut bytes = vec![];
        (&selected.files.last().unwrap().0)
            .take(256 * 1024 + 1)
            .read_to_end(&mut bytes)?;
        if bytes.len() > 256 * 1024 {
            return Err(refused());
        }
        let manifest: serde_json::Value = serde_json::from_slice(&bytes).map_err(|_| refused())?;
        let python = root.join("venv/Scripts/python.exe");
        let config = root.join("venv/pyvenv.cfg");
        let base = Path::new(
            manifest["python"]["basePath"]
                .as_str()
                .ok_or_else(refused)?,
        );
        if manifest["version"] != 1
            || manifest["runtimeDir"].as_str().map(Path::new) != Some(root)
            || manifest["python"]["path"].as_str().map(Path::new) != Some(python.as_path())
        {
            return Err(refused());
        }
        selected.retain(&python, false)?;
        selected.retain(&config, false)?;
        if selected.files.last().unwrap().0.metadata()?.len() > 16 * 1024 {
            return Err(refused());
        }
        selected.retain(base, false)?;
        let settings = fs::read_to_string(&config)?;
        let settings = settings
            .lines()
            .filter_map(|line| line.split_once(" = "))
            .collect::<BTreeMap<_, _>>();
        let home = Path::new(settings.get("home").copied().ok_or_else(refused)?);
        selected.retain(home, true)?;
        if settings.get("include-system-site-packages") != Some(&"false")
            || fs::canonicalize(home)? != fs::canonicalize(base.parent().ok_or_else(refused)?)?
        {
            return Err(refused());
        }
        selected.check()?;
        Ok(selected)
    }
    pub(super) fn check(&self) -> io::Result<()> {
        for (file, original) in &self.files {
            if identity(file)? != *original || file.metadata()?.file_attributes() & 0x400 != 0 {
                return Err(refused());
            }
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn fixture() -> (tempfile::TempDir, std::path::PathBuf) {
        let temporary = tempfile::tempdir().unwrap();
        let root = temporary.path().join("runtime");
        let base = temporary.path().join("operator-python");
        fs::create_dir_all(root.join("venv/Scripts")).unwrap();
        fs::create_dir(&base).unwrap();
        let python = root.join("venv/Scripts/python.exe");
        fs::write(&python, b"operator-selected tool fixture").unwrap();
        fs::write(base.join("python.exe"), b"operator base tool fixture").unwrap();
        fs::write(
            root.join("venv/pyvenv.cfg"),
            format!(
                "home = {}\ninclude-system-site-packages = false\n",
                base.display()
            ),
        )
        .unwrap();
        fs::write(root.join("installation.json"), serde_json::to_vec(&serde_json::json!({
            "version": 1, "runtimeDir": root, "python": {"path": python, "basePath": base.join("python.exe")}
        })).unwrap()).unwrap();
        (temporary, root)
    }
    #[test]
    fn original_operator_tool_and_manifest_stay_protected_until_dispatch_scope_ends() {
        let (_temporary, root) = fixture();
        let selected = Bootstrap::select(&root).unwrap();
        selected.check().unwrap();
        assert!(fs::write(root.join("venv/Scripts/python.exe"), b"replacement").is_err());
        assert!(fs::write(root.join("installation.json"), b"{}").is_err());
        assert!(fs::rename(root.join("venv"), root.join("different-venv")).is_err());
        drop(selected);
        fs::write(root.join("venv/Scripts/python.exe"), b"released").unwrap();
    }
    #[test]
    fn contradictory_venv_home_and_base_tool_are_refused() {
        let (_temporary, root) = fixture();
        fs::write(
            root.join("venv/pyvenv.cfg"),
            format!(
                "home = {}\ninclude-system-site-packages = false\n",
                root.display()
            ),
        )
        .unwrap();
        assert!(Bootstrap::select(&root).is_err());
    }
    #[test]
    fn junction_cannot_redirect_the_selected_python_tool() {
        let (temporary, root) = fixture();
        let original = root.join("venv").join("Scripts");
        let outside = temporary.path().join("outside-scripts");
        fs::rename(&original, &outside).unwrap();
        let status = std::process::Command::new("cmd.exe")
            .args(["/d", "/c", "mklink", "/J"])
            .arg(&original)
            .arg(&outside)
            .output()
            .unwrap();
        assert!(
            status.status.success(),
            "mklink /J: {}",
            String::from_utf8_lossy(&status.stderr)
        );
        assert!(Bootstrap::select(&root).is_err());
        assert_eq!(
            fs::read(outside.join("python.exe")).unwrap(),
            b"operator-selected tool fixture"
        );
        fs::remove_dir(original).unwrap();
    }
    #[test]
    fn home_junction_to_the_same_base_does_not_establish_operator_identity() {
        let (temporary, root) = fixture();
        let home = temporary.path().join("linked-home");
        let base = temporary.path().join("operator-python");
        let status = std::process::Command::new("cmd.exe")
            .args(["/d", "/c", "mklink", "/J"])
            .arg(&home)
            .arg(&base)
            .output()
            .unwrap();
        assert!(
            status.status.success(),
            "mklink /J: {}",
            String::from_utf8_lossy(&status.stderr)
        );
        fs::write(
            root.join("venv/pyvenv.cfg"),
            format!(
                "home = {}\ninclude-system-site-packages = false\n",
                home.display()
            ),
        )
        .unwrap();
        assert!(Bootstrap::select(&root).is_err());
        assert_eq!(
            fs::read(base.join("python.exe")).unwrap(),
            b"operator base tool fixture"
        );
        fs::remove_dir(home).unwrap();
    }
}
