// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "SvelteNative",
    defaultLocalization: "en",
    platforms: [.iOS(.v18), .macOS(.v15), .visionOS(.v2)],
    products: [
        .library(name: "SvelteNative", targets: ["SvelteNative"]),
        .library(name: "SvelteNativeCharts", targets: ["SvelteNativeCharts"]),
        .library(name: "SvelteNativeMaps", targets: ["SvelteNativeMaps"]),
        .library(name: "SvelteNativeNotifications", targets: ["SvelteNativeNotifications"]),
    ],
    targets: [
        .binaryTarget(name: "SvelteNativeLayout", path: "Frameworks/SvelteNativeLayout.xcframework"),
        .target(
            name: "SvelteNative",
            dependencies: ["SvelteNativeLayout"],
            resources: [.copy("PrivacyInfo.xcprivacy"), .copy("TextEncodings.bin"), .process("en.lproj")],
            swiftSettings: [.defaultIsolation(MainActor.self)]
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
    ]
)
