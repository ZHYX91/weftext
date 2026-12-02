use std::{env, io, path::PathBuf};
use weftext_app::native_assets::NativeAssetPack;

fn main() -> io::Result<()> {
    let mut args = env::args_os().skip(1);
    let path = args
        .next()
        .map(PathBuf::from)
        .filter(|_| args.next().is_none())
        .ok_or_else(|| {
            io::Error::new(
                io::ErrorKind::InvalidInput,
                "Expected one new output directory",
            )
        })?;
    let bundle = NativeAssetPack::product()?;
    bundle.stage(&path)?;
    println!("{}", bundle.manifest_sha256());
    Ok(())
}
