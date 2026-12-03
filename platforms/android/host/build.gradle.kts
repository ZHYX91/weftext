import org.gradle.api.file.DirectoryProperty
import org.gradle.api.file.RegularFileProperty
import org.gradle.api.tasks.InputFile
import org.gradle.api.tasks.OutputDirectory
import org.gradle.api.tasks.TaskAction
import org.gradle.process.ExecOperations
import javax.inject.Inject

plugins { id("com.android.library"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "org.weftext.android.host"
    compileSdk = 35
    buildToolsVersion = "35.0.0"
    ndkVersion = "28.2.13676358"
    ndkPath = providers.gradleProperty("weftextProbeNdk").orNull
    defaultConfig {
        minSdk = 30
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        consumerProguardFiles("consumer-rules.pro")
    }
    testOptions { targetSdk = 35 }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    lint {
        abortOnError = true; warningsAsErrors = true
        // Version availability is not correctness: this build deliberately targets the installed SDK 35.
        disable += "GradleDependency"
    }
}
kotlin { compilerOptions { jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17) } }
dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20240303")
    androidTestImplementation("androidx.test:runner:1.6.2")
    androidTestImplementation("androidx.test.ext:junit:1.2.1")
}

abstract class CompilePrivateStorageProbe : DefaultTask() {
    @get:InputFile abstract val clang: RegularFileProperty
    @get:InputFile abstract val source: RegularFileProperty
    @get:OutputDirectory abstract val libraries: DirectoryProperty
    @get:Inject abstract val executor: ExecOperations

    @TaskAction fun compile() {
        for ((abi, target) in mapOf("x86_64" to "x86_64-linux-android30", "arm64-v8a" to "aarch64-linux-android30")) {
            val library = libraries.file("$abi/libweftext_storage_probe.so").get().asFile
            library.parentFile.mkdirs()
            executor.exec {
                commandLine(clang.get().asFile, "--target=$target", "-std=c17", "-O2", "-Wall", "-Wextra", "-Werror",
                    "-shared", "-fPIC", "-fvisibility=hidden", "-Wl,-z,relro,-z,now", source.get().asFile, "-o", library)
            }
        }
    }
}

androidComponents {
    onVariants(selector().withBuildType("debug")) { variant ->
        val test = variant.androidTest ?: error("The debug Android instrumentation component is required")
        val probe = tasks.register<CompilePrivateStorageProbe>("compilePrivateStorageProbe") {
            clang.set(layout.file(providers.gradleProperty("weftextProbeClang").map { file(it) }))
            source.set(layout.projectDirectory.file("src/androidTest/native/private_storage_probe.c"))
        }
        checkNotNull(test.sources.jniLibs).addGeneratedSourceDirectory(probe, CompilePrivateStorageProbe::libraries)
    }
}
