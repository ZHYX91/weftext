plugins { id("com.android.library"); id("org.jetbrains.kotlin.android") }

android {
    namespace = "org.weftext.android.storage"
    compileSdk = 35
    buildToolsVersion = "35.0.0"
    defaultConfig {
        minSdk = 30
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        ndk { abiFilters += setOf("x86_64", "arm64-v8a") }
    }
    testOptions { targetSdk = 35 }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    sourceSets.getByName("androidTest").jniLibs.setSrcDirs(
        listOf(file(providers.gradleProperty("weftextStorageJniRoot").get()))
    )
    packaging.jniLibs.keepDebugSymbols += "**/libandroid_storage_capability.so"
    lint {
        abortOnError = true
        warningsAsErrors = true
        disable += "GradleDependency"
    }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
dependencies {
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}
