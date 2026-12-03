//! Inspect actual shaped native paged glyphs, including nested frames.
use crate::{DEFAULT_LIBRARY_STYLE, Engine, StyleModule, world::LocalWorld};
use typst::{
    layout::{Abs, Frame, FrameItem},
    text::TextItem,
};
use typst_layout::PagedDocument;

fn compile_offline(engine: &Engine, root: &std::path::Path) -> PagedDocument {
    let style = StyleModule {
        path: "library-style.typ".into(),
        source: DEFAULT_LIBRARY_STYLE.into(),
        enabled: true,
        entry_function: "library-style".into(),
    };
    let source = "正文汉字简繁體\n\n`ABC代码漢字`\n\n$ \"数学中文\" = frac(1,2) + x^2 $";
    let path = root.join("note.typ");
    let world = LocalWorld::with_style(&engine.library, &engine.fonts, source, &path, root, &style)
        .unwrap();
    typst::compile::<PagedDocument>(&world).output.unwrap()
}

fn collect<'a>(frame: &'a Frame, out: &mut Vec<&'a TextItem>) {
    for (_, item) in frame.items() {
        match item {
            FrameItem::Group(group) => collect(&group.frame, out),
            FrameItem::Text(text) => out.push(text),
            _ => {}
        }
    }
}

#[test]
fn offline_paged_frames_use_real_cjk_body_code_and_math_fonts() {
    let engine = Engine::new_with_system_fonts(false).unwrap();
    let dir = tempfile::TempDir::new().unwrap();
    let document = compile_offline(&engine, dir.path());
    let mut items = vec![];
    for page in document.pages() {
        collect(&page.frame, &mut items);
    }
    assert!(!items.is_empty());
    for item in &items {
        for glyph in &item.glyphs {
            let text = &item.text[glyph.range()];
            if text.chars().any(|c| !c.is_control() && !c.is_whitespace()) {
                assert_ne!(
                    glyph.id,
                    0,
                    "missing real glyph for {text:?} in {}",
                    item.font.info().family
                );
            }
        }
    }
    for marker in ["正文", "汉字", "简繁體"] {
        assert!(
            items
                .iter()
                .any(|i| i.text.contains(marker) && i.font.info().family == "Noto Serif CJK SC"),
            "body {marker}: {items:?}"
        );
    }
    assert!(items.iter().any(|i|i.text.contains("代码漢字")&&i.font.info().family=="Noto Sans Mono CJK SC"),"raw: {items:?}");
    assert!(
        items
            .iter()
            .any(|i| i.text.contains("数学中文") && i.font.info().family == "Noto Serif CJK SC"),
        "math fonts: {:?}",
        items
            .iter()
            .map(|i| (&i.text, &i.font.info().family))
            .collect::<Vec<_>>()
    );
    assert!(
        items
            .iter()
            .any(|i| i.font.info().family == "New Computer Modern Math"
                && i.text
                    .chars()
                    .any(|c| matches!(c, '1' | '2' | '=' | '+' | '𝑥'))),
        "math structure: {items:?}"
    );
    let code = items
        .iter()
        .find(|i| i.text.contains("ABC") && i.font.info().family == "Noto Sans Mono CJK SC")
        .unwrap();
    for glyph in &code.glyphs {
        let text = &code.text[glyph.range()];
        if text.chars().all(|c| matches!(c, 'A' | 'B' | 'C')) {
            assert!((glyph.x_advance.at(Abs::pt(1.)).to_pt() - 0.5).abs() < 1e-6);
        } else if text.chars().all(|c| "代码漢字".contains(c)) {
            assert!((glyph.x_advance.at(Abs::pt(1.)).to_pt() - 1.).abs() < 1e-6);
        }
    }
}

#[test]
fn package_distribution_preserves_offline_font_order_and_native_shaping() {
    let embedded = Engine::new_with_system_fonts(false).unwrap();
    let mut seen = Vec::new();
    let declared_builtin = typst_assets::fonts().collect::<Vec<_>>();
    let package = Engine::new_with_distribution_fonts(|asset| {
        let bytes = crate::bundled_font_asset(asset.file())?;
        if let Some(&expected) = declared_builtin.get(seen.len()) {
            assert!(std::ptr::eq(bytes, expected));
        }
        assert_eq!(asset.byte_length(), bytes.len());
        assert_eq!(asset.sha256().len(), 64);
        seen.push(asset.file().to_owned());
        Some(bytes)
    })
    .unwrap();
    assert_eq!(seen.len(), 27);
    assert_eq!(seen[declared_builtin.len()], "NotoSansCJKsc-Regular.otf");
    assert_eq!(seen.last().unwrap(), "NotoSerifCJKtc-Bold.otf");
    assert_eq!(embedded.families, package.families);
    for index in 0..seen.len() {
        assert_eq!(
            embedded.fonts.book().info(index).unwrap(),
            package.fonts.book().info(index).unwrap()
        );
    }
    assert!(package.fonts.book().info(seen.len()).is_none());

    // Compare the actual CJK text, monospaced code and math glyphs, not
    // merely the configured font-family names.
    let dir = tempfile::TempDir::new().unwrap();
    let old_document = compile_offline(&embedded, dir.path());
    let new_document = compile_offline(&package, dir.path());
    let mut old = Vec::new();
    let mut new = Vec::new();
    for page in old_document.pages() {
        collect(&page.frame, &mut old);
    }
    for page in new_document.pages() {
        collect(&page.frame, &mut new);
    }
    assert!(!old.is_empty());
    assert_eq!(old.len(), new.len());
    for (old, new) in old.into_iter().zip(new) {
        assert_eq!(old.text, new.text);
        assert_eq!(old.font.info(), new.font.info());
        assert_eq!(old.glyphs.len(), new.glyphs.len());
        for (old, new) in old.glyphs.iter().zip(&new.glyphs) {
            assert_eq!(old.id, new.id);
            assert_eq!(old.range(), new.range());
            assert_eq!(old.x_advance, new.x_advance);
        }
    }
}

#[test]
fn package_distribution_refuses_missing_short_or_modified_bytes_without_fallback() {
    let mut attempts = 0;
    assert!(
        Engine::new_with_distribution_fonts(|_| {
            attempts += 1;
            None::<&'static [u8]>
        })
        .is_err()
    );
    assert_eq!(attempts, 1);
    assert!(
        Engine::new_with_distribution_fonts(|asset| {
            crate::bundled_font_asset(asset.file()).map(|bytes| &bytes[..bytes.len() - 1])
        })
        .is_err()
    );
    assert!(
        Engine::new_with_distribution_fonts(|asset| {
            let mut bytes = crate::bundled_font_asset(asset.file())?.to_vec();
            bytes[0] ^= 1;
            Some(bytes)
        })
        .is_err()
    );
}
