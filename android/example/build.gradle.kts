plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
}

val repositoryRoot = layout.projectDirectory.dir("../..").asFile
val svelteOutput = layout.projectDirectory.dir("build/svelte")

val buildSvelteBundle by tasks.registering(Exec::class) {
    workingDir(repositoryRoot)
    commandLine("node", "node_modules/vite/bin/vite.js", "build", "--config", "android/example/vite.config.ts")
    inputs.dir(repositoryRoot.resolve("android/example/svelte"))
    inputs.dir(repositoryRoot.resolve("src"))
}

val buildSvelteIcons by tasks.registering(Exec::class) {
    workingDir(repositoryRoot)
    commandLine("node", "android/example/scripts/icons.ts")
    inputs.dir(repositoryRoot.resolve("android/example/svelte"))
    dependsOn(buildSvelteBundle)
}

android {
    namespace = "dev.sveltenative.example"
    compileSdk {
        version = release(37) {
            minorApiLevel = 1
        }
    }

    defaultConfig {
        applicationId = "dev.sveltenative.example"
        minSdk = 26
        targetSdk = 37
        versionCode = 1
        versionName = "0.0.0"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        ndk {
            abiFilters += listOf("arm64-v8a", "x86_64")
        }
    }

    buildFeatures {
        compose = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    sourceSets {
        getByName("main") {
            assets.srcDir(svelteOutput)
        }
    }

    packaging {
        jniLibs {
            pickFirsts += setOf("lib/*/libc++_shared.so", "lib/*/libhermesvm.so", "lib/*/libjsi.so")
            excludes += setOf(
                "lib/*/libreactnative.so",
                "lib/*/libhermestooling.so",
                "lib/*/libimagepipeline.so",
                "lib/*/libnative-filters.so",
                "lib/*/libnative-imagetranscoder.so",
                "lib/*/libandroidx.graphics.path.so",
            )
        }
    }
}

kotlin {
    jvmToolchain(21)
}

tasks.matching { it.name == "preBuild" || it.name.matches(Regex("merge.*Assets")) }.configureEach {
    dependsOn(buildSvelteIcons)
}

dependencies {
    implementation(project(":host"))
    implementation(platform(libs.compose.bom))
    implementation(libs.activity.compose)
    implementation(libs.compose.ui)
    implementation(libs.compose.material3)
    implementation(libs.compose.ui.tooling.preview)
    androidTestImplementation(platform(libs.compose.bom))
    androidTestImplementation(libs.compose.ui.test.junit4)
    androidTestImplementation(libs.androidx.test.ext.junit)
    androidTestImplementation(libs.androidx.test.runner)
    debugImplementation(libs.compose.ui.test.manifest)
}
