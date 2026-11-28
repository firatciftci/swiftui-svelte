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

SvelteView(source: bundle, modules: [weather])
```

In JavaScript, each function becomes an async function:

```ts
import { isNativeError, nativeModule } from "swiftui-svelte/native";

const weather = nativeModule("weather");
try {
  const days = await weather.forecast("Chicago");
} catch (error) {
  if (isNativeError(error, "weather", "notFound"))
    console.log(error.details.city);
}
```

A function takes any number of arguments. Trailing optional arguments can be left out in JavaScript, and Swift receives `nil` for them. The `NativeModule` block accepts `if`, `if #available`, and `for` around its members, as other result builders do.

### Types from your Swift code

You don't write TypeScript for your modules. The plugin reads the Swift files in your Xcode project and writes `.swiftui-svelte/types/native.d.ts`, which types each module's functions, events, and errors, and the `Codable` structs and enums they use. It does this each time the app builds, when you save a Swift file while the dev server runs, and when `swiftui-svelte sync` runs. The template's `npm run check` runs `swiftui-svelte sync` first, so if you change a Swift function and forget to update the Svelte code that calls it, the check fails.

The plugin looks for Swift files in the nearest folder above `outFile` that holds an `.xcodeproj` or a `project.yml`. To read other folders, pass them to the plugin as `swiftui({ outFile, swift: ["ios", "Packages/Camera"] })`.

For the plugin to read a function's types, write them in the closure, as in `{ (city: String) -> Forecast in … }`. A closure without its types gets `() => Promise<unknown>`, and the plugin prints a warning that names the file and line. The `Codable` types it can read are in `NativeTypes`, so `import type { NativeTypes } from "swiftui-svelte/native"` gives you `NativeTypes.Forecast`. The plugin follows `CodingKeys`, and it types `String` and `Int` raw-value enums as unions of their values. A property whose type it can't find, or one with a type that has no JSON form, such as a tuple, becomes `unknown` with a warning.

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

`swiftui-svelte/native` also exports modules that most apps need:

| Export          | What it does                                                                                                                                                                                                                                                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `haptics`       | `impact({ style, intensity })`, `notification(type)`, and `selection()` play haptics. The styles and types use the names of UIKit's feedback generators                                                                                                                                                                        |
| `clipboard`     | `readText()`, `writeText(text)`, and `hasText()`. iOS asks the user before an app reads text that another app copied                                                                                                                                                                                                           |
| `share`         | `share({ text, url, subject })` opens the share sheet and resolves with `{ completed }`                                                                                                                                                                                                                                        |
| `links`         | `open(url)` opens a URL in the app that handles it, and `canOpen(url)` checks whether an app can                                                                                                                                                                                                                               |
| `secureStorage` | `get(key)`, `set(key, value)`, and `delete(key)` keep strings in the Keychain                                                                                                                                                                                                                                                  |
| `files`         | `readText(path)`, `writeText(path, text)`, `read(path)`, `write(path, bytes)`, `delete(path)`, `exists(path)`, and `list(path)` work with files in the app's Application Support folder. `read` resolves with a `Uint8Array`, and `write` takes a `Uint8Array` or an `ArrayBuffer`. Paths are relative, and `..` isn't allowed |

For `canOpen` to see a custom URL scheme, list the scheme under `LSApplicationQueriesSchemes` in Info.plist.

## Native components

To show a SwiftUI view that the library doesn't include, such as a map, register a `NativeComponent` under an element name:

```swift
let map = NativeComponent("mapview") { element in
    MapElement(element: element)
}

SvelteView(source: bundle, components: [map])
```

`element` reads attributes with `string`, `number`, `bool`, `value`, which returns the attribute as a `JSONValue`, and `decode(_:_:)`. It renders the element's children with `children`, or one named child with `slot(name)`, and it sends events to `on<event>` handlers with `send`. The view updates when an attribute changes, and modifiers like `padding` and `frame` still apply. To type the element in Svelte, add it to `SvelteHTMLElements` with the `NativeElement` helper:

```ts
import type { NativeElement } from "swiftui-svelte/elements";

declare module "svelte/elements" {
  interface SvelteHTMLElements {
    mapview: NativeElement<
      { latitude: number; longitude: number },
      { regionchange: { latitude: number; longitude: number } }
    >;
  }
}
```

A native component can also own names that the built-in modifiers use. Pass the names in `attributes` and `events` when you create it:

```swift
let probe = NativeComponent("probe", attributes: ["color"], events: ["hover"]) { element in
    ProbeElement(element: element)
}
```

For this element, the library drops those names from its modifier chain. A `color` attribute goes to your view and not to the `foregroundStyle` modifier, and a `hover` event goes to your `onhover` handler and not to the library's pointer handler. Every other attribute and event still works as usual. In Svelte, type the element with the same names, and the `NativeElement` helper removes the matching built-in modifiers from its type:

```ts
import type { NativeElement } from "swiftui-svelte/elements";

declare module "svelte/elements" {
  interface SvelteHTMLElements {
    probe: NativeElement<{ color: string }, { hover: { phase: string } }>;
  }
}
```

The example app's `mapview` shows a complete component built on MapKit.
