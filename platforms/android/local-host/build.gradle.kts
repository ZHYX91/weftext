plugins { id("com.android.library"); id("org.jetbrains.kotlin.android") }

android {
    namespace = "org.weftext.android.localhost"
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
    sourceSets.getByName("androidTest").apply {
        java.srcDir("../testing/local-host")
        jniLibs.setSrcDirs(listOf(file(providers.gradleProperty("weftextLocalHostJniRoot").get())))
    }
    packaging.jniLibs.keepDebugSymbols += "**/libandroid_local_host_fixture.so"
    lint {
        abortOnError = true
        warningsAsErrors = true
        disable += "GradleDependency"
    }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
dependencies {
    androidTestImplementation(project(":host"))
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}
