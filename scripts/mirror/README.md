# SvelteNative

The Swift package of [Svelte Native](https://github.com/sveltenative/swiftui), which builds iOS apps with Svelte 5 rendered as native SwiftUI views. CI copies `Package.swift`, `Sources`, and each release tag here from [sveltenative/swiftui](https://github.com/sveltenative/swiftui), so Swift Package Manager knows the package as `sveltenative`.

Apps made with `npx @sveltenative/cli create` already depend on it. To add it to another app, choose **File › Add Package Dependencies** in Xcode and enter `https://github.com/sveltenative/SvelteNative`, or add it to `Package.swift`:

```swift
.package(url: "https://github.com/sveltenative/SvelteNative", from: "1.0.0"),
```

```swift
.product(name: "SvelteNative", package: "sveltenative"),
```

Use the same version as the `@sveltenative/swiftui` npm package. [Getting started](https://github.com/sveltenative/swiftui/blob/main/docs/getting-started.md) covers the rest.

Don't open issues or pull requests here, since every push replaces this repo's contents. Send them to [sveltenative/swiftui](https://github.com/sveltenative/swiftui).
