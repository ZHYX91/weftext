plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }

val fixtureJni = providers.gradleProperty("weftextLocalHostJniRoot")
android {
    namespace = "org.weftext.android"
    compileSdk = 35
    buildToolsVersion = "35.0.0"
    defaultConfig {
        applicationId = "org.weftext.android"
        minSdk = 30
        targetSdk = 35
        versionCode = 1
        versionName = providers.gradleProperty("weftextApplicationVersion").get()
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    lint {
        abortOnError = true
        warningsAsErrors = true
        disable += "GradleDependency"
    }
    if (fixtureJni.isPresent) {
        sourceSets.getByName("androidTest").apply {
            java.srcDir("../testing/local-host")
            jniLibs.setSrcDirs(listOf(file(fixtureJni.get())))
        }
        packaging.jniLibs.keepDebugSymbols += "**/libandroid_local_host_fixture.so"
    }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
dependencies {
    implementation(project(":host"))
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}
