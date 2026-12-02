use crate::{EngineError, UiMessage};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::sync::OnceLock;
use typst::{
    foundations::Bytes,
    text::{Font, FontInfo},
};
use typst_kit::fonts::FontStore;

const CJK_MANIFEST: &str = include_str!("../../../resources/fonts/manifest.json");
const BUILTIN_MANIFEST: &str = include_str!("../../../resources/fonts/builtin-manifest.json");
const WEB_MANIFEST: &str = include_str!("../../../resources/fonts/web-manifest.json");

// Registration order is the original Engine fallback order.
const CJK_ORDER: [&str; 10] = [
    "NotoSansCJKsc-Regular.otf",
    "NotoSansCJKtc-Regular.otf",
    "NotoSansCJKsc-Bold.otf",
    "NotoSansCJKtc-Bold.otf",
    "NotoSansMonoCJKsc-Regular.otf",
    "NotoSansMonoCJKtc-Regular.otf",
    "NotoSerifCJKsc-Regular.otf",
    "NotoSerifCJKtc-Regular.otf",
    "NotoSerifCJKsc-Bold.otf",
    "NotoSerifCJKtc-Bold.otf",
];

/// One fixed native compiler font from the Engine distribution. A platform
/// resolves only this exact portable member of its qualified resource package.
pub struct DistributionFont {
    file: String,
    byte_length: usize,
    sha256: String,
}

impl DistributionFont {
    pub fn file(&self) -> &str {
        &self.file
    }

    pub fn byte_length(&self) -> usize {
        self.byte_length
    }

    pub fn sha256(&self) -> &str {
        &self.sha256
    }
}

fn parse_manifest(original: &str) -> Value {
    serde_json::from_str(original).expect("bundled font manifests are validated at build")
}

fn product_fonts() -> &'static [DistributionFont] {
    static FONTS: OnceLock<Vec<DistributionFont>> = OnceLock::new();
    FONTS.get_or_init(|| {
        let builtin = parse_manifest(BUILTIN_MANIFEST);
        let cjk = parse_manifest(CJK_MANIFEST);
        let cjk = cjk["fonts"].as_array().unwrap();
        assert_eq!(cjk.len(), CJK_ORDER.len(), "CJK font registration differs");
        let mut fonts = Vec::new();
        for (index, entry) in builtin["fonts"].as_array().unwrap().iter().enumerate() {
            assert_eq!(entry["embeddedIndex"].as_u64(), Some(index as u64));
            fonts.push(font_spec(entry));
        }
        for file in CJK_ORDER {
            let entry = cjk
                .iter()
                .find(|entry| entry["file"] == file)
                .expect("CJK registration names a distributed font");
            fonts.push(font_spec(entry));
        }
        fonts
    })
}

fn font_spec(entry: &Value) -> DistributionFont {
    let file = entry["file"].as_str().unwrap();
    assert!(file.ends_with(".otf") || file.ends_with(".ttf"));
    assert!(
        file.bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || b"._-".contains(&byte))
    );
    let byte_length = usize::try_from(entry["bytes"].as_u64().unwrap()).unwrap();
    assert!((1..=64 * 1024 * 1024).contains(&byte_length));
    let sha256 = entry["sha256"].as_str().unwrap();
    assert_eq!(sha256.len(), 64);
    assert!(
        sha256
            .bytes()
            .all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
    );
    DistributionFont {
        file: file.to_owned(),
        byte_length,
        sha256: sha256.to_owned(),
    }
}

pub(crate) fn distribution_store<B>(
    mut source: impl FnMut(&DistributionFont) -> Option<B>,
    verify: bool,
) -> Result<FontStore, EngineError>
where
    B: AsRef<[u8]> + Send + Sync + 'static,
{
    let mut store = FontStore::new();
    for spec in product_fonts() {
        let data = source(spec).ok_or_else(invalid_distribution)?;
        store.extend(qualified_faces(spec, data, verify)?);
    }
    Ok(store)
}

fn qualified_faces<B>(
    spec: &DistributionFont,
    data: B,
    verify: bool,
) -> Result<impl Iterator<Item = (Font, FontInfo)>, EngineError>
where
    B: AsRef<[u8]> + Send + Sync + 'static,
{
    let bytes = data.as_ref();
    if bytes.len() != spec.byte_length
        || (verify && format!("{:x}", Sha256::digest(bytes)) != spec.sha256)
    {
        return Err(invalid_distribution());
    }
    let mut fonts = Font::iter(Bytes::new(data)).peekable();
    if fonts.peek().is_none() {
        return Err(invalid_distribution());
    }
    Ok(fonts.map(|font| {
        let info = font.info().clone();
        (font, info)
    }))
}

pub(crate) fn invalid_distribution() -> EngineError {
    EngineError::new(UiMessage::font_readiness_manifest_invalid())
}

/// Distribution bytes embedded by non-Android build owners.
#[cfg(not(target_os = "android"))]
pub fn bundled_font_asset(name: &str) -> Option<&'static [u8]> {
    macro_rules! font {
        ($file:literal) => {
            include_bytes!(concat!(
                env!("CARGO_MANIFEST_DIR"),
                "/../../resources/fonts/",
                $file
            ))
            .as_slice()
        };
    }
    Some(match name {
        "NotoSansCJKsc-Regular.otf" => font!("NotoSansCJKsc-Regular.otf"),
        "NotoSansCJKtc-Regular.otf" => font!("NotoSansCJKtc-Regular.otf"),
        "NotoSansCJKsc-Bold.otf" => font!("NotoSansCJKsc-Bold.otf"),
        "NotoSansCJKtc-Bold.otf" => font!("NotoSansCJKtc-Bold.otf"),
        "NotoSansMonoCJKsc-Regular.otf" => font!("NotoSansMonoCJKsc-Regular.otf"),
        "NotoSansMonoCJKtc-Regular.otf" => font!("NotoSansMonoCJKtc-Regular.otf"),
        "NotoSerifCJKsc-Regular.otf" => font!("NotoSerifCJKsc-Regular.otf"),
        "NotoSerifCJKtc-Regular.otf" => font!("NotoSerifCJKtc-Regular.otf"),
        "NotoSerifCJKsc-Bold.otf" => font!("NotoSerifCJKsc-Bold.otf"),
        "NotoSerifCJKtc-Bold.otf" => font!("NotoSerifCJKtc-Bold.otf"),
        "WeftextWebSerif-Regular.woff2" => font!("WeftextWebSerif-Regular.woff2"),
        "WeftextWebSerif-Italic.woff2" => font!("WeftextWebSerif-Italic.woff2"),
        "LICENSE-NotoSansCJK.txt" => font!("LICENSE-NotoSansCJK.txt"),
        "LICENSE-NotoSerifCJK.txt" => font!("LICENSE-NotoSerifCJK.txt"),
        "NOTICE-TypstAssets.txt" => font!("NOTICE-TypstAssets.txt"),
        "NOTICE-WeftextWebFonts.txt" => font!("NOTICE-WeftextWebFonts.txt"),
        "LICENSE-LPPL-1.3c.txt" => font!("LICENSE-LPPL-1.3c.txt"),
        _ => {
            let index = product_fonts()
                .iter()
                .position(|entry| entry.file == name)?;
            typst_assets::fonts().nth(index)?
        }
    })
}

/// Android receives these bytes from its qualified installed asset package.
#[cfg(target_os = "android")]
pub fn bundled_font_asset(_name: &str) -> Option<&'static [u8]> {
    None
}

pub fn bundled_font_manifest() -> Value {
    let mut value = parse_manifest(CJK_MANIFEST);
    let builtin = parse_manifest(BUILTIN_MANIFEST);
    value["fonts"]
        .as_array_mut()
        .unwrap()
        .extend(builtin["fonts"].as_array().unwrap().iter().cloned());
    let web = parse_manifest(WEB_MANIFEST);
    for browser in web["fonts"].as_array().unwrap() {
        let native = value["fonts"]
            .as_array_mut()
            .unwrap()
            .iter_mut()
            .find(|native| native["file"] == browser["nativeFile"])
            .expect("browser derivative has an actual original font owner");
        native["browser"] = browser.clone();
    }
    value
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn distribution_rejects_an_exact_digest_without_a_native_font_face() {
        let invalid = b"this is not a font";
        let spec = DistributionFont {
            file: "synthetic.otf".into(),
            byte_length: invalid.len(),
            sha256: format!("{:x}", Sha256::digest(invalid)),
        };
        assert!(qualified_faces(&spec, invalid.as_slice(), true).is_err());
    }

    #[cfg(target_os = "android")]
    #[test]
    fn android_requires_the_installed_distribution_and_has_no_embedded_fallback() {
        for asset in product_fonts() {
            assert!(bundled_font_asset(asset.file()).is_none());
        }
        assert!(crate::Engine::new().is_err());
        assert!(crate::Engine::new_with_system_fonts(false).is_err());
    }

    #[cfg(not(target_os = "android"))]
    #[test]
    fn browser_derivatives_keep_the_exact_original_native_fonts_and_actual_delivery_identity() {
        let manifest = bundled_font_manifest();
        for name in ["NewCM10-Regular.otf", "NewCM10-Italic.otf"] {
            let native = manifest["fonts"]
                .as_array()
                .unwrap()
                .iter()
                .find(|entry| entry["file"] == name)
                .unwrap();
            let original = bundled_font_asset(name).unwrap();
            assert_eq!(&original[..4], b"OTTO");
            assert_eq!(
                format!("{:x}", Sha256::digest(original)),
                native["sha256"].as_str().unwrap()
            );
            let browser = &native["browser"];
            assert_eq!(browser["nativeFile"], name);
            assert_eq!(browser["source"]["sha256"], native["sha256"]);
            let delivered = bundled_font_asset(browser["file"].as_str().unwrap()).unwrap();
            assert_eq!(&delivered[..4], b"wOF2");
            assert_eq!(delivered.len() as u64, browser["bytes"].as_u64().unwrap());
            assert_eq!(
                format!("{:x}", Sha256::digest(delivered)),
                browser["sha256"].as_str().unwrap()
            );
        }
    }
}
