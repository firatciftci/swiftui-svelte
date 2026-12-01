# **DISPLAY_NAME**

An iOS app built with [Svelte Native](https://github.com/sveltenative/sveltenative): the Svelte components in `src` render as native SwiftUI views, and `ios/__APP_NAME__.xcodeproj` is the Xcode project that runs them.

## Getting started

```sh
__INSTALL__
__RUN__ ios
```

`__RUN__ ios` builds the app, installs it on a simulator, and opens it. Keep `__RUN__ dev` running while you work, and the simulator reloads when you save a file in `src`.

## Scripts

| Script   | What it does                                                                                         |
| -------- | ---------------------------------------------------------------------------------------------------- |
| `dev`    | Rebuilds the JavaScript when you save, so the simulator reloads.                                     |
| `serve`  | Serves the JavaScript to an app on a device on the same network.                                     |
| `build`  | Builds the JavaScript into `ios/__APP_NAME__/JavaScript/app.js`. Xcode runs this for Release builds. |
| `check`  | Type-checks the app.                                                                                 |
| `lint`   | Lints the app.                                                                                       |
| `verify` | Type-checks and lints the app, and runs its tests if it has any. CI runs this.                       |
| `ios`    | Builds, installs, and opens the app on a simulator.                                                  |

## Opening the app from a link

The app registers the `__URL_SCHEME__` URL scheme, so a link such as `__URL_SCHEME__://items/2` opens it. Once the app renders `<Router />` from `@sveltenative/swiftui/kit`, the path after the scheme picks the screen, as [Routing](https://github.com/sveltenative/sveltenative/blob/main/docs/routing.md) describes. To try a link on a booted simulator:

```sh
xcrun simctl openurl booted __URL_SCHEME__://items/2
```

## Releasing

Archive the app in Xcode. The Release build bundles and minifies the JavaScript into the app. [Shipping to the App Store](https://github.com/sveltenative/sveltenative/blob/main/docs/app-store.md) covers the rest, including replacing the placeholder icon in `ios/__APP_NAME__/Assets.xcassets`.
