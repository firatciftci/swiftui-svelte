// swift-tools-version: 6.2
import PackageDescription

let package = Package(
    name: "SvelteSwiftUI",
    platforms: [.iOS(.v18), .macOS(.v15), .visionOS(.v2)],
    products: [
        .library(name: "SvelteSwiftUI", targets: ["SvelteSwiftUI"]),
        .library(name: "SvelteSwiftUICharts", targets: ["SvelteSwiftUICharts"]),
    ],
    targets: [
        .target(
            name: "SvelteSwiftUI",
            resources: [.copy("PrivacyInfo.xcprivacy"), .copy("TextEncodings.bin")],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .target(
            name: "SvelteSwiftUICharts",
            dependencies: ["SvelteSwiftUI"],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .testTarget(
            name: "SvelteSwiftUITests",
            dependencies: ["SvelteSwiftUI"],
            resources: [.copy("Fixtures"), .process("Shaders")],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
        .testTarget(
            name: "SvelteSwiftUIChartsTests",
            dependencies: ["SvelteSwiftUICharts", "SvelteSwiftUI"],
            swiftSettings: [.defaultIsolation(MainActor.self)]
        ),
    ]
)
