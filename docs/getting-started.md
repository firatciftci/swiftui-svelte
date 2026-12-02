# Getting started

Start a new app from the template, unless you already have a project. To add a native app to a Svelte or SvelteKit project, use the `sv` add-on. To add Svelte Native to another kind of project, follow the manual setup at the end.

## Create an app

```sh
npx @sveltenative/cli@latest create my-app
cd my-app
npm install
npm run ios
```

`create` asks for the app's name, its bundle ID, the root layout (a navigation stack, tabs, or a split view), and whether to add Vitest with an example test. To skip the questions, pass the answers as flags, as in `npx @sveltenative/cli@latest create my-app --name "My App" --bundle-id com.example.myapp --layout tabs --tests`. Outside a terminal, such as in CI, it asks nothing and uses the defaults. The defaults come from the folder name: for a folder named `sözlük`, the home screen shows Sözlük, the Xcode target is `Sozluk`, and the bundle ID is `com.example.sozluk`.

`npm run ios` bundles the JavaScript, builds the Xcode project with its build files under `.sveltenative/ios`, boots a simulator, and installs and launches the app there. It picks the simulator you pass with `--simulator`, by name or UDID, or the one in `SVELTENATIVE_SIM`. Without either, it uses an iPhone simulator that's already running, or else the first iPhone on the newest iOS runtime. To open a screen at launch, pass its route: `npm run ios -- --route /todos/2`. To work in Xcode instead, open `ios/MyApp.xcodeproj`.

The new app uses the package manager that ran `create`. So running `pnpm dlx @sveltenative/cli create my-app`, `yarn dlx @sveltenative/cli create my-app`, and `bunx @sveltenative/cli create my-app` gives an app whose next steps, README, and CI workflow use pnpm, Yarn, or Bun.

The template has a Svelte app with TypeScript, ESLint, and the presets below, an Xcode project that depends on the Swift package, a README, and a GitHub Actions workflow. `npm run verify` type-checks and lints the app and runs its tests, and the workflow runs it along with an Xcode build of the app. A build phase in the Xcode project bundles the JavaScript for Release builds, and for any build that doesn't have a bundle yet. The phase finds Node.js on your login shell's `PATH`, or under Volta, vite-plus, fnm, mise, asdf, nvm, or Homebrew, and builds with the package manager whose lockfile it finds. Run `npm run dev` while you work, and the app in the simulator reloads each time you save. Run `npm run serve` before you build for a device, and the Debug app on the device loads from the dev server. [Testing](testing.md) covers the tests.

## Add an app beside a Svelte or SvelteKit app

In a project made with `sv create`, the `@sveltenative/sv` add-on puts a native app in a `native` folder next to the web app:

```sh
npx sv add @sveltenative/sv
npm install
npm run ios
```

The add-on writes the native app's components, its Vite and Svelte configs, and its Xcode project to `native`, and adds four scripts to `package.json`: `native` starts its dev server, `native:build` bundles it, `native:check` type-checks it, and `ios` builds and launches it in a simulator. The web app's scripts don't change. To name the app on the home screen, run `npx sv add @sveltenative/sv="name:My App"`. Without a name, it's named after the project folder.

The two apps share `src/lib`. Import from `#lib/...` in a SvelteKit 3 project, or from `$lib/...` in other projects. The native app's Vite config resolves that import to the same folder. The native app can't render HTML elements, so share the logic, such as state classes, API calls, and validation, and write each app's screens with its own elements. The apps also share one install of Svelte, so the add-on sets `svelte` to the versions that Svelte Native supports.

To add Svelte Native to an app you already have, follow the steps below.

## 1. Set up the Svelte app

Install the package alongside Svelte and Vite:

```sh
npm install -D @sveltenative/swiftui @sveltenative/cli "svelte@~5.59.0" vite @sveltejs/vite-plugin-svelte
```

The range is the set of Svelte releases that this version of Svelte Native supports. [Svelte versions](svelte-versions.md) explains why it's pinned.

Point the Svelte compiler at the renderer in `svelte.config.js`, and add the preprocess that makes `bind:` work on elements:

```js
import { svelteNativePreprocess } from "@sveltenative/swiftui/preprocess";

export default {
  preprocess: [svelteNativePreprocess()],
  compilerOptions: {
    experimental: { customRenderer: "@sveltenative/swiftui/renderer" },
  },
};
```

To compile TypeScript that Svelte can't strip on its own, such as an `enum`, or to run PostCSS on `<style>` blocks, put `vitePreprocess()` or `svelte-preprocess` before `svelteNativePreprocess()`:

<!-- fragment -->

```js
preprocess: [vitePreprocess({ script: true }), svelteNativePreprocess()],
```

Add the Vite plugin, which bundles the app into the single file that the iOS app loads:

```ts
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { svelteNative } from "@sveltenative/swiftui/vite";

export default defineConfig({
  plugins: [
    svelte(),
    svelteNative({
      entry: "src/main.ts",
      outFile: "ios/MyApp/Resources/app.js",
    }),
  ],
});
```

Register your root component in `src/main.ts`:

```ts
import { mountApp } from "@sveltenative/swiftui";
import App from "./App.svelte";

mountApp(App);
```

Finally, add `"@sveltenative/swiftui/elements"` to `compilerOptions.types` in `tsconfig.json`, so `svelte-check` can find the elements and their attributes. Run `vite build` to write `app.js` minified, with its source map `app.js.map` and the prerendered first screen `app.snapshot` beside it, and then add all three to your app target. `vite build --watch` and `--mode development` skip the minification and the snapshot, so the code stays readable in Safari's Web Inspector. If you want to choose for yourself, set `build.minify` in your Vite config; [The first frame](performance.md#the-first-frame) explains the snapshot.

The package also has presets for TypeScript and ESLint. To start from compiler options that match the iOS runtime, extend the TypeScript preset in `tsconfig.json`. It already includes the element types and Vite's `import.meta.env` types. `rootDirs` and the `.sveltenative/types` entry let routes import their generated `./$types`, and they supply types for the `$app/*` modules:

```json
{
  "extends": "@sveltenative/swiftui/tsconfig",
  "compilerOptions": { "rootDirs": [".", "./.sveltenative/types"] },
  "svelteOptions": { "namespace": "svelteNative" },
  "include": ["src", ".sveltenative/types"]
}
```

`svelteOptions` has to be in your own `tsconfig.json`, because `svelte-check` doesn't read it from a config you extend. It makes `svelte-check` use Svelte Native's element types, so an HTML or SVG element or attribute that the app doesn't draw, such as `<div>` or `<img srcset>`, is a type error.

Run `sveltenative sync` before `svelte-check`, as the template's `check` script does, so the generated types exist before the first build.

The ESLint preset reports browser APIs that the iOS app doesn't have, such as `document`, `window.innerWidth`, `element.innerHTML`, and `navigator.geolocation`, and says what to use instead. Add it to a flat config:

```js
import { svelteNative } from "@sveltenative/swiftui/eslint";

export default [...svelteNative];
```

Projects from the template and from the `sv` add-on include a `.vscode/settings.json` that points VS Code at Svelte Native's element data, so the Svelte extension completes native element names, their attributes, and the values an attribute takes. To set it up yourself, add the setting to `.vscode/settings.json`:

```json
{
  "html.customData": [
    "./node_modules/@sveltenative/swiftui/dist/html-data.json"
  ]
}
```

## 2. Show it in the iOS app

In Xcode, choose **File › Add Package Dependencies**, enter `https://github.com/sveltenative/sveltenative`, and add the `SvelteNative` library to your app target. Add `app.js` to the app's resources, then show it with `SvelteView`:

```swift
import SvelteNative
import SwiftUI

@main
struct MyApp: App {
    var body: some Scene {
        WindowGroup {
            SvelteView(source: .bundle(Bundle.main.bundleURL.appending(path: "app.js")))
        }
    }
}
```

> [!TIP]
> For live reload in a Debug build, pass `.devServer(url)` instead of `.bundle(url)`, and in the simulator point it at the `app.js` in your source tree instead of the bundled copy. Then run `vite`. While the dev server runs, the `svelteNative()` plugin writes a small development bundle to `outFile` that loads your app from the dev server. The components you edit change in place and keep their state, as [Debugging](debugging.md#reloading-as-you-work) describes. [`SvelteHostApp.swift`](../example/ios/SvelteHost/SvelteHostApp.swift) in the example shows how.

To run the app on a device, start `vite --host` before you build, so the iPhone can reach the dev server. While it runs, the plugin serves the bundle under the file name of `outFile`, with its source map, and writes the server's network address to `dev-server.json` next to `outFile`. It deletes that file when the server stops, and `vite build` deletes it too, because the bundle that `vite build` writes no longer needs the server. If the `source` of `SvelteView` is a `.devServer` file, it reads `dev-server.json` from the same folder and loads the app from the dev server. While the dev server runs, the file next to `dev-server.json` is a small loader that needs the server too, so the app doesn't run it. When the server doesn't answer, the app shows the error with a reminder to start `npm run serve` and to put the device on the same network as your Mac, and it loads the app as soon as the server answers. If you stop the server, the app on the device still holds the address and the loader from its last build, so run `npm run build` and build again in Xcode to run the app without the server. Keep `outFile` in a folder that the Debug build copies into the app, as the template does, and the app on the device finds the server with no code changes. The simulator reads the same file, so it loads from the dev server too while `vite --host` runs. To pick the address yourself, point `SvelteView` at the Network address that Vite prints:

```swift
SvelteView(source: .devServer(URL(string: "http://192.168.1.20:5173/app.js")!))
```

The iPhone needs to be on the same network as your Mac. For a Debug build to connect, add two keys to its Info.plist: `NSAppTransportSecurity` with `NSAllowsLocalNetworking` set to `true`, which allows plain HTTP to your Mac, and `NSLocalNetworkUsageDescription`, the reason iOS shows when it asks the user for access to the local network. The plugin still writes `outFile`, so the simulator can keep loading the file directly.
