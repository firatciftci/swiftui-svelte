# Releasing to the App Store

An app built with Svelte Native is a regular SwiftUI app that carries one JavaScript file, so it goes through TestFlight and App Review like any other app. Check these items before you archive.

## Build the bundle for release

`vite build` writes a minified `app.js`, its source map `app.js.map`, and a snapshot of the first screen `app.snapshot` next to them. The map holds file names and positions but no copy of your source code, and `app.js` doesn't link to it. The template's **Bundle the JavaScript** build phase runs the app's `build` script, with the package manager that matches the lockfile. It runs on every Release build, so an archive always has a fresh bundle. If you set up the Xcode project yourself, add a Run Script phase before **Copy Bundle Resources** that runs `vite build`, or run it yourself before you archive. Don't ship the bundle that the dev server writes, which loads your code from your Mac, or one from `vite build --watch` or `--mode development`, which isn't minified and includes the checks for misspelled attributes.

## Replace the icon

The template ships a placeholder icon, `AppIcon.png` in `Assets.xcassets/AppIcon.appiconset`. Replace it with your own 1024 by 1024 pixel PNG, with no transparency, before you submit. Xcode makes every other size from that one image.

## Load the bundle from the app

Release builds load `app.js` from the app bundle. `.devServer` sources exist only in Debug builds, so a Release build that uses one doesn't compile, and a `.bundle` source must be a file. If you give it a web address, it shows an error instead of downloading. The template's `MainApp.swift` uses `.devServer` with the `SVELTE_SOURCE` environment variable or the bundle in your source tree in Debug builds, and `.bundle` with the bundled `app.js` in Release builds.

Ship the JavaScript inside the app, and change it with app updates. App Review Guideline 2.5.2 says that apps "should be self-contained in their bundles, and may not read or write data outside the designated container area, nor may they download, install, or execute code which introduces or changes features or functionality of the app".

Svelte Native has no over-the-air updates, and a Release build won't download a bundle. A downloaded bundle that changes what the app does would break Guideline 2.5.2, so ship every change to your JavaScript as an app update.

## Keep the versions in step

The bundle carries the version of the bridge protocol it was built for, and `SvelteView` shows a version mismatch screen instead of your app when the Swift package doesn't match. Release the npm package and the Swift package at the same version: pin `@sveltenative/swiftui` to an exact version in `package.json`, and choose **Exact Version** for the SvelteNative package in Xcode, or update both at once.

## Privacy

The SvelteNative package includes a privacy manifest. It declares that the package reads and writes `UserDefaults`, which backs `localStorage` and `restorable`, and that it reads file modification dates, which it uses to notice a new bundle for live reload and to set the `lastModified` of the files it hands to JavaScript. It doesn't read the device's boot time. `performance.now()` and the times passed to `requestAnimationFrame` count from when the runtime started. Xcode adds the manifest to your app's privacy report when you archive. Your app still needs a manifest of its own for what your Swift code and your other dependencies do. Data that your JavaScript sends to a server, such as analytics, counts toward the privacy details you give in App Store Connect too.

The template's Info.plist sets `NSAllowsLocalNetworking` and `NSLocalNetworkUsageDescription`, so a Debug build can load the bundle from the dev server. A Release build doesn't connect to the local network, so iOS never asks the user for access. If you'd rather not ship the keys, move them into an Info.plist that only the Debug configuration uses. Add a usage description, such as `NSCameraUsageDescription`, for each permission that your native modules ask for.

## What changes in a Release build

- Safari's Web Inspector doesn't list the JavaScript context.
- Errors don't show the overlay. They print to the console with positions in `app.js`, and the app keeps the last screen that rendered. Use `<svelte:boundary>` to show your own fallback, and use `onError` on `SvelteView` to send errors to your crash reporter.
- The checks for misspelled elements and attributes are left out of the bundle.

The template's **Leave the source map and the dev server address out of Release builds** phase removes `app.js.map` and `dev-server.json` from the app, so Release builds don't carry them, and Debug builds keep the map for the error overlay. If you set up the Xcode project yourself, add the same phase or leave both files out of the Release target. Keep the `app.js.map` from each build you release, so you can look up where its errors point in your source later.

## Smoke-test a Release build on a simulator

Before you test on a device, run the Release build on a simulator with `npx sveltenative ios --release`. Check three things: the first screen shows, which means the bundle loaded; the app has no `app.js.map`, which the template's build phase removes; and errors print to the console instead of showing the overlay. Simulators run JavaScriptCore with its JIT compiler, so this doesn't replace the device test below.

## Test on a device before you submit

Devices run JavaScriptCore without its JIT compiler, so a Release build on an iPhone is the closest you'll get to what users see. Scroll your longest lists, open your heaviest screens, and check the launch time. [Performance](performance.md) shows how to measure. Then upload a build to TestFlight and try it there, since TestFlight builds run exactly as the App Store version will.
