# Native modules and components

## Calling Swift from JavaScript

Declare a `NativeModule` with its functions and events, and pass it to the view. Arguments arrive through `Decodable`, and the return value goes back to JavaScript through `Encodable`:

```swift
struct Forecast: Codable {
    let high: Double
    let low: Double
}

enum WeatherError: NativeError {
    case notFound(city: String)
    case offline
}

let weather = NativeModule("weather") {
    Event("alert", of: Alert.self)
    Function("forecast") { (city: String, days: Int?) async throws(WeatherError) -> Array<Forecast> in
        try await WeatherService.shared.forecast(for: city, days: days ?? 3)
    }
}

SvelteView(source: .bundle(bundleURL), modules: [weather])
```

In JavaScript, each function becomes an async function:

<!-- fragment -->

```ts
import { isNativeError, nativeModule } from "@sveltenative/swiftui/native";

const weather = nativeModule("weather");
try {
  const days = await weather.forecast("Chicago");
} catch (error) {
  if (isNativeError(error, "weather", "notFound"))
    console.log(error.details.city);
}
```

A function takes any number of arguments. Trailing optional arguments can be left out in JavaScript, and Swift receives `nil` for them. The `NativeModule` block accepts `if`, `if #available`, and `for` around its members, as other result builders do.

A view above the `SvelteView` can register modules and components too, with `nativeModules(_:)` and `nativeComponents(_:)`, so a feature can add its own where it builds its views. They add to the ones that `SvelteView` takes in `modules` and `components`:

```swift
SvelteView(source: .bundle(bundleURL))
    .nativeModules([weather])
    .nativeComponents(SvelteCharts.components)
```

The modifiers reach only a `SvelteView` that creates its own runtime. For a `SvelteView(runtime:)`, pass them to `SvelteRuntime` instead. SvelteNative logs a warning when they're on that view.

### Types from your Swift code

You don't write TypeScript for your modules. The plugin reads the Swift files in your Xcode project and writes `.sveltenative/types/native.d.ts`, which types each module's functions, events, and errors, and the `Codable` structs and enums they use. It does this each time the app builds, when you save a Swift file while the dev server runs, and when `sveltenative sync` runs. The template's `npm run check` runs `sveltenative sync` first, so if you change a Swift function and forget to update the Svelte code that calls it, the check fails.

The plugin looks for Swift files in the nearest folder above `outFile` that holds an `.xcodeproj` or a `project.yml`. To read other folders, pass them to the plugin as `svelteNative({ outFile, swift: ["ios", "Packages/Camera"] })`.

For the plugin to read a function's types, write them in the closure, as in `{ (city: String) -> Forecast in … }`. A closure without its types gets `() => Promise<unknown>`, and the plugin prints a warning that names the file and line. The `Codable` types it can read are in `NativeTypes`, so `import type { NativeTypes } from "@sveltenative/swiftui/native"` gives you `NativeTypes.Forecast`. The plugin follows `CodingKeys`, and it types `String` and `Int` raw-value enums as unions of their values. A property whose type it can't find, or one with a type that has no JSON form, such as a tuple, becomes `unknown` with a warning.

### Values that cross the bridge

| Swift                               | TypeScript                                   |
| ----------------------------------- | -------------------------------------------- |
| `String`, `URL`, `UUID`             | `string`                                     |
| `Int`, `Double`, and other numbers  | `number`                                     |
| `Bool`                              | `boolean`                                    |
| `Date`                              | `string`, as ISO 8601 with milliseconds      |
| `Data`                              | `Uint8Array`                                 |
| `Array`, `Set`                      | `Array`                                      |
| `Dictionary` with `String` keys     | `Record<string, …>`                          |
| `Optional`                          | `… \| null`, and an optional key in a struct |
| `JSONValue`                         | `unknown`                                    |
| `NativeHandle<Session>`             | `NativeHandle<"Session">`                    |
| `AsyncSequence` (a returned stream) | `AsyncIterable`                              |

A Swift function can take a `Date` argument when JavaScript passes a `Date`, an ISO 8601 string, or a number of milliseconds since 1970. A `Date` that Swift returns or sends with an event arrives as an ISO 8601 string, which `new Date(value)` turns back into a `Date`.

`Data` crosses as bytes, not as JSON. A function that returns a photo as `Data` hands JavaScript a `Uint8Array` with no base64 step and no temporary file, and a `Uint8Array` or `ArrayBuffer` argument arrives in Swift as `Data`. This works anywhere in a value, so a struct with a `Data` property works too.

### Errors

When a function throws, the promise rejects with a `NativeError` that has `module`, `code`, `message`, and `details`. Declare the function with a typed throw, `throws(WeatherError)`, and the error enum's cases become the codes that `isNativeError(error, "weather", "notFound")` checks. The case's associated values become `details`: labeled values become an object, a single unlabeled value becomes that value, and several unlabeled values become an array. Conform the enum to `LocalizedError` to set `message`.

`NativeModuleError(code:message:details:)` throws a code without declaring an enum. Other errors reject with the code `native`. Arguments that don't decode reject with `invalidArguments`, and calls to functions that don't exist reject with `unknownFunction`.

### Canceling a call

Pass an `AbortSignal` as the last argument to cancel a call:

```ts
const controller = new AbortController();
const days = weather.forecast("Chicago", 3, controller.signal);
controller.abort();
```

The promise rejects with the signal's reason, and the Swift task is canceled, so `Task.checkCancellation()` and `URLSession` stop early. The runtime also cancels every running call when the bundle reloads and when the runtime stops.

### Streams

A function that returns an `AsyncSequence` becomes a stream that JavaScript reads with `for await`:

```swift
Function("ticks") { (limit: Int) -> AsyncStream<Int> in
    AsyncStream { continuation in … }
}
```

```ts
const clock = nativeModule("clock");
for await (const tick of clock.ticks(10)) {
  if (tick > 3) break;
}
```

Swift sends one element each time JavaScript asks for the next one, so a slow loop never builds up a queue. Leaving the loop early, or aborting a signal passed as the last argument, cancels the Swift sequence.

### Native objects

To give JavaScript an object that stays in Swift, such as a recording session, return a `NativeHandle`:

```swift
Function("start") { () -> NativeHandle<Recorder> in NativeHandle(Recorder()) }
Function("stop") { (recorder: NativeHandle<Recorder>) in recorder.object.stop() }
```

JavaScript gets an opaque handle that it can pass back to other functions. Swift keeps the object alive until JavaScript garbage-collects the handle, and it releases every handle when the bundle reloads. A handle from an earlier load rejects with `invalidHandle`.

### Events

`runtime.emit("alert", from: "weather", Alert(message: "Storm"))` sends an event, and `weather.on("alert", (alert) => …)` receives it. `on` returns a function that unsubscribes. Declare each event with `Event("alert", of: Alert.self)` so its payload is typed. In debug builds, the runtime warns when a module that declares events emits one it didn't declare.

### Threads

A function's closure runs on the main actor, so it can present UI and read app state. For slow work, such as reading a large file or calling the Keychain, call a `@concurrent` function from the closure, so the main thread stays free:

```swift
Function("load") { (path: String) async throws -> Data in try await Storage.read(path) }

enum Storage {
    @concurrent static func read(_ path: String) async throws -> Data { … }
}
```

The built-in `files` and `secureStorage` modules work this way.

## Built-in modules

`@sveltenative/swiftui/native` also exports modules that most apps need:

| Export          | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `haptics`       | `impact({ style, intensity })`, `notification(type)`, and `selection()` play haptics. The styles and types use the names of UIKit's feedback generators                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `clipboard`     | `readText()`, `writeText(text)`, and `hasText()`. iOS asks the user before an app reads text that another app copied                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `share`         | `share({ text, url, subject })` opens the share sheet over the window that shows the app, with `subject` as the subject line for mail. It resolves with `{ completed }`, which is `true` when the user shares and `false` when they dismiss the sheet on iOS and macOS                                                                                                                                                                                                                                                                                                                          |
| `links`         | `open(url)` opens a URL in the app that handles it, and `canOpen(url)` checks whether an app can                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `secureStorage` | `get(key, { prompt })`, `set(key, value, { access })`, and `delete(key)` keep strings in the Keychain, on this device only, so backups and restored devices don't carry them. `set` with `access: "biometry"` locks a value behind Face ID or Touch ID: `get` then asks the user first, showing `prompt` as the reason, and rejects with the code `canceled`, `authenticationFailed`, or `biometryUnavailable` when they can't unlock it. Apps that use it need `NSFaceIDUsageDescription` in their `Info.plist`. `get` rejects with the code `keychain` when the stored value isn't UTF-8 text |
| `files`         | `readText(path)`, `writeText(path, text)`, `read(path)`, `write(path, bytes)`, `delete(path)`, `exists(path)`, and `list(path)` work with files in the app's Application Support folder. `read` resolves with a `Uint8Array`, and `write` takes a `Uint8Array` or an `ArrayBuffer`. Paths are relative, and `..` isn't allowed                                                                                                                                                                                                                                                                  |

For `canOpen` to see a custom URL scheme, list the scheme under `LSApplicationQueriesSchemes` in Info.plist.

## Native components

To show a SwiftUI view that the library doesn't include, such as a map, register a `NativeComponent` under an element name. Describe its attributes with a `Decodable` struct, and list the events it sends:

```swift
struct MapAttributes: Decodable {
    let latitude: Double
    let longitude: Double
    var marker: String?
}

struct MapRegion: Encodable {
    let latitude: Double
    let longitude: Double
}

let map = NativeComponent("mapview", of: MapAttributes.self, events: [Event("regionchange", of: MapRegion.self)]) { element, attributes in
    MapElement(element: element, attributes: attributes)
}

SvelteView(source: .bundle(bundleURL), components: [map])
```

Each time an attribute changes, the library decodes the element's attributes into the struct and renders your view with it. When an attribute is missing or has the wrong type, Debug builds show the problem in red where the view would be, such as "<mapview> needs the latitude attribute.", and report it as a development warning. Release builds render nothing in its place. Optional properties can be left out in Svelte.

`element` renders the element's children with `children`, or one named child with `slot(name)`, and it sends events to `on<event>` handlers with `send`. Modifiers like `padding` and `frame` still apply.

To let Svelte bind an attribute, send an event named after it with `change` on the end, carrying the new value. `bind:selection` then sets `selection` and updates the app's state each time the component sends `selectionchange`, and the generated type adds `bind:selection` when the component declares both. `element.listens(to:)` tells whether the app handles an event, so the component can skip work that nobody needs, such as a gesture.

You don't write TypeScript for the element. The plugin reads the same `NativeComponent` declaration that it reads for [modules](#types-from-your-swift-code), and adds the element to `NativeElements` in `.sveltenative/types/native.d.ts`. Its attributes come from the struct, with `CodingKeys` followed, and its `on<event>` handlers come from `events`. A handler for an event without `of:` receives an event that has a `detail` of `null`. If you rename `marker` in Swift, `npm run check` fails where Svelte still passes `marker`.

The element owns the names in its struct and its events, so the library drops them from its modifier chain for this element. A struct with a `color` property gets the `color` attribute, which doesn't go to the `foregroundStyle` modifier, and a `hover` event goes to your `onhover` handler and not to the library's pointer handler. Every other attribute and event still works as usual. The generated element type also removes the matching built-in modifiers.

To read attributes one at a time instead, leave out `of:`, and list the names the element owns in `attributes`:

```swift
let probe = NativeComponent("probe", attributes: ["color"], events: [Event("hover")]) { element in
    ProbeElement(element: element)
}
```

This kind of component reads attributes with `string`, `number`, `bool`, `value`, and `decode(_:_:)`. Each one returns `nil` when the attribute is missing or isn't of that type, and `value` returns the attribute as a `JSONValue`. The plugin can't type this kind of element, so type it yourself with the `NativeElement` helper, which removes the matching built-in modifiers from its type:

```ts
import type { NativeElement } from "@sveltenative/swiftui/elements";

declare module "@sveltenative/swiftui/elements" {
  interface NativeElements {
    probe: NativeElement<{ color: string }, { hover: { phase: string } }>;
  }
}
```

A component can mark one of its parts with `.svelteAnchor("name")`, so that Svelte can lay out against it. An `overlay` or `background` with `anchor="name"` lays out against that part instead of the whole element. You can put it on the component's own element or on any element that contains it:

```swift
Image(systemName: "info.circle").svelteAnchor("info")
```

```svelte
<overlay anchor="info" alignment="bottom">…</overlay>
```

For a complete component built on MapKit, see `Sources/SvelteNativeMaps`, which draws the `mapview` and `mapmarker` elements of [Maps](maps.md).

## Names

The Swift API follows two patterns:

- Accessors that read a value from JavaScript return an optional, which is `nil` when the value is missing or has another type. That covers `NativeElement`'s `value`, `string`, `number`, `bool`, and `decode(_:_:)`. To get an error that says what's wrong, decode into a `Decodable` type instead, as typed components, typed actions, and module functions do.
- Errors are named for the side that throws them. `ScriptError` is an error that JavaScript threw, which reaches `onError`. `NativeError` is the protocol for errors that Swift throws to JavaScript, and `NativeModuleError` is a ready-made one for when you don't want to declare an enum. In JavaScript, both arrive as a `NativeError`, which `isNativeError` checks.
