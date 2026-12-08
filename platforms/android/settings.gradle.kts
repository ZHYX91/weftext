pluginManagement {
    repositories { google(); mavenCentral(); gradlePluginPortal() }
    plugins { id("com.android.application") version "8.13.2" }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories { google(); mavenCentral() }
}
rootProject.name = "weftext-android"
include(":host")
if (providers.gradleProperty("weftextBuildApplication").orNull == "true") {
    include(":application")
}
if (providers.gradleProperty("weftextEngineJniRoot").isPresent) {
    include(":engine")
}
if (providers.gradleProperty("weftextStorageJniRoot").isPresent) {
    include(":storage")
}
if (providers.gradleProperty("weftextLocalHostJniRoot").isPresent) {
    include(":local-host")
}
