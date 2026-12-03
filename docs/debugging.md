# Debugging

## Reloading as you work

While you work, run Vite's dev server with `vite` (the template's `npm run dev`) and point a Debug build at the bundle it writes, so you don't rebuild in Xcode after each change. In the simulator, pass `SvelteView` a `.devServer` source with the `app.js` in your source tree. On a device, start `vite --host` before you build, and a Debug build loads from the dev server. [Getting started](getting-started.md#2-show-it-in-the-ios-app) shows both setups.

When you save a component, the dev server swaps it in place. The component renders again with the new code, and the components around it keep their state, so a `$state` counter on the parent screen keeps its value and the navigation stack stays where it was. The component you edited starts its own state over, because Svelte mounts it again. A change that can't be swapped reloads the whole bundle instead, and state that isn't saved starts from its initial value. That happens for an edit to the entry file, to a TypeScript module that no component accepts, or to the Tailwind CSS file. Keep state that should survive a reload in `restorable`, which [Device environment](environment.md) describes.

Route files reload the same way. Saving a `+page.svelte` or a `+layout.svelte` swaps that screen in place, and adding or removing a file in `routes` reloads the whole app, so the router sees the new routes.

When a save doesn't compile, such as a component with a syntax error, Debug builds show the error over the app, with the file, line, and column, as soon as the dev server reports it. The app keeps running the last code that compiled, and the error goes away by itself after the next save that compiles. If the app hits an error while it starts, so there's no earlier code to keep running, the next save reloads the whole app.

While the app runs from the dev server, it imports packages by name through Vite, which converts CommonJS packages for it. Importing a module by URL, such as from a CDN, doesn't work. `vite build --watch` still works without the dev server, and it's also what the dev server falls back to when `server.hmr` is `false` in your Vite config. It rebuilds the whole bundle on each save, and the app reloads it from the start.

## What the dev server serves

Besides Vite's own paths, the plugin answers these requests on the dev server:

- `/app.js` and `/app.js.map`, named after `outFile`: the bundle and its source map. Each response has an `ETag` made from the file's size and modification time, and `Cache-Control: no-cache`, so the app asks again each time it checks and gets `304 Not Modified` while the file hasn't changed. That's how a Debug build notices a new bundle.
- `/@sveltenative/events`, `/@sveltenative/invoke`, `/@sveltenative/send`, and `/@sveltenative/reload`, which live reload uses while hot module replacement is on. `events` streams the updates to the app, and the app's module loader sends the others as `POST` requests.

Every other path goes to Vite as usual. `vite --host` makes all of them reachable from your network, the same as Vite's own paths, so run it only on a network you trust.

## Xcode Previews

To show a Svelte component in an Xcode Preview, pass `SvelteView` a `.devServer()` source. It loads the bundle from the dev server at `http://localhost:5173/app.js`, so run `npm run dev` while the preview canvas is open. `.devServer` exists only in Debug builds, so put each preview behind `#if DEBUG`:

```swift
#if DEBUG
    #Preview {
        SvelteView(source: .devServer())
    }

    #Preview("Profile") {
        SvelteView(source: .devServer(port: 5174), component: "Profile", props: ["name": "Ada"])
    }
#endif
```

Pass the same `component`, `props`, `actions`, `modules`, and `components` that the app passes to `SvelteView`. The preview reloads when you save a component, the same way the app does. Previews run in a simulator on your Mac, so `localhost` reaches the dev server there without the Info.plist keys a device needs.

To preview without the dev server, pass `.bundle(url)` with the file URL of a built `app.js`, such as `.bundle(URL(filePath: #filePath).deletingLastPathComponent().appending(path: "JavaScript/app.js"))`. Run `npm run build` first, since the preview shows whatever bundle that file holds.

When nothing answers at the dev server's address, the preview shows the load error with a reminder to run `npm run dev` and then tap Reload.

Xcode can't preview files in an app whose project folder sits inside a local Swift package that the app depends on, such as an app in the package's `Example` folder. It reports that the active scheme doesn't build the file. Move the app outside the package's folder, or depend on the package from its repository URL.

## Logging

`console.log`, `console.info`, `console.warn`, `console.error`, and `console.debug` write to Apple's unified log under the subsystem `dev.sveltenative` and the category `javascript`, each at the matching level. Objects are logged as JSON. Xcode's console shows these messages while the app runs, and you can filter it by subsystem or category. To read them from a device that isn't attached to Xcode, open the Console app on your Mac and search for `subsystem:Svelte Native`.

The library's own warnings, such as a native module that replaces another module with the same name, use the category `diagnostics`. Each warning is logged once each time the bundle loads. Bridge errors and JavaScript exceptions are logged as errors.

## Safari Web Inspector

To debug the JavaScript, open Safari's **Develop** menu and pick the "Svelte" context under your simulator or device. This works in Debug builds.

If Safari doesn't show a **Develop** menu, turn on **Show features for web developers** in Safari's **Advanced** settings. For a device, also turn on **Web Inspector** under **Settings › Apps › Safari › Advanced** on the device, and connect it to your Mac with a cable the first time. The inspector has the console, the sources with breakpoints, and the timelines for the JavaScript context. A bundle from `vite build --watch` or `--mode development` isn't minified, so the code you step through reads like the code you wrote.

Release builds don't mark the context as inspectable, so Safari doesn't list them.

## Svelte DevTools

[Svelte DevTools](https://github.com/sveltejs/vite-devtools-svelte) show the components, reactivity, renders, state changes, and frame rate of an app that runs from the dev server. Install `@sveltejs/vite-devtools-svelte` and add its plugin before the others:

```ts
import { svelteDevtools } from "@sveltejs/vite-devtools-svelte";
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { svelteNative } from "@sveltenative/swiftui/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    svelteDevtools(),
    svelte(),
    svelteNative({
      entry: "src/main.ts",
      outFile: "ios/MyApp/Resources/app.js",
    }),
  ],
});
```

Run `vite`, open the `/.svelte-devtools/` address it prints in a browser on your Mac, and enter the one-time code from the terminal. The panels show the app that's running in the simulator. Components shows the live tree, Reactivity shows each component's `$state`, `$derived`, and `$effect` nodes, Render shows how long each component takes to set up and to update, and Frame rate samples the app's frames. The plugin also serves an MCP endpoint with the same data, so a coding agent can measure the app before and after a change:

```sh
claude mcp add svelte-devtools -- npx @sveltejs/vite-devtools-svelte mcp
```

The Svelte Inspector, which picks an element on a web page, doesn't work in a native app. The routes, `load`, and build panels are for SvelteKit apps, so the devtools hide them. The plugin only runs in the dev server, and `vite build` leaves it out.

## Errors

When the JavaScript throws after your app has rendered, Debug builds show the error over your app, with the message, the file and line in your Svelte or TypeScript source, and the stack trace. **Reload** restarts the bundle, and **Dismiss** hides the error and leaves the app as it was. The `svelteNative()` Vite plugin writes `app.js.map` next to `app.js`, and `SvelteView` uses it to turn bundle positions into source positions, so add both files to your app target. Release builds don't show the overlay: they print the error to the console and keep the last screen that rendered. To forward errors to a crash reporter, pass `onError` to `SvelteView`, as [Embedding in a Swift app](embedding.md#reporting-errors) shows.

While the app runs from the dev server, the overlay shows source positions too: each module that the dev server sends carries its own source map, and `SvelteView` uses it to map positions in that module. When you log an error with `console.error(error)`, the stack trace in the console points at your source the same way.

To keep an error in one part of the screen from taking down the rest, wrap that part in `<svelte:boundary>` with a `failed` snippet. Errors that a boundary catches don't show the overlay. [Elements](elements.md) explains how boundaries work. Errors print their stack trace to the console too.

If the view never renders, `SvelteView` says why in every build, Release included. When the bundle doesn't load, or throws before it mounts the component, the view shows the error message and a **Reload** button. When the bundle loads but sends nothing for two seconds, the view says that the app didn't start, and it names the Svelte Native release and the bridge protocol of the bundle and of the app's SvelteNative package.
If the bundle was built with a different version of Svelte Native than the app's SvelteNative package, `SvelteView` shows a version mismatch screen that names both versions instead of rendering. Update the npm package and the Swift package to the same version, then rebuild the bundle. The bundle also checks the app's protocol version before it mounts anything, and it logs a warning that names both versions.

## Development warnings

Debug builds also collect the library's warnings in a tray. When the current bundle has reported a warning, a yellow handle appears on the leading edge of the screen with the number of warnings. Tap it to read them. **Hide** folds the list back into the handle, and **Dismiss** clears the warnings until a new one comes in. Each warning is listed once per load of the bundle, and a reload starts the list over. The same warnings go to the console, as [Logging](#logging) describes. Release builds don't show the tray.

In a development build, a warning about an element also says where that element is in your source, such as `src/App.svelte:12:5`. To make that possible, the `svelteNative()` plugin gives every element a `data-loc` attribute in development builds. Production builds leave it out.

The Swift host adds its own warnings in every build, for problems that only the device can see: a color it can't read, an SF Symbol name that doesn't exist on the OS version the app runs on, and a font that the app doesn't include.

## Bridge statistics

`stats` from `@sveltenative/swiftui` counts the renderer's work. `live` is the number of element nodes that haven't been released yet, `commits` and `ops` count the batches and operations sent to the host, `bytes` is their total size, and `serializeMs` and `nativeMs` are the time spent encoding batches and the time spent inside the host's commit call. Read it to look for leaks and to compare performance between builds. `protocol` is the bridge protocol version the bundle was built with.

## Misspelled elements, attributes, and values

While the dev server or `vite build --watch` runs, or in a build with `--mode development`, the bundle also checks element and attribute names and reports a warning in the tray and in Xcode's console for any it doesn't recognize, such as `<p> doesn't have an attribute named "paddng". Did you mean "padding"?`. Each name is reported once. An element name that isn't built in renders as a red "Unknown element" label, unless you registered a native component with that name. Release builds leave the checks out.

The same builds also check the values of attributes that take one of a fixed set of words, such as `font`, `weight`, and `blendmode`, and they warn about a word that isn't in the set, such as `<p> font="headlin" isn't a value font accepts, so it has no effect. Did you mean "headline"?`.

`svelte-check` catches most of these before you build, because every element and attribute is typed. Run it with the TypeScript preset from [Getting started](getting-started.md).

## Common problems

Start with `sveltenative doctor`, run from the app's folder:

```sh
npx sveltenative doctor
```

It checks Node, Xcode, and that there's a simulator to run on. Then it checks the bundle: that it exists, that the installed npm package built it, and that the Xcode target includes it as a resource. It compares the Swift package's version and bridge protocol with the npm package's. When the app uses `<Router>`, it checks that Info.plist registers a URL scheme, and when the app uses `draggable`, it checks that Info.plist declares the type of dragged values. It also warns when the app's Svelte, TypeScript, or Swift code compares the device idiom with phone or pad to pick a layout, because that layout can be wrong on an iPhone Duo or in Split View. Each problem prints a line that starts with `Fix:`, and the command exits with an error when a check fails, so that a script or CI job can run it too.

### The screen is blank

Check Xcode's console for an error from the bundle, and check that `app.js` is in the app target. If the bundle fails to load, throws before it mounts, or never mounts, the app shows a message in place of the view in every build.

### The app shows a version mismatch screen

The bundle was built with a different release of Svelte Native than the app's SvelteNative package. Update one to match the other. `sveltenative doctor` prints both versions, and [Releasing to the App Store](app-store.md#keep-the-versions-in-step) explains how to keep them in step.

### "`bind:` is not compatible with `customRenderer`"

Svelte compiled a component without the Svelte Native preprocess. Add `preprocess: [svelteNativePreprocess()]` to `svelte.config.js`, as in [Getting started](getting-started.md).

### A control snaps back

Elements are controlled, so a text `input` shows `value`, and a checkbox `input` shows `checked`; you can use `bind:value` or `bind:checked`, or update your state in `oninput` or `onchange`.

### `document` or `window.location` is undefined

There's no page, so the DOM APIs aren't there. [Web APIs](web-apis.md) lists what is there, and the ESLint preset reports the globals that are missing.

### Tailwind class "…" isn't supported by Svelte Native

The class has no native equivalent, and the warning ends with the reason, such as absolute positioning, CSS grid, a pseudo-element, a selector that styles other elements, a state that apps don't have, or a value like an unsupported unit. The class does nothing in the app. [Tailwind CSS](tailwind.md#variant-support) lists the variants that work, and [Unsupported utilities](tailwind.md#unsupported-utilities) shows how to stop the warning for a class you share with a web build.

### "…" isn't a Tailwind utility

A word in a class string isn't a class that Tailwind generates. Check its spelling, and check that the plugin or `@utility` that defines it is in your stylesheet. If the word is there on purpose, such as a class for a web build, add it to `ignore`.

### `hover:` or `active:` does nothing

`hover:` works on any element, but only while a pointer is over it, as on iPad, Mac, and Apple Vision Pro. `active:` works on a `button`, on an element with an `onclick`, `onlongpress`, or `onpointerdown` handler, and on anything inside one. [Hover and press states](tailwind.md#hover-and-press-states) has more.

### A list is slow to scroll

Give each `{#each}` a key, and put long lists in an `sn-list` or a lazy stack; there is more in [Performance](performance.md).

### The simulator is fast but the device is slow

Devices run JavaScriptCore without its JIT compiler. To see device-like speed in the simulator, launch the app with the JIT turned off, as [Performance](performance.md) shows.

### `checked` arrives as a string

Svelte 5.59 sends `checked` the way it sends an HTML boolean attribute, as `""` or not at all. Since the host reads both, a checkbox `input` works either way. The fix, [sveltejs/svelte#19437](https://github.com/sveltejs/svelte/pull/19437), is merged but not yet in a Svelte release.

### Large lists take a few frames

Svelte's work happens off the main thread, but SwiftUI still needs several frames to lay out 1,000 new rows. Show the first rows and load the rest as the user scrolls, as [Loading data](loading-data.md#paging-search-and-refresh) does.

### Slow keyed reverses

In Svelte 5.59, reversing a keyed `{#each}` takes time proportional to the square of its length. [Performance](performance.md#measurements) has the numbers, with and without Svelte's fix.

### Removal transitions in lists

Inside an `sn-list` row, the row resizes by itself when an element leaves, which means a removal transition there can look abrupt.
