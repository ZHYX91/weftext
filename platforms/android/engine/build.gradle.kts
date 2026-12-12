plugins { id("com.android.library"); id("org.jetbrains.kotlin.android") }

android {
    namespace = "org.weftext.android.engine"
    compileSdk = 36
    buildToolsVersion = "35.0.0"
    defaultConfig {
        minSdk = 30
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        consumerProguardFiles("consumer-rules.pro")
        ndk { abiFilters += setOf("x86_64", "arm64-v8a") }
    }
    testOptions { targetSdk = 36 }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    sourceSets.getByName("main").jniLibs.setSrcDirs(
        listOf(file(providers.gradleProperty("weftextEngineJniRoot").get()))
    )
    sourceSets.getByName("androidTest").assets.setSrcDirs(
        listOf(file(providers.gradleProperty("weftextEngineFixtureRoot").get()))
    )
    // The isolated process maps the exact compiler font members of the APK.
    androidResources.noCompress += listOf("otf", "ttf")
    // Packaging must retain the exact qualified Rust binaries in both containers.
    packaging.jniLibs.keepDebugSymbols += "**/libweftext_frozen_worker_ffi.so"
    // Compress the dual-ABI test APK on disk without rewriting either ELF.
    packaging.jniLibs.useLegacyPackaging = true
    lint {
        abortOnError = true
        warningsAsErrors = true
        disable += "GradleDependency"
    }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
dependencies {
    api(project(":host"))
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}
