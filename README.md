<div align="center">

<a href="https://sveltenative.dev"><img src=".github/assets/logo.svg" width="96" height="118" alt="Svelte Native logo"></a>

<h1>Svelte Native</h1>

<p><strong>Native development for the rest of us</strong></p>

<p>Build iOS apps with Svelte 5, rendered as native SwiftUI views.</p>

<p>
<a href="https://www.npmjs.com/package/@sveltenative/swiftui"><img src="https://img.shields.io/npm/v/@sveltenative/swiftui?style=flat&colorA=18181b&colorB=ff3e00" alt="npm version"></a>
<a href="https://github.com/sveltenative/sveltenative/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/sveltenative/sveltenative/ci.yml?branch=main&style=flat&colorA=18181b&label=CI" alt="CI status"></a>
<a href="#requirements"><img src="https://img.shields.io/badge/iOS-18%2B-0a84ff?style=flat&colorA=18181b" alt="iOS 18 or later"></a>
<a href="./LICENSE"><img src="https://img.shields.io/github/license/sveltenative/sveltenative?style=flat&colorA=18181b&colorB=ff3e00" alt="MIT license"></a>
</p>

<p>
<a href="https://sveltenative.dev">Website</a>
·
<a href="#quick-start">Quick start</a>
·
<a href="#documentation">Documentation</a>
·
<a href="docs/reference.md">Elements</a>
·
<a href="#how-it-works">How it works</a>
·
<a href="docs/performance.md">Performance</a>
·
<a href="#known-gaps">Known gaps</a>
</p>

</div>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/screens-dark.webp">
    <img src=".github/assets/screens-light.webp" width="800" alt="Three iPhones running the example app: a to-do list with the finished to-dos highlighted, the Catalog tab listing elements by section, and the Playground tab with a sheet open over a counter and the Svelte repository's star count">
  </picture>
</p>

```svelte
<script lang="ts">
  const todos = $state([{ title: "Render Svelte with SwiftUI", done: true }]);
  let draft = $state("");

  function add() {
    todos.push({ title: draft, done: false });
    draft = "";
  }
</script>

<navstack>
  <screen title="To-dos">
    <list>
      <hstack>
        <textfield placeholder="New to-do" bind:value={draft} onsubmit={add}
        ></textfield>
        <btn variant="prominent" onclick={add}>Add</btn>
      </hstack>
      {#each todos as todo, index (index)}
        <toggle bind:checked={todo.done}>{todo.title}</toggle>
      {/each}
    </list>
  </screen>
</navstack>
```

That component is a real `NavigationStack` with a `List`, a `TextField`, a `Button`, and a `Toggle` for each to-do. There is no web view: Svelte runs in JavaScriptCore, and every element on the screen is a SwiftUI view, with the scrolling, gestures, Dynamic Type, dark mode, and accessibility that come with it.

> [!NOTE]
> Svelte Native is an early release, built on Svelte's experimental [custom renderer API](https://svelte.dev/docs/svelte/custom-renderers). The elements cover what the example app needs, and the API may change between 0.x releases.

## Features

- **Native controls.** Lists, forms, pickers, sliders, date pickers, navigation stacks, tab views, search fields, sheets, alerts, toolbars, and swipe actions are the SwiftUI views themselves.
- **Plain Svelte 5.** Runes, components, `{#if}`, `{#each}`, and shared `.svelte.ts` state all work as they do on the web.
- **Typed elements.** Every element and attribute is typed, so `svelte-check` catches a misspelled attribute or a wrong value before you build.
- **Small updates.** Svelte sends only what changed, and SwiftUI re-renders only the views that changed.
- **Web APIs.** `fetch`, `WebSocket`, `URL`, `crypto`, `localStorage`, `indexedDB`, `matchMedia`, and the other browser APIs that npm packages expect are built in. They are backed by `URLSession`, CryptoKit, `UserDefaults`, and SQLite, so most web code runs unchanged.
- **Native modules and components.** Call your own Swift functions from Svelte as async functions, and register SwiftUI views, such as a MapKit map, as new elements. Haptics, the clipboard, the share sheet, links, the Keychain, and app files are built in.
- **Hot reload.** Save a component and the simulator shows the change in place, with the app's state intact, without a rebuild in Xcode.

## Requirements

| Side           | Needs                                              |
| -------------- | -------------------------------------------------- |
| The Svelte app | Svelte 5.59 (`~5.59.0`) and Vite 8.4 or later      |
| The iOS app    | iOS 18 or later, and Xcode 26 or later to build it |

Svelte's custom renderer API is experimental and can change in a minor release, so the package only accepts the Svelte 5.59 releases it's been tested with. CI runs the tests on Svelte 5.59.0, the first release with the custom renderer API, and on the newest 5.59 release. A new release of Svelte Native will widen the range once a newer Svelte is tested. [Svelte versions](docs/svelte-versions.md) explains how new Svelte releases are tested and what happens if the API changes.

## Quick start

The quickest start is a new app from the template:

```sh
npx @sveltenative/cli@latest create my-app
cd my-app
npm install
npm run ios
```

`create` asks for the app's name, its bundle ID, the root layout (a navigation stack, tabs, or a split view), and whether to add Vitest with an example test. To skip the questions, pass the answers as flags, as in `npx @sveltenative/cli@latest create my-app --name "My App" --bundle-id com.example.myapp --layout tabs --tests`. Outside a terminal, such as in CI, it asks nothing and uses the defaults. The defaults come from the folder name: for a folder named `sözlük`, the home screen shows Sözlük, the Xcode target is `Sozluk`, and the bundle ID is `com.example.sozluk`.

`npm run ios` bundles the JavaScript, builds the Xcode project with its build files under `.sveltenative/ios`, boots a simulator, and installs and launches the app there. It picks the simulator you pass with `--simulator`, by name or UDID, or the one in `SVELTENATIVE_SIM`. Without either, it uses an iPhone simulator that's already running, or else the first iPhone on the newest iOS runtime. To open a screen at launch, pass its route: `npm run ios -- --route /todos/2`. To work in Xcode instead, open `ios/MyApp.xcodeproj`.

The template has a Svelte app with TypeScript, ESLint, and the presets below, and an Xcode project that depends on the Swift package. A build phase in the Xcode project bundles the JavaScript for Release builds, and for any build that doesn't have a bundle yet. Run `npm run dev` while you work, and the app in the simulator reloads each time you save. Use `npm run serve` for an app on a device. It starts Vite's dev server.

In a project made with `sv create`, `npx sv add @sveltenative/sv` adds an app in a `native` folder beside the web app, as [Getting started](docs/getting-started.md#add-an-app-beside-a-svelte-or-sveltekit-app) describes.

To add Svelte Native to an app you already have, follow [Getting started](docs/getting-started.md).

## Documentation

- [Getting started](docs/getting-started.md): create an app from the template, or add Svelte Native to an app you already have.
- [Coming from SwiftUI](docs/coming-from-swiftui.md): a screen written both ways, SwiftUI views, modifiers, and property wrappers with their Svelte Native equivalents, and what works differently, such as modifier order.
- [Coming from SvelteKit](docs/coming-from-sveltekit.md): what carries over from SvelteKit, the native elements that replace HTML, styling without CSS, and apps without a server.
- [Coming from React Native and Expo](docs/coming-from-react-native.md): components, hooks, Expo Router, and Expo modules with their Svelte Native equivalents, and layout without flexbox.
- [Element reference](docs/reference.md): every element and modifier, with the type of each attribute and an example.
- [Elements](docs/elements.md): how the elements behave, from rich text, colors, and shapes to bindings, refs and focus, transitions, presentations, and accessibility.
- [Navigation](docs/navigation.md): navigation stacks and search.
- [Layouts for every iPhone](docs/layouts.md): layouts that adapt to the space the app has, on the folding iPhone Duo, in Split View, and on iPad, with asymmetric safe areas, vertical bars, two-part layouts, and the fold.
- [Forms](docs/forms.md): settings screens and sign-up forms, with text fields, keyboards, focus, and validation.
- [Loading data](docs/loading-data.md): requests with loading and error states, pull to refresh, paging, saved data, and WebSockets.
- [Device environment, lifecycle, and localization](docs/environment.md): the device's settings, app lifecycle events, deep links, restoring state, and translations.
- [Libraries](docs/libraries.md): TanStack Query, tRPC, oRPC, and Better Auth, and the setup each one needs in the app, plus native versions of svelte-sonner and mode-watcher.
- [Web APIs](docs/web-apis.md): `fetch`, `WebSocket`, `localStorage`, and the other browser APIs that the app provides.
- [Native modules and components](docs/native-modules.md): calling Swift from JavaScript, the built-in modules, and SwiftUI views as new elements.
- [Embedding in a Swift app](docs/embedding.md): props, actions, several components in one bundle, and views that share one runtime.
- [Tailwind CSS](docs/tailwind.md): applying Tailwind utility classes to elements, the variants for dark mode and window width, and which utilities have a native equivalent.
- [Performance](docs/performance.md): keeping the app fast, and how to measure it on a device.
- [Debugging](docs/debugging.md): live reload, logging, Safari's Web Inspector, errors, and common problems.
- [AI coding tools](docs/ai-tools.md): the MCP server and `sveltenative fix`, which check Svelte files the way the app compiles them.
- [Releasing to the App Store](docs/app-store.md): release builds, versions, privacy, and testing before you submit.

The example app shows every element in its Catalog tab.

## How it works

```mermaid
flowchart LR
  A["Svelte components"] -->|"custom renderer"| B["Ops, batched per microtask"]
  B -->|"one JSON string"| C["NodeStore in Swift"]
  C --> D["NodeView: SwiftUI views"]
  D -->|"taps, text, and toggles"| A
```

1. [`src/renderer.ts`](src/renderer.ts) is a Svelte custom renderer. It keeps a lightweight node tree in JavaScript, because Svelte needs to read it synchronously, and tracks which nodes Swift already has. Swift only gets the nodes that are attached to the screen: Svelte's comment anchors, whitespace-only text, and nodes that are still being built stay in JavaScript.
2. Changes are batched per microtask into one flat JSON array of numbers and values. A new subtree goes over in a single `insert`, with its attributes and children inline, and element and attribute names are sent once and then referred to by number. The other ops are `move`, `remove`, `attr`, `unattr`, and `text`. Within a batch, a node that's added and removed again is never sent, and an attribute or text that changes several times is sent once, with its last value.
3. `SvelteView` reads and runs the bundle in JavaScriptCore on a thread of its own, off the main thread, so a large bundle doesn't hold up the app's first frame. If the bundle takes longer than 0.4 seconds to show something, the view shows a spinner. `NodeStore` reads each batch with a small UTF-8 scanner instead of `Codable`, mirrors the tree as `@Observable` nodes, and `NodeView` turns each node into a SwiftUI view: `vstack` becomes a `VStack`, `btn` becomes a `Button`, and so on. Only the nodes that change are re-rendered.
4. Native events go back through `__svelteDispatch`, which calls the handlers that Svelte registered. Taps, gestures, `appear` and `disappear`, scrolling, timers, network callbacks, and animation frames don't block the main thread: Swift sends the events from one main-thread turn to JavaScript together, JavaScript handles them on its thread, and Swift applies the resulting changes on the main thread as they arrive. For text input, toggles, pickers, navigation, deleting and moving list items, and new props, the update waits for JavaScript to finish, so when the handler rejects or changes a control's new value, the control shows the value from your state in the same frame and never shows the rejected one.
5. When Svelte removes a subtree, Swift drops it and all of its descendants right away, so Swift never holds nodes that aren't on screen.
6. The first commit carries the version of the bridge protocol. If the bundle was built with a release of Svelte Native that doesn't match the app's SvelteNative package, `SvelteView` shows a version mismatch screen instead of rendering a broken tree.

## Known gaps

- **`checked` arrives as a string.** In Svelte 5.59, Svelte sends `checked` as `""` or removes it, the way it handles HTML boolean attributes, instead of passing the boolean through. The host accepts both. The fix, [sveltejs/svelte#19437](https://github.com/sveltejs/svelte/pull/19437), is merged but not yet in a Svelte release.
- **Large lists take a few frames.** Svelte's work happens off the main thread, but SwiftUI still needs several frames to lay out 1,000 new rows.
- **Slow keyed reverses.** In Svelte 5.59, reversing a keyed `{#each}` takes time proportional to the square of its length ([sveltejs/svelte#19439](https://github.com/sveltejs/svelte/issues/19439)). On an iPhone 17 Pro with a Release build, reversing 1,000 rows takes 122ms in Svelte's part. [Performance](docs/performance.md#measurements) has the numbers, including those with the fix in [#19440](https://github.com/sveltejs/svelte/pull/19440).
- **Removal transitions in lists.** Inside a `list` row, the row resizes on its own when an element leaves, so a removal transition there can look abrupt.

## Example app

[`example/`](example) has a demo with four tabs: a to-do list with navigation, swipe to delete, and storage that survives relaunches; a catalog with an example of every element and modifier, the same examples that the [element reference](docs/reference.md) shows; a playground with a counter, a text field, a sheet, and a request to GitHub; and a settings form with segmented, menu, and navigation pickers, a slider, a stepper, a time picker, and a progress bar that tracks the to-dos you've finished. The screenshots at the top come from it. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to run it.

## Contributing

Bug reports, fixes, and new elements are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) to get set up, and [SECURITY.md](SECURITY.md) to report a vulnerability.

## License

[MIT](LICENSE)
