// swift-tools-version: 6.2
import PackageDescription

let hermesVersion = "260318099.0.8"
let hermesChecksum = "cefc6576c4c38609a1439e099b5b62614699f9395773cd08d8a2e76b0b4611dc"

let package = Package(
    name: "SvelteNative",
    platforms: [.iOS(.v18), .macOS(.v15), .visionOS(.v2)],
    products: [
        .library(name: "SvelteNative", targets: ["SvelteNative"]),
        .library(name: "SvelteNativeCharts", targets: ["SvelteNativeCharts"]),
        .library(name: "SvelteNativeMaps", targets: ["SvelteNativeMaps"]),
        .library(name: "SvelteNativeNotifications", targets: ["SvelteNativeNotifications"]),
    ],
    traits: [.trait(name: "Hermes", description: "Adds the Hermes JavaScript engine beside JavaScriptCore.")],
    targets: [
        .binaryTarget(
            name: "hermesvm",
            url: "https://github.com/sveltenative/sveltenative/releases/download/hermes-v\(hermesVersion)/hermesvm.xcframework.zip",
            checksum: hermesChecksum
        ),
        .target(
            name: "HermesShim",
            dependencies: ["hermesvm"],
            linkerSettings: [.linkedLibrary("c++")]
        ),
        .target(
            name: "SvelteNative",
            dependencies: [.target(name: "HermesShim", condition: .when(traits: ["Hermes"]))],
            resources: [.copy("PrivacyInfo.xcprivacy"), .copy("TextEncodings.bin")],
            swiftSettings: [
                .defaultIsolation(MainActor.self), .define("SVELTE_NATIVE_HERMES", .when(traits: ["Hermes"])),
            ]
        ),
        .target(
            name: "SvelteNativeCharts",
            dependencies: ["SvelteNative"],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .target(
            name: "SvelteNativeMaps",
            dependencies: ["SvelteNative"],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .target(
            name: "SvelteNativeNotifications",
            dependencies: ["SvelteNative"],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .testTarget(
            name: "SvelteNativeTests",
            dependencies: ["SvelteNative"],
            resources: [.copy("Fixtures"), .process("Shaders")],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .testTarget(
            name: "SvelteNativeChartsTests",
            dependencies: ["SvelteNativeCharts", "SvelteNative"],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .testTarget(
            name: "SvelteNativeMapsTests",
            dependencies: ["SvelteNativeMaps", "SvelteNative"],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .testTarget(
            name: "SvelteNativeNotificationsTests",
            dependencies: ["SvelteNativeNotifications", "SvelteNative"],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
    ],
    cxxLanguageStandard: .cxx17
)
