# Embedding in a Swift app

`mountApp` can register several components by name, so one bundle can provide any number of screens:

```ts
import { mountApp } from "@sveltenative/swiftui";
import App from "./App.svelte";
import Badge from "./Badge.svelte";
import Profile from "./Profile.svelte";

mountApp({ App, Profile, Badge });
```

A `SvelteView` shows the component called `default` unless you pass `component`, which is what `mountApp(App)` registers. Pass `props` to give the component values from Swift. Props can be any `Encodable` value that encodes as an object, such as a struct of your own or a dictionary of `JSONValue`. A `Date` arrives as an ISO 8601 string, and `Data` as a base64 string. When props change, the component updates as it would with new props from a parent.

Pass `actions` to give it functions that call back into Swift. Each `SvelteAction` arrives as a function prop with its name. An action whose closure takes a parameter decodes what the component passes into that parameter's `Decodable` type. It reads `Date` properties from ISO 8601 strings or from milliseconds since 1970, the two ways JavaScript writes dates. If the value doesn't decode, the action doesn't run, and Debug builds report the problem as a development warning. To take whatever the component passes, use `JSONValue` as the parameter's type. The component always calls the closures from the latest `SvelteView`, so a closure can read the current values of your view's state, and adding or removing an action adds or removes the component's prop.

```swift
struct Badge: Encodable {
    let count: Int
    let since: Date
}

SvelteView(
    source: .bundle(bundleURL),
    component: "Badge",
    props: Badge(count: count, since: startDate),
    actions: [
        SvelteAction("onreset") { count = 0 },
        SvelteAction("onadd") { (amount: Int) in count += amount },
    ]
)
```

```svelte
<script lang="ts">
  const {
    count,
    onreset,
    onadd,
  }: { count: number; onreset: () => void; onadd: (amount: number) => void } =
    $props();
</script>

<button onclick={() => onreset()}>Reset {count}</button>
<button onclick={() => onadd(5)}>Add 5</button>
```

Each `SvelteView(source:)` starts its own runtime, with its own JavaScript context, its own copy of the bundle, and its own module state. To have several views share one context, and with it the same module state and stores, create a `SvelteRuntime` once and pass it to each view:

```swift
@State private var runtime = SvelteRuntime(source: .bundle(bundleURL))

var body: some View {
    TabView {
        Tab("Home", systemImage: "house") { SvelteView(runtime: runtime, component: "Home") }
        Tab("Profile", systemImage: "person") { SvelteView(runtime: runtime, component: "Profile") }
    }
}
```

Sharing a runtime also saves time and memory, because each runtime loads and runs the whole bundle before it can mount anything. With the example app's 580 KB bundle, in an iPhone 18 Pro simulator, another runtime took about 90 ms and 20 MB to mount its first screen, and another view on a shared runtime took under 10 ms and about 3 MB. [Performance](performance.md#one-runtime-or-several) has the details. Start separate runtimes only when views must not share state, or when you want to stop one without stopping the others.

Each runtime's JavaScript work starts when the first view that uses it appears. To start it earlier, while iOS is still setting up the app's first scene, call `start()` on the runtime when you create it, for example in your `App`'s `init`. [Performance](performance.md#startup) shows the numbers.

On iPad, people can open several windows of your app, and each window is its own scene. If your `App` creates one runtime and every window shares it, the windows share module state, such as stores and the router, so one window's navigation would move the other. Create a shared runtime for each scene instead, in the scene's root view. A `SvelteView(source:)` already starts one per scene. [`SvelteHostApp.swift`](../example/ios/SvelteHost/SvelteHostApp.swift) in the example starts a runtime in the `App`'s `init` for the first window and creates a new one for each window after that.

A component stays mounted as long as its `SvelteView` exists, including while it's in a tab that isn't selected, and unmounts when the view goes away.

A `SvelteView(source:)` creates its runtime the first time it appears and keeps it while the parent view re-renders, so the component's state survives. It starts a new runtime, and mounts the component again from scratch, only when you change `source` or `storage`, or the names of the modules or components you pass in. Passing a different `SvelteRuntime` to `SvelteView(runtime:)` also mounts the component again, this time on the new runtime.

A runtime shuts down when nothing references it anymore: its timers stop, its requests and WebSockets close, and its JavaScript context is released. To shut one down earlier, for example when the user signs out and you're about to show a screen that doesn't use it, call `stop()`. If a view mounts a component on a stopped runtime, the runtime loads the bundle again and starts from scratch.

## Sizing

By default, a `SvelteView` fills the space its parent offers, and the component sees that space as its viewport in `env.viewportWidth` and `env.viewportHeight`. That suits a full screen or a tab. In a `ScrollView`, which offers no fixed height, or in a stack beside other views, pass `.sizing(.content)` instead. The view is then as tall as the component inside it. The viewport is the visible area of the enclosing scroll view, or the view's own size outside one, so a layout that depends on the viewport height can't change the height it depends on.

```swift
ScrollView {
    ProfileHeader()
    SvelteView(runtime: runtime, component: "Activity")
        .sizing(.content)
}
```

A component in `.content` mode needs a height of its own. An `sn-tabs` or an `sn-stack` at its root takes whatever height it's offered, so it has no height of its own and collapses.

## Reporting errors

Debug builds show JavaScript errors over your app, and Release builds only print them. To send them somewhere else in every build, such as a crash reporter, pass `onError` to `SvelteView` or to `SvelteRuntime`:

```swift
SvelteView(source: .bundle(bundleURL)) { error in
    CrashReporter.record(error.description, kind: "\(error.kind)")
}
```

A `SvelteView(runtime:)` reports errors to its runtime, so when views share a `SvelteRuntime`, pass `onError` to the runtime or set its `onError` property.

The closure runs on the main thread with a `ScriptError`. `message` is the error's message, and `frames` is the stack, with each frame's `function` and its `location` in your source when `app.js.map` is in the app. `kind` says where the error came from:

| Kind      | When                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------- |
| `.script` | JavaScript threw an exception that nothing caught.                                                    |
| `.bridge` | The bundle sent a batch of changes that the app couldn't read. `SvelteView` restarts the bundle once. |
| `.load`   | The bundle couldn't be loaded, for example because `app.js` is missing or the server didn't answer.   |

Errors that a `<svelte:boundary>` catches don't reach `onError`.

## Reloading the bundle

`reload()` on a `SvelteRuntime` loads the bundle again from its source and mounts every component that's showing again with its current props. Module state starts over, so use it when that state is stale as a whole, such as after the user signs in or out. The screen that's showing stays up until the reloaded bundle renders, and it ignores taps and typing in the meantime.

## Sharing storage with an app extension

An app and each of its extensions, such as a widget or a share extension, have their own containers, so they don't see each other's data. To share it, add the App Groups capability to each target with the same group, and pass the group to `SvelteView` or `SvelteRuntime`:

```swift
SvelteView(source: .bundle(bundleURL), storage: "app", appGroup: "group.com.example.notes")
```

With `appGroup`, `localStorage` and IndexedDB live in the group's shared container, the `files` module reads and writes the group's Application Support folder, and `secureStorage` uses the group as its Keychain access group. Targets that pass the same group and the same `storage` name read what the others wrote. Set `storage` in each target, because it defaults to the bundle's file name, which can differ between targets. `SvelteRuntime.clearStorage(_:appGroup:)` deletes a shared storage.

If the group isn't in the target's entitlements, the runtime keeps everything in the target's own container and logs a warning with the library's [other warnings](debugging.md).

## App extensions

The library runs the Svelte app in your app's process. It hasn't run inside an app extension yet:

- **Widgets and Live Activities.** WidgetKit draws a widget from snapshots of its SwiftUI view and doesn't keep the view running, so a widget can't run the bundle. Build the widget in SwiftUI, and have the Svelte app save what the widget shows, such as a JSON file written with `files` in an [app group](#sharing-storage-with-an-app-extension). The widget reads it from `Library/Application Support/SvelteNative/` in the group's container.
- **App Intents.** An intent declared in the app target runs in the app's process, so it can reach a `SvelteRuntime` that the app keeps: `open(_:)` sends the app a deep link, and `emit(_:from:)` sends an event to a native module's listeners. Running the bundle inside an App Intents extension isn't supported.
- **Share extensions, App Clips, and other extensions** haven't been tried with the library.
