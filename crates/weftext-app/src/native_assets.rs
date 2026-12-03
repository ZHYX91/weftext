//! The local native surface's exact distribution resources.

use crate::{ASSETS, writing_api};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs::{self, OpenOptions},
    io::{self, Write},
    path::Path,
    sync::OnceLock,
};

const ENTRY: &str = "/index.html";
const MAX_FILES: usize = 4096;
const MAX_FILE_BYTES: usize = 64 * 1024 * 1024;
const MAX_TOTAL_BYTES: usize = 512 * 1024 * 1024;

/// Native scheme handlers must also validate the actual origin, method, frame,
/// and navigation independently of this static response policy.
pub const CONTENT_SECURITY_POLICY: &str = "default-src 'none'; script-src 'self'; \
    style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; \
    connect-src 'none'; worker-src 'self' blob:; frame-src 'none'; object-src 'none'; \
    base-uri 'none'; form-action 'none'";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeAsset {
    media_type: &'static str,
    byte_length: usize,
    sha256: String,
    #[serde(skip)]
    bytes: &'static [u8],
    #[serde(skip)]
    font_verification: Option<OnceLock<bool>>,
}

impl NativeAsset {
    pub fn bytes(&self) -> &'static [u8] {
        self.bytes
    }

    pub fn media_type(&self) -> &'static str {
        self.media_type
    }

    fn verified(&self) -> bool {
        self.font_verification
            .as_ref()
            .is_none_or(|result| *result.get_or_init(|| sha256(self.bytes) == self.sha256))
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Manifest<'a> {
    schema_version: u8,
    product_version: &'static str,
    entry: &'static str,
    aliases: BTreeMap<&'static str, &'static str>,
    content_security_policy: &'static str,
    files: &'a BTreeMap<String, NativeAsset>,
}

/// Read-only, in-memory routing for the local HTML entry, Vite output and
/// the Engine's exact distribution fonts. No lookup opens a filesystem path.
pub struct NativeAssetPack {
    files: BTreeMap<String, NativeAsset>,
    manifest: Vec<u8>,
    manifest_sha256: String,
}

impl NativeAssetPack {
    pub fn product() -> io::Result<&'static Self> {
        static PACK: OnceLock<Result<NativeAssetPack, String>> = OnceLock::new();
        PACK.get_or_init(|| Self::load().map_err(|error| error.to_string()))
            .as_ref()
            .map_err(|error| invalid(error.clone()))
    }

    /// Takes an exact origin-relative URL path. The root alias is explicit;
    /// percent escapes, case variants, alternate documents and extras have
    /// no entry. This convenience alias does not grant document navigation.
    /// A declared font is unavailable until its bytes pass verification.
    pub fn get(&self, path: &str) -> Option<&NativeAsset> {
        self.files
            .get(if path == "/" { ENTRY } else { path })
            .filter(|asset| asset.verified())
    }

    pub fn manifest(&self) -> &[u8] {
        &self.manifest
    }

    /// Pin this digest in the native package inputs or the build receipt.
    pub fn manifest_sha256(&self) -> &str {
        &self.manifest_sha256
    }

    /// Verify and stage members into a new build directory. Write the
    /// manifest only after every member has been written and flushed.
    pub fn stage(&self, output: &Path) -> io::Result<()> {
        for (path, asset) in &self.files {
            if !asset.verified() {
                return Err(invalid(format!(
                    "Engine font bytes do not match its manifest: {path}"
                )));
            }
        }
        fs::create_dir(output)?;
        fs::create_dir(output.join("assets"))?;
        fs::create_dir(output.join("fonts"))?;
        for (path, asset) in &self.files {
            write_new(&output.join(&path[1..]), asset.bytes)?;
        }
        write_new(&output.join("manifest.json"), self.manifest())
    }

    fn load() -> io::Result<Self> {
        let entry = ASSETS
            .get_file("index.html")
            .ok_or_else(|| invalid("The embedded frontend has no index.html"))?;
        let frontend = ASSETS
            .get_dir("assets")
            .ok_or_else(|| invalid("The embedded frontend has no assets directory"))?;
        if frontend.dirs().next().is_some() || frontend.files().next().is_none() {
            return Err(invalid("Expected a flat, nonempty Vite assets directory"));
        }
        let mut builder = PackBuilder::default();
        builder.add(ENTRY.into(), "text/html", entry.contents())?;
        for file in frontend.files() {
            let name = file
                .path()
                .file_name()
                .and_then(|name| name.to_str())
                .filter(|name| valid_leaf(name))
                .ok_or_else(|| invalid("Invalid Vite asset name"))?;
            let content_type = frontend_mime(name)
                .ok_or_else(|| invalid(format!("Unsupported Vite asset type: {name}")))?;
            builder.add(format!("/assets/{name}"), content_type, file.contents())?;
        }
        let manifest = weftext_engine::bundled_font_manifest();
        let fonts = manifest["fonts"]
            .as_array()
            .ok_or_else(|| invalid("Engine font manifest must contain its fonts"))?;
        for font in fonts {
            builder.add_font(font)?;
            if let Some(browser) = font.get("browser") {
                builder.add_font(browser)?;
            }
        }
        for name in std::mem::take(&mut builder.font_licenses) {
            let (mime, bytes) = engine_asset(&name)?;
            builder.add(format!("/fonts/{name}"), mime, bytes)?;
        }
        builder.finish()
    }
}

#[derive(Default)]
struct PackBuilder {
    files: BTreeMap<String, NativeAsset>,
    portable_names: BTreeSet<String>,
    font_licenses: BTreeSet<String>,
    total_bytes: usize,
}

impl PackBuilder {
    fn finish(self) -> io::Result<NativeAssetPack> {
        let files = self.files;
        let manifest = serde_json::to_vec(&Manifest {
            schema_version: 1,
            product_version: env!("CARGO_PKG_VERSION"),
            entry: ENTRY,
            aliases: BTreeMap::from([("/", ENTRY)]),
            content_security_policy: CONTENT_SECURITY_POLICY,
            files: &files,
        })
        .map_err(io::Error::other)?;
        Ok(NativeAssetPack {
            manifest_sha256: sha256(&manifest),
            files,
            manifest,
        })
    }

    fn add(
        &mut self,
        path: String,
        media_type: &'static str,
        bytes: &'static [u8],
    ) -> io::Result<()> {
        self.insert(path, media_type, bytes, None)
    }

    fn insert(
        &mut self,
        path: String,
        media_type: &'static str,
        bytes: &'static [u8],
        declared_digest: Option<&str>,
    ) -> io::Result<()> {
        if self.files.len() == MAX_FILES
            || bytes.is_empty()
            || bytes.len() > MAX_FILE_BYTES
            || bytes.len() > MAX_TOTAL_BYTES - self.total_bytes
        {
            return Err(invalid(format!(
                "Native asset count or size exceeded: {path}"
            )));
        }
        if !self.portable_names.insert(path.to_ascii_lowercase()) {
            return Err(invalid(format!("Duplicate native asset path: {path}")));
        }
        self.total_bytes += bytes.len();
        self.files.insert(
            path,
            NativeAsset {
                media_type,
                byte_length: bytes.len(),
                sha256: declared_digest.map_or_else(|| sha256(bytes), str::to_owned),
                bytes,
                font_verification: declared_digest.map(|_| OnceLock::new()),
            },
        );
        Ok(())
    }

    fn add_declared_font(
        &mut self,
        name: &str,
        mime: &'static str,
        bytes: &'static [u8],
        byte_length: Option<u64>,
        digest: Option<&str>,
    ) -> io::Result<()> {
        let digest = digest
            .filter(|digest| {
                byte_length == Some(bytes.len() as u64)
                    && digest.len() == 64
                    && digest
                        .bytes()
                        .all(|byte| byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase())
            })
            .ok_or_else(|| invalid(format!("Invalid Engine font metadata: {name}")))?;
        // The embedded bytes are immutable. Defer the hash until the font's
        // first delivery, or verify it when staging the complete pack.
        self.insert(format!("/fonts/{name}"), mime, bytes, Some(digest))
    }

    fn add_font(&mut self, font: &serde_json::Value) -> io::Result<()> {
        let name = font["file"]
            .as_str()
            .ok_or_else(|| invalid("Missing Engine font file name"))?;
        let (mime, bytes) = engine_asset(name)?;
        self.add_declared_font(
            name,
            mime,
            bytes,
            font["bytes"].as_u64(),
            font["sha256"].as_str(),
        )?;
        if let Some(license) = font.get("licenseFile") {
            self.add_license(license)?;
        }
        if let Some(licenses) = font.get("licenseFiles") {
            let licenses = licenses
                .as_array()
                .ok_or_else(|| invalid("Invalid Engine notice list"))?;
            for license in licenses {
                self.add_license(license)?;
            }
        }
        Ok(())
    }

    fn add_license(&mut self, license: &serde_json::Value) -> io::Result<()> {
        let name = license
            .as_str()
            .filter(|name| name.ends_with(".txt"))
            .ok_or_else(|| invalid("Invalid Engine notice name"))?;
        self.font_licenses.insert(name.into());
        Ok(())
    }
}

fn engine_asset(name: &str) -> io::Result<(&'static str, &'static [u8])> {
    if !valid_leaf(name) {
        return Err(invalid("Invalid Engine asset name"));
    }
    writing_api::font_asset_parts(name)
        .ok_or_else(|| invalid(format!("Missing distribution font asset: {name}")))
}

fn frontend_mime(name: &str) -> Option<&'static str> {
    Some(match name.rsplit_once('.')?.1 {
        "js" | "mjs" => "text/javascript",
        "css" => "text/css",
        "json" => "application/json",
        "wasm" => "application/wasm",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        _ => return None,
    })
}

fn valid_leaf(name: &str) -> bool {
    if name.is_empty()
        || name.len() > 255
        || name.starts_with('.')
        || name.ends_with('.')
        || !name
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || b"._-".contains(&byte))
    {
        return false;
    }
    let stem = name.split('.').next().unwrap().to_ascii_uppercase();
    !matches!(stem.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        && !matches!(
            stem.as_bytes(),
            [b'C', b'O', b'M', b'1'..=b'9'] | [b'L', b'P', b'T', b'1'..=b'9']
        )
}

fn invalid(message: impl Into<String>) -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, message.into())
}

fn sha256(bytes: &[u8]) -> String {
    format!("{:x}", Sha256::digest(bytes))
}

fn write_new(path: &Path, bytes: &[u8]) -> io::Result<()> {
    let mut file = OpenOptions::new().write(true).create_new(true).open(path)?;
    file.write_all(bytes)?;
    file.sync_all()
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{
        body::{Body, to_bytes},
        http::{Request, StatusCode, header},
    };

    #[test]
    fn entry_and_manifest_lookup_leave_fonts_unverified_until_delivery_or_staging() {
        let mut builder = PackBuilder::default();
        builder.add(ENTRY.into(), "text/html", b"entry").unwrap();
        let digest = sha256(b"font");
        assert!(
            builder
                .add_declared_font(
                    "wrong-length.woff2",
                    "font/woff2",
                    b"font",
                    Some(5),
                    Some(&digest)
                )
                .is_err()
        );
        for name in ["first.woff2", "second.woff2"] {
            builder
                .add_declared_font(name, "font/woff2", b"font", Some(4), Some(&digest))
                .unwrap();
        }
        let pack = builder.finish().unwrap();
        let first = "/fonts/first.woff2";
        let second = "/fonts/second.woff2";
        let verified = |path: &str| {
            pack.files[path]
                .font_verification
                .as_ref()
                .unwrap()
                .get()
                .copied()
        };
        assert_eq!(pack.get("/").unwrap().bytes(), b"entry");
        let manifest: serde_json::Value = serde_json::from_slice(pack.manifest()).unwrap();
        assert_eq!(manifest["files"][first]["byteLength"], 4);
        assert_eq!(manifest["files"][first]["sha256"], digest);
        assert_eq!(verified(first), None);
        assert_eq!(verified(second), None);
        assert_eq!(pack.get(first).unwrap().bytes(), b"font");
        assert_eq!(verified(first), Some(true));
        assert_eq!(verified(second), None);

        let temp = tempfile::tempdir().unwrap();
        let output = temp.path().join("pack");
        pack.stage(&output).unwrap();
        assert_eq!(verified(second), Some(true));
        assert_eq!(
            fs::read(output.join("fonts/second.woff2")).unwrap(),
            b"font"
        );
    }

    #[test]
    fn a_same_size_corrupt_font_is_withheld_and_cannot_be_staged() {
        let path = "/fonts/corrupt.woff2";
        let make_pack = || {
            let mut builder = PackBuilder::default();
            builder.add(ENTRY.into(), "text/html", b"entry").unwrap();
            builder
                .add_declared_font(
                    "corrupt.woff2",
                    "font/woff2",
                    b"evil",
                    Some(4),
                    Some(&sha256(b"font")),
                )
                .unwrap();
            builder.finish().unwrap()
        };
        let served = make_pack();
        assert_eq!(served.get("/").unwrap().bytes(), b"entry");
        assert!(served.get(path).is_none());
        assert!(served.get(path).is_none());
        assert_eq!(
            served.files[path].font_verification.as_ref().unwrap().get(),
            Some(&false)
        );

        let staged = make_pack();
        let temp = tempfile::tempdir().unwrap();
        let output = temp.path().join("pack");
        let error = staged.stage(&output).unwrap_err();
        assert_eq!(error.kind(), io::ErrorKind::InvalidData);
        assert!(error.to_string().contains(path));
        assert!(!output.exists());
    }

    #[test]
    fn staging_records_exact_bytes_and_preserves_existing_output() {
        let mut builder = PackBuilder::default();
        builder.add(ENTRY.into(), "text/html", b"entry").unwrap();
        builder
            .add("/assets/script.mjs".into(), "text/javascript", b"script")
            .unwrap();
        let pack = builder.finish().unwrap();
        let temp = tempfile::tempdir().unwrap();
        let output = temp.path().join("pack");
        pack.stage(&output).unwrap();
        let manifest = fs::read(output.join("manifest.json")).unwrap();
        assert_eq!(manifest, pack.manifest());
        assert_eq!(sha256(&manifest), pack.manifest_sha256());
        let inventory: serde_json::Value = serde_json::from_slice(&manifest).unwrap();
        let script = fs::read(output.join("assets/script.mjs")).unwrap();
        assert_eq!(script, b"script");
        let member = &inventory["files"]["/assets/script.mjs"];
        assert_eq!(member["mediaType"], "text/javascript");
        assert_eq!(member["byteLength"], script.len());
        assert_eq!(member["sha256"], sha256(&script));
        assert_eq!(
            pack.stage(&output).unwrap_err().kind(),
            io::ErrorKind::AlreadyExists
        );
        assert_eq!(fs::read(output.join("manifest.json")).unwrap(), manifest);
    }

    #[test]
    fn build_names_and_aliases_cannot_escape_the_manifest() {
        for path in [
            "",
            ".",
            "x.",
            "..",
            "a/other.js",
            "a\\b.js",
            "NUL.js",
            "lpt9.CSS",
            "C:drive",
            "escape%2f",
            "空.js",
            "x.js?bare",
        ] {
            assert!(!valid_leaf(path), "{path}");
        }
        assert!(valid_leaf("ui-messages.en-US-a9A_b.js"));
        assert!(frontend_mime("asset.js.map").is_none());
        let mut builder = PackBuilder::default();
        builder
            .add("/assets/File.js".into(), "text/javascript", b"1")
            .unwrap();
        assert!(
            builder
                .add("/assets/file.js".into(), "text/javascript", b"2")
                .is_err()
        );
        assert!(
            builder
                .add("/assets/empty.js".into(), "text/javascript", b"")
                .is_err()
        );
        let pack = NativeAssetPack::product().unwrap();
        assert!(std::ptr::eq(
            pack.get("/").unwrap(),
            pack.get(ENTRY).unwrap()
        ));
        for path in [
            "",
            "index.html",
            "/INDEX.html",
            "//index.html",
            "/%69ndex.html",
            "/index.html?continue=x",
            "/index.html#x",
            "/assets/../index.html",
            "/hosted.html",
            "/capture.html",
            "/manifest.json",
            "/fonts/manifest.json",
            "/fonts/README.md",
            "/fonts/../index.html",
            "/existing-user.typ",
        ] {
            assert!(pack.get(path).is_none(), "{path}");
        }
    }

    fn referenced_paths<'a>(source: &'a str, prefix: &'a str) -> impl Iterator<Item = &'a str> {
        source.match_indices(prefix).map(move |(start, _)| {
            let leaf = &source[start + prefix.len()..];
            let end = leaf
                .bytes()
                .position(|byte| !byte.is_ascii_alphanumeric() && !b"._-".contains(&byte))
                .unwrap_or(leaf.len());
            &source[start..start + prefix.len() + end]
        })
    }

    #[test]
    fn product_pack_contains_actual_vite_references_and_engine_fonts() {
        let pack = NativeAssetPack::product().unwrap();
        let pack_manifest: serde_json::Value = serde_json::from_slice(pack.manifest()).unwrap();
        assert_eq!(pack_manifest["schemaVersion"], 1);
        assert_eq!(pack_manifest["entry"], ENTRY);
        assert_eq!(pack_manifest["aliases"]["/"], ENTRY);
        assert_eq!(
            pack_manifest["contentSecurityPolicy"],
            CONTENT_SECURITY_POLICY
        );
        let html = std::str::from_utf8(pack.get(ENTRY).unwrap().bytes()).unwrap();
        let startup = referenced_paths(html, "/assets/").collect::<Vec<_>>();
        assert!(!startup.is_empty());
        assert!(startup.iter().all(|path| pack.get(path).is_some()));
        let frontend = ASSETS.get_dir("assets").unwrap();
        let mut font_references = BTreeSet::new();
        let mut workers = 0;
        for file in frontend.files() {
            let path = format!("/{}", file.path().to_str().unwrap());
            let asset = pack.get(&path).unwrap();
            assert!(std::ptr::eq(asset.bytes(), file.contents()), "{path}");
            if asset.media_type() == "text/css" {
                let css = std::str::from_utf8(asset.bytes()).unwrap();
                for url in referenced_paths(css, "/fonts/") {
                    let font = pack
                        .get(url)
                        .unwrap_or_else(|| panic!("Missing Engine font {url}"));
                    assert!(font.media_type().starts_with("font/"));
                    font_references.insert(url);
                }
            }
            if path.ends_with(".mjs") {
                assert_eq!(asset.media_type(), "text/javascript");
                workers += 1;
            }
        }
        assert!(font_references.len() >= 20);
        assert!(workers > 0);
        let web = &pack_manifest["files"]["/fonts/WeftextWebSerif-Regular.woff2"];
        assert_eq!(web["mediaType"], "font/woff2");
        assert_eq!(
            web["sha256"],
            "df9bbd9db797b4bc45d50a79f846ee70a9e88f5feaaee84dc2912a6700a377db"
        );
    }

    #[tokio::test]
    async fn original_http_font_route_and_pack_deliver_the_same_allowed_bytes() {
        let pack = NativeAssetPack::product().unwrap();
        for path in [
            "/fonts/NewCM10-Regular.otf",
            "/fonts/WeftextWebSerif-Italic.woff2",
            "/fonts/NOTICE-WeftextWebFonts.txt",
            "/fonts/LICENSE-LPPL-1.3c.txt",
        ] {
            let member = pack.get(path).unwrap();
            let request = Request::builder().uri(path).body(Body::empty()).unwrap();
            let response = crate::assets(request).await;
            assert_eq!(response.status(), StatusCode::OK);
            assert_eq!(
                response.headers()[header::CONTENT_TYPE],
                member.media_type()
            );
            let body = to_bytes(response.into_body(), member.bytes().len())
                .await
                .unwrap();
            assert_eq!(body.as_ref(), member.bytes());
        }
        for path in [
            "/fonts/README.md",
            "/fonts/web-sources/NewCM10-Regular.otf",
            "/fonts/manifest.json",
        ] {
            let request = Request::builder().uri(path).body(Body::empty()).unwrap();
            assert_eq!(crate::assets(request).await.status(), StatusCode::NOT_FOUND);
        }
    }
}
