// swift-tools-version: 6.2
import Foundation
import PackageDescription

let hermesFramework = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "Hermes/hermesvm.xcframework")
let usesHermes =
    FileManager.default.fileExists(atPath: hermesFramework.path(percentEncoded: false))
    || ProcessInfo.processInfo.environment["SVELTE_NATIVE_HERMES"] == "1"

let hermesTargets: Array<Target> = [
    .binaryTarget(name: "hermesvm", path: "Hermes/hermesvm.xcframework"),
    .target(
        name: "HermesShim",
        dependencies: ["hermesvm"],
        path: "Sources/HermesShim",
        publicHeadersPath: "include",
        cxxSettings: [.headerSearchPath("../../Hermes/include")],
        linkerSettings: [.linkedLibrary("c++")]
    ),
]

let package = Package(
    name: "SvelteNative",
    platforms: [.iOS(.v18), .macOS(.v15), .visionOS(.v2)],
    products: [
        .library(name: "SvelteNative", targets: ["SvelteNative"]),
        .library(name: "SvelteNativeCharts", targets: ["SvelteNativeCharts"]),
        .library(name: "SvelteNativeMaps", targets: ["SvelteNativeMaps"]),
        .library(name: "SvelteNativeNotifications", targets: ["SvelteNativeNotifications"]),
    ],
    targets: (usesHermes ? hermesTargets : []) + [
        .target(
            name: "SvelteNative",
            dependencies: usesHermes ? ["HermesShim"] : [],
            resources: [.copy("PrivacyInfo.xcprivacy"), .copy("TextEncodings.bin")],
            swiftSettings: [.defaultIsolation(MainActor.self)] + (usesHermes ? [.define("SVELTE_NATIVE_HERMES")] : [])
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
