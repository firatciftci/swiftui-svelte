# create-swiftui-svelte

Creates an iOS app with [swiftui-svelte](https://github.com/firatciftci/swiftui-svelte): a Svelte 5 app whose components render as native SwiftUI views, and an Xcode project that runs it.

```sh
npm create swiftui-svelte@latest my-app
```

It asks for the app's name, its bundle ID, the root layout (a navigation stack, tabs, or a split view), and whether to add Vitest with an example test. To skip the questions, pass the answers as flags after `--`:

```sh
npm create swiftui-svelte@latest my-app -- --name "My App" --bundle-id com.example.myapp --layout tabs --tests
```

Then run `npm install` and `npm run ios` in the new folder. [Getting started](https://github.com/firatciftci/swiftui-svelte/blob/main/docs/getting-started.md) covers the rest.
