fn main() {
    println!("cargo:rerun-if-changed=src/android_jni.c");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("android") {
        let mut bridge = cc::Build::new();
        bridge.file("src/android_jni.c");
        if std::env::var_os("CARGO_FEATURE_ANDROID_APPLICATION").is_some() {
            println!("cargo:rerun-if-changed=src/application_jni.c");
            bridge.file("src/application_jni.c");
        }
        if std::env::var_os("CARGO_FEATURE_INSTRUMENTATION_FIXTURE").is_some() {
            println!("cargo:rerun-if-changed=examples/settled_fixture_jni.c");
            bridge.file("examples/settled_fixture_jni.c");
        }
        bridge
            .std("c17")
            .flag("-fvisibility=hidden")
            .warnings_into_errors(true)
            .compile("weftext_android_local_host");
    }
}
