# Architecture

This page is for contributors. It follows a change from Svelte markup to a SwiftUI view and back, and says where to edit for each kind of change. [Host protocol](protocol.md) specifies the bridge format in full.

## How a change reaches the screen

```mermaid
flowchart LR
  A["Svelte component"] --> B["src/renderer.ts"]
  B -- "__nativeCommit" --> C["ScriptEngine (JavaScript thread)"]
  C -- "outbox" --> D["Runtime.drain (main thread)"]
  D --> E["NodeStore.apply"]
  E --> F["Node (@Observable)"]
  F --> G["NodeView"]
  G -- "runtime.dispatch" --> H["__svelteDispatch"]
  H --> A
```

- **The renderer.** `src/renderer.ts` is Svelte's custom renderer. Each DOM operation that Svelte makes becomes an op: `root`, `insert`, `move`, `remove`, `attr`, `unattr`, `text`, or `name` (`src/protocol.ts`). `name` sends an element or attribute name once and gives it a number that later ops use. `insert` carries a whole subtree. Ops go into one batch, and `commit` sends it with `__nativeCommit` at the next microtask, so everything that a handler changes arrives in one commit. `withAnimation` sends its changes as their own animated commit.
- **Threads.** JavaScript runs on `JavaScriptThread`, a dedicated thread with its own run loop, and `ScriptEngine` is an actor that runs on it. Bridge functions such as `__nativeCommit` add a message to the engine's outbox, and the first message schedules one `Runtime.drain` on the main queue. `drain` drops messages from a bundle that has since reloaded and passes each commit to `NodeStore.apply`.
- **The node tree.** `NodeStore` parses the batch with `BridgeReader`, checks it against a shadow copy of the tree, and applies it to `Node` objects. `Node` is `@Observable`, so SwiftUI redraws only the views that read a node that changed. Each parent whose children changed gets its new `children` once per commit.
- **Events.** A SwiftUI action calls `runtime.dispatch(id, event)`, which calls `__svelteDispatch` in JavaScript, and the renderer runs the handler; for controlled attributes such as `value`, the renderer sends the attribute back so the control matches your state. Swift sends only the events that the element listens for, and the renderer listens only for the events in `observedEvents`. Most dispatches don't wait for the handler, but a few pass `waits: true`: a destructive button's click, `submit`, and `presentedchange`. For those, the main thread waits until the handler returns and applies its changes in the same turn, so the next frame already shows them. A key press that an `onkeypress` handler listens for, the click of a button in a form, and `invalid` go through `runtime.dispatchCancelable`, which also waits, and Swift skips the event's default action when a handler called `preventDefault()`.

## Rendering a node

`NodeShape.element(of:)` in `Sources/SvelteNative/NodeView.swift` switches on the element's name, so `vstack` becomes a `VStack`. A name it doesn't know renders as a custom native component. The modifiers then apply in a fixed order: `shaped` (layout and visual), `behaved` (accessibility, gestures, keyboard, and drag and drop), `hosted`, and `traits`.

Each step applies a modifier group only when the node has it. `ModifierSet` in `ModifierSet.swift` defines the groups, and a node turns a group on in four ways:

- by attribute name (`byAttribute`): `grayscale` turns on `.appearance`
- by attribute value (`byValue`)
- by event, from the events the element listens for (`byEvent`): `onclick` turns on `.gestures`
- by child element (`byAttachment`): a `background` child turns on `.layers`

A node only adds groups and never removes them, so a group stays on once any of its attributes has been set. The group modifiers live in several files. `Appearance`, `Compositing`, and `Typography` are in `NodeView.swift`, and `Decorations`, `BorderBand`, and `SafeAreaInsets` are in `Effects.swift`. To find one, search for the group, such as `.appearance`.

## Styling

CSS and Tailwind become native attributes in two places. At build time, the `tailwind()` Vite plugin in `src/tailwind/vite.ts` scans the app's sources, compiles the CSS with Tailwind, and maps each utility's declarations to native attributes with `mapDeclaration` in `src/tailwind/utilities.ts`. The `svelteNative()` plugin does the same for each component's `<style>` block and its fixed `style` strings, with `src/tailwind/styles.ts` and `src/tailwind/stylesheet.ts`. At run time, `src/tailwind/runtime.ts` resolves an element's classes, its `style`, and its ancestors' classes against those rules and the current state, such as dark mode and the window width. A `style` value that changes is mapped on the device by `src/style.ts`, which the plugin only adds to apps that need it. The renderer sends the resulting attributes like any others, and an attribute written on the element wins. Swift never sees a class or a stylesheet.

## Native modules and web APIs

A native module is a Swift `NativeModule`. The app registers it with `SvelteRuntime(modules:)` or `.nativeModules(...)`, and the runtime adds the built-in modules from `BuiltInModules.swift`. JavaScript reads the list of modules from `__nativeModules`, and `nativeModule(name)` in `src/native.ts` calls a module through `__nativeCall`. Replies, streams, and events come back through `__svelteNativeReply`, `__svelteNativeChunk`, and `__svelteNativeEvent`.

The web APIs are in `src/web`. `installWebAPIs()` in `src/web/index.ts` defines each global, such as `fetch` or `localStorage`, only when its `__native*` hook exists. `ScriptEngine.swift` installs the hooks, and the Swift side of each API has its own file, such as `Network.swift`, `LocalStorage.swift`, `IndexedDB.swift`, and the `WebCrypto` files.

## Development tools

| File            | What it does                                                                                                                     |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `src/vite.ts`   | The `svelteNative()` Vite plugin: builds `app.js` and writes `dev-server.json`, which the app reads to connect to the dev server |
| `src/hmr.ts`    | Hot module replacement inside JavaScriptCore, talking to the dev server over `fetch` and `EventSource`                           |
| `src/dev.ts`    | Development warnings about unknown elements, attributes, values, and fonts, checked against `src/known.ts`                       |
| `src/create.ts` | The `sveltenative` CLI: `create`, plus `run()`, which dispatches `sync`, `ios`, `doctor`, `fix`, and `mcp`                       |
| `src/ios.ts`    | `sveltenative ios`: picks a simulator, builds with `xcodebuild`, and installs and launches the app                               |
| `packages/cli`  | The `@sveltenative/cli` package, which calls `run`                                                                               |

## Where to change what

| To change                                 | Edit                                                                                                          | Caught by                                                                     |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| An element's attributes, events, or types | `src/elements.ts`, then `pnpm elements`                                                                       | `test/parity.test.ts`, `test/naming.test.ts`                                  |
| How an element renders                    | `NodeShape.element(of:)` in `NodeView.swift`, or the file that draws it                                       | Swift tests, UI tests                                                         |
| A modifier that every element takes       | See [Add a modifier](#add-a-modifier)                                                                         | `test/parity.test.ts`, `test/catalog.test.ts`, `pnpm docs`                    |
| A Tailwind utility                        | `mapDeclaration` in `src/tailwind/utilities.ts`                                                               | `test/vite.test.ts`, `test/utility-table.test.ts`, `pnpm differential`        |
| A CSS property, selector, or shorthand    | `src/tailwind/stylesheet.ts`, the `css-` files beside it, and `mapDeclaration` in `src/tailwind/utilities.ts` | `test/styles.test.ts`                                                         |
| The bridge format                         | `src/protocol.ts`, `src/renderer.ts`, `NodeStore.swift`, `BridgeReader.swift`, and `docs/protocol.md`         | `test/conformance.test.ts`, `ConformanceTests.swift`, `BridgeFuzzTests.swift` |
| A web API                                 | `src/web`, the hook in `ScriptEngine.swift`, and the Swift file for that API                                  | Swift tests, including the WPT runs                                           |
| A built-in native module                  | `BuiltInModules.swift` and `src/native.ts`                                                                    | Swift tests                                                                   |
| The element reference                     | The TSDoc in `src/elements.ts` and the catalog pages, then `pnpm docs`                                        | CI, which fails when `docs/reference.md` is out of date                       |

## Add a modifier

Here is how `grayscale` works, a modifier that every element takes.

1. **Type it.** Add the attribute with its TSDoc to `Modifiers` in `src/elements.ts`: `grayscale?: number | boolean`. The TSDoc becomes its row in the reference. Then run `pnpm elements`, which regenerates `src/known.ts` and `src/html-data.json`, so development builds and editors know it.
2. **Group it.** Add the name to a group in `ModifierSet.byAttribute`. `grayscale` is in `.appearance`. A new event goes in `byEvent` and also in `observedEvents` in `src/renderer.ts`.
3. **Draw it.** Read the attribute in that group's modifier. `Compositing` in `NodeView.swift` applies `.grayscale(attributes["grayscale"]?.number ?? ...)`. Add a Swift test in `Tests/SvelteNativeTests`, such as `ColorFilterTests.swift`.
4. **Show it.** List the name in its group in `modifierGroups` in `example/src/catalog/sections.ts`, and use it on that group's catalog page, `example/src/catalog/modifiers/color-and-style.svelte`.
5. **Map Tailwind, if a utility fits.** `filterOf` in `src/tailwind/utilities.ts` maps `grayscale` and the other `filter` utilities.
6. **Regenerate the reference.** Run `pnpm docs`.

The tests catch each step you miss. `test/parity.test.ts` fails when a typed attribute has no Swift reader, when Swift reads an attribute that no type declares, when a shared modifier has no group, and when a grouped event is missing from `observedEvents`. `test/naming.test.ts` checks the name. `pnpm docs` fails when the modifier isn't listed in `sections.ts` or isn't used on its group's page, and `test/catalog.test.ts` renders that page and fails on any warning. CI also fails when `pnpm elements` or `pnpm docs` would change a file.
