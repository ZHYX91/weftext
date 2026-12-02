fn main() {
    println!("cargo:rerun-if-changed=include/weftext_frozen_worker_v1.h");
    println!("cargo:rerun-if-changed=src/android_jni.c");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("android") {
        cc::Build::new()
            .file("src/android_jni.c")
            .include("include")
            .std("c17")
            .flag("-fvisibility=hidden")
            .warnings_into_errors(true)
            .compile("weftext_frozen_worker_android");
        println!("cargo:rustc-link-lib=android");
    }
}
