# Contributing

Thanks for helping out. Bug reports, fixes, docs improvements, and new elements are all welcome. For a new element or an API change, please open an issue first so we can agree on the shape before you write the code.

## Setup

You need a Mac with Xcode 26 or later, [Homebrew](https://brew.sh), Node.js 24, and pnpm, at the version pinned in `packageManager` in `package.json`.

```sh
git clone https://github.com/sveltenative/sveltenative.git
cd sveltenative
brew bundle
xcodebuild -downloadComponent MetalToolchain
pnpm install
```

`brew bundle` installs XcodeGen and SwiftLint. CI installs the versions in `.tool-versions` instead and checks them against the checksums there, so a new release can't change CI until someone updates that file. If Homebrew's versions differ, `scripts/install-tools.sh` installs the pinned ones into `.build/tools` and prints the folders to add to your `PATH`. swift-format comes with Xcode. The Metal toolchain compiles the shaders in the Swift tests and the example app; Xcode doesn't include it unless you download it.

## Running the example

```sh
pnpm dev
pnpm ios:project
open example/ios/SvelteHost.xcodeproj
```

`pnpm dev` starts Vite's dev server for the example. Run the SvelteHost scheme on a simulator, and the components you edit on the Svelte side change in place as you save, without rebuilding in Xcode. Changes to the Swift package need a rebuild.

To open one catalog page right away, pass its name after `-catalog` when you launch a Debug build. The name is the page's key in `example/src/catalog/sections.ts`, such as `sonner` or `mode-watcher`. The argument is ignored in Release builds.

```sh
xcrun simctl launch --terminate-running-process booted com.example.SvelteHost -catalog sonner
```

Use it when you want to check one example without tapping through the Catalog tab.

You can run the catalog in a browser with `pnpm vite --config example/vite.web.config.ts`, which serves the example app through `svelteNativeWeb()` from the same `example/src`. Each element without a web version shows a placeholder that names it. `pnpm test:dom` opens every catalog page in Chromium and WebKit and fails on a console error, a hydration mismatch, or a placeholder for an element that `src/dom/unsupported.json` doesn't list. `pnpm test:dom` serves the test app on port 4173 and the catalog on port 4174; when you set `SN_DOM_PORT` to another port for the test app, the catalog moves to the next one up, so that parallel worktrees don't share servers.

To load the bundle over the network, run `pnpm vite --host` and set `SVELTE_SOURCE` to the bundle's address when you launch a Debug build. In the simulator, that looks like this:

```sh
SIMCTL_CHILD_SVELTE_SOURCE=http://localhost:5173/app.js xcrun simctl launch --terminate-running-process booted com.example.SvelteHost
```

On a device, add `SVELTE_SOURCE` to the scheme's environment variables in Xcode, with your Mac's Network address from Vite's output.

On a device, JavaScriptCore runs without its JIT compiler, so the simulator is faster than a phone. To get closer to device speed in the simulator, launch the app with the JIT turned off:

```sh
SIMCTL_CHILD_JSC_useJIT=false xcrun simctl launch --terminate-running-process booted com.example.SvelteHost
```

## Scripts

| Command                 | What it does                                                                                                                                                                                                                                                                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`              | Rebuilds the example's JavaScript bundle on every change                                                                                                                                                                                                                                                                            |
| `pnpm build`            | Builds the example's JavaScript bundle once                                                                                                                                                                                                                                                                                         |
| `pnpm web:catalog`      | Builds the example app, with its catalog, for the browser through `svelteNativeWeb()` and `example/vite.web.config.ts`                                                                                                                                                                                                              |
| `pnpm bench`            | Builds the benchmark app instead of the example                                                                                                                                                                                                                                                                                     |
| `pnpm bench:jsc`        | Measures memory and time per row in JavaScriptCore with the JIT off, using the macOS `jsc` shell                                                                                                                                                                                                                                    |
| `pnpm ios:project`      | Generates the example's Xcode project from `example/ios/project.yml`                                                                                                                                                                                                                                                                |
| `pnpm check`            | Type checks the package, the example, and every code snippet in the docs with `svelte-check`, and fails on a doc link to a file that doesn't exist                                                                                                                                                                                  |
| `pnpm lint`             | Runs knip, ESLint, and SwiftLint                                                                                                                                                                                                                                                                                                    |
| `pnpm lint:fix`         | Runs the same linters and applies their fixes                                                                                                                                                                                                                                                                                       |
| `pnpm format`           | Checks formatting with oxfmt and swift-format                                                                                                                                                                                                                                                                                       |
| `pnpm format:fix`       | Formats every file with oxfmt and swift-format                                                                                                                                                                                                                                                                                      |
| `pnpm package`          | Builds the npm package into `dist` and checks it with publint and Are the Types Wrong?                                                                                                                                                                                                                                              |
| `pnpm test`             | Runs the JavaScript tests with Vitest, including the budget for bundle size                                                                                                                                                                                                                                                         |
| `pnpm test:coverage`    | Runs the JavaScript tests with coverage of `src`, including the Svelte components, and fails below the thresholds in `vitest.config.ts`, as CI does                                                                                                                                                                                 |
| `pnpm coverage:swift`   | Checks the coverage of the last `swift test --enable-code-coverage` run and fails when the bridge, node store, or runtime files, or all Swift modules together, fall below their thresholds, as CI does                                                                                                                             |
| `pnpm test:swift`       | Builds the Swift test bundles, then runs the Swift package's tests with JavaScriptCore's JIT off, as it is in apps on iPhone and iPad, and treats any compiler warning as a failure                                                                                                                                                 |
| `pnpm elements`         | Regenerates `src/known.ts`, the element and attribute names that development builds check, from `src/elements.ts`                                                                                                                                                                                                                   |
| `pnpm fixtures`         | Builds the JavaScript bundles in `Tests/SvelteNativeTests/Fixtures` that the Swift tests load, from `test/native.ts`, `test/web/native.ts`, and `test/ecosystem/native.ts`. Since they aren't committed, run this (or `pnpm test:swift`, which runs it first) before `swift test` or a test run in Xcode                            |
| `pnpm differential`     | Compares about 200 Tailwind utilities with Chrome's computed styles, as the weekly CI run does                                                                                                                                                                                                                                      |
| `pnpm timings`          | Times row operations in Node, JavaScriptCore, and Swift, and runtime startup, and compares each timing with the median of the last 10 runs in `timings/history.json`, as the daily CI run does. It warns about a timing that got more than 50% slower instead of failing, since `pnpm test` checks only operation counts and memory |
| `pnpm docs`             | Regenerates the reference pages in `documentation/docs/98-reference` from the TSDoc in `src/elements.ts` and the examples in `example/src/catalog`                                                                                                                                                                                  |
| `pnpm wpt`              | Copies the Web Platform Tests that `test/web/wpt.json` selects, at the commit it pins, into `test/web/wpt`                                                                                                                                                                                                                          |
| `pnpm layout`           | Rebuilds `Frameworks/SvelteNativeLayout.xcframework` from `crates/layout` and records the hashes of its sources and libraries in `crates/layout/framework.sha256`                                                                                                                                                                   |
| `pnpm layout:check`     | Fails when `crates/layout/framework.sha256` doesn't match the layout engine's sources and the committed framework, as CI does                                                                                                                                                                                                       |
| `pnpm layout:reproduce` | Rebuilds the framework into a temporary folder and fails when any library's hash differs from `crates/layout/framework.sha256`, which proves that the committed binaries came from the sources                                                                                                                                      |

`pnpm layout` builds only with the Rust toolchains it pins: the stable version in `crates/layout/rust-toolchain.toml` and the nightly date in `scripts/layout-build.ts`, which the visionOS slices need for `-Zbuild-std`, and you install them with `rustup toolchain install` and the nightly with `--component rust-src`. Because the build strips the paths of your machine from the binaries, a rebuild matches the committed libraries on any Mac with the same toolchains. CI doesn't run `pnpm layout:reproduce`, because it takes a few minutes and macOS runners are scarce, so run it yourself after you change the toolchains or the crate and before you commit a rebuilt framework.

`WebPlatformTests` in `pnpm test:swift` runs every vendored test and fails when a test outside the allow-list in `test/web/wpt.json` fails or when an allowed failure starts passing. A `fail` entry with `"engine": "hermes"` applies only when `pnpm test:swift:hermes` runs the tests on Hermes. Set `WPT_FILTER` to a path fragment to run only matching files, and `WPT_RESULTS` to a file path to write every failure as JSON.

`pnpm differential` needs Chromium, which `pnpm exec playwright install chromium-headless-shell` downloads. Each utility's native attributes are turned back into CSS and compared with what Chrome computes for the properties the utility sets. A property that Chrome changes and the class table leaves alone fails, unless the build warns about the class. `KNOWN` in `test/differential/browser.spec.ts` lists the expected differences with their reasons, and a listed difference that goes away fails too.

## Project layout

| Path                   | Contents                                                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `src`                  | The npm package: the custom renderer, the element types, the Vite plugin, and the host polyfills                                              |
| `Sources/SvelteNative` | The Swift package: `SvelteView`, the JavaScriptCore runtime, and the SwiftUI interpreter                                                      |
| `example/src`          | The example app and the benchmark, written in Svelte                                                                                          |
| `example/ios`          | The iOS host app for the example, generated with XcodeGen                                                                                     |
| `documentation/docs`   | The user docs in the svelte.dev layout: the element reference that `pnpm docs` generates and the package list that `pnpm ecosystem` generates |
| `contributing`         | The bridge protocol spec and the deliberate differences from Svelte on the web, both of which the tests read, and the design decisions        |

## Adding an element

An element touches both sides of the bridge:

1. Add its attributes and events to `src/elements.ts`, so that `svelte-check` includes them. Then run `pnpm elements`, so development builds don't warn about them.
2. Render it in `Sources/SvelteNative/NodeView.swift`. Read attributes from `node.attributes`, and send events back to Svelte with `runtime.dispatch`. A modifier that every element shares also goes in a group in `ModifierSet.swift`, because a modifier only applies when one of its groups is on. `test/parity.test.ts` fails when an attribute or event in `src/elements.ts` has no reader in Swift, when Swift reads an attribute that no type declares, when a shared modifier has no group, and when the bridge globals that `ScriptEngine.swift` installs differ from the ones that `src/globals.d.ts` declares.
3. Add an example to `example/src/catalog/elements`, named after the element, and list the element in `example/src/catalog/sections.ts`. The example app shows it in the Catalog tab, `test/catalog.test.ts` renders it, and `pnpm docs` generates the element reference from it. The generator fails if an element or modifier has no example. A new modifier goes in a group in `sections.ts`, and that group's example has to use it.

## Naming attributes

New attributes, object keys, and events follow these rules, and `test/naming.test.ts` checks them against `src/elements.ts`:

- Attribute names are lowercase with no separators, as in HTML: `cornerradius`. A name taken from SVG keeps SVG's spelling, such as `viewBox`.
- Object keys with more than one word are camelCase, in attribute values and event payloads alike: `startRadius`, `contentWidth`. The test flags an all-lowercase key that splits into words the schema already uses, such as `topleading`.
- A bindable state attribute `x` reports its changes with `onxchange`, and its `@bind` tag names that event. Form controls keep the web's events: `value` with `oninput` or `onchange`, `checked` with `onchange`, and `focused` with `onfocus` and `onblur`.
- `axis` takes one direction, `horizontal` or `vertical`, and `axes` takes `horizontal`, `vertical`, or `both`. A stack's layout direction is `direction`, not `axis`.
- Each concept has one name on every element: `src` for an image, with an `asset:` URL such as `asset:Logo` for an image in the asset catalog, `fit` for how an image scales, `tracking` for letter spacing, and `viewBox` for an SVG view box; the test lists the old names these replace, so they can't come back.

Until a name that breaks a rule is renamed, it's listed in the test's `pending` set. The test also fails when an entry there no longer matches anything, so remove the entry in the same change as the rename.

## Pull requests

- Keep each pull request to one change.
- Run `pnpm check`, `pnpm lint`, and `pnpm format` before you push. CI runs these, builds the npm package and the example's bundle, and runs SwiftLint's analyzer on the Swift build. With Xcode, it builds the Swift package for iOS, macOS, and visionOS, and the example app for iOS and Mac Catalyst. It also runs the Swift tests and the example app's UI tests on simulators. The iPhone UI tests run in one job across parallel simulators, and a set of them runs on an iPhone Duo and on an iPad. CI skips the simulator jobs and the build of the app template when a change only touches `documentation/`, `contributing/`, or top-level Markdown files.
- `test/vite.test.ts` builds a one-line app in production mode, and it fails when the bundle grows past its budget of about 298 KB minified or 91 KB gzipped. If your change needs the extra bytes, raise the budget in that same pull request and explain why in its description.
- `test/bench.test.ts` creates, updates, swaps, reverses, and clears 1,000 and 10,000 rows, and fails when an operation sends more ops across the bridge than its budget. Op counts don't depend on the machine, so a higher count means the renderer is doing more work. Raise a budget only when a change needs it, and say why in the pull request. The tests don't check how long anything takes, because that depends on the machine. `pnpm timings` and the daily Timings workflow record the times and compare them with recent runs.
- `test/bench.test.ts` also runs the benchmark in `test/jsc` on macOS. It builds a production bundle of a dozen row shapes, such as a plain `p`, a component that passes its children through, and a `div` with a hover listener. Then it runs that bundle in the `jsc` shell that ships with macOS, with the JIT off as it is on a device. For each shape, it measures the bytes per row on the JavaScript heap after a full garbage collection and the bytes still held after unmounting. Memory per row is nearly the same from run to run, so its budgets leave about 10% headroom. Run `pnpm bench:jsc` to print the numbers. It also prints the time to mount 1,000 rows, update their labels, swap two of them, and unmount them. The test is skipped where there's no `jsc` shell, such as on Linux.
- `pnpm check` type-checks every Svelte, TypeScript, and JavaScript snippet in the README, the reference, the contributor docs, and the package READMEs, and fails on a link to a file that doesn't exist. A snippet can leave out its own variables and imports of the app's files and can import packages that this repo doesn't install. To skip a snippet that isn't valid code on its own, such as one entry of a config object, put `<!-- fragment -->` on the line before its fence. Run `pnpm docs` after you change `src/elements.ts` or a catalog example; CI fails when the reference pages are out of date.
- `documentation/docs` follows the layout of svelte.dev's docs: each section is an `NN-section` folder whose `index.md` has a frontmatter `title`, and each page is an `NN-page.md` file with its own `title`. The numbers set the order and don't appear in the page's slug, and pages link to each other by slug, as in `[modifiers](modifiers#Typography)`. `pnpm check` and `pnpm test` fail on a missing title, a prefix or slug that two entries share, and a link to a page or heading that doesn't exist.
- The Swift package builds in Swift 6 language mode with complete concurrency checking, and `pnpm test:swift` and CI treat every warning as an error. `test/parity.test.ts` fails when `Sources` uses `@unchecked Sendable`, `nonisolated(unsafe)`, or `dispatchPrecondition`. JavaScript runs on the `ScriptEngine` actor, whose executor is a thread with a run loop, so JavaScriptCore's timers run there too: call into it with `engine.sync` or `engine.async`, and reach its state from a callback on that thread with `engine.assumeIsolated`.
- Public Swift types that only hold values, such as `NativeModule`, `NativeComponent`, `SvelteAction`, `JSONValue`, `ScriptError`, and the option enums, are `nonisolated` and `Sendable`, so an app can build them on any thread. `SvelteView`, `SvelteRuntime`, `NativeElement`, and `NativeHandle` reach live views or runtime state, so they stay on the main actor, which is the package's default isolation. Mark a new public type the same way. `test/parity.test.ts` fails if a type doesn't follow the rule.
- Try the change in the example app on a simulator. If it changes how something looks, add a screenshot to the pull request.
- Write the pull request title as a [Conventional Commit](https://www.conventionalcommits.org), such as `feat: add a picker element`. Pull requests are squash-merged, and the title becomes the commit message and the changelog entry. Maintainers push to `main` directly, and every commit subject there uses the same Conventional Commit prefix.

## Versioning

Svelte Native follows [semantic versioning](https://semver.org). The public API is what the package exports and the Swift package's public types, such as `SvelteView`, `SvelteRuntime`, `NativeModule`, and `NativeComponent`. The package exports `@sveltenative/core`, `/app`, `/elements` (the element types), `/env`, `/eslint`, `/kit` with its `/kit/environment`, `/kit/forms`, `/kit/navigation`, `/kit/paths`, and `/kit/state` subpaths, `/mode-watcher`, `/native`, `/present`, `/preprocess`, `/query`, `/renderer`, `/sonner`, `/tailwind`, `/tailwind/theme.css`, `/tsconfig`, and `/vite`. Anything else in `dist` is internal and can change in any release.

- **Patch releases** fix bugs and don't change the public API.
- **Minor releases** add elements, attributes, components, and Swift API. They can widen the supported Svelte range.
- **Major releases** remove or rename API, change how an element renders on purpose, narrow the supported Svelte range, or raise the minimum iOS version.

Today the package supports a pinned Svelte range, `~5.60.0`, and the Svelte canary workflow runs `check` and the tests every day against Svelte's main branch, `svelte@latest`, and `svelte@next` when that tag is newer than `latest`. When one fails, the workflow opens an issue labeled `svelte-main`, `svelte-latest`, or `svelte-next`, and a minor release only widens the range to a new Svelte version once the canary passes against that version.

The npm package and the Swift package always ship together with the same version number, and `SvelteView` rejects a bundle built for a different bridge protocol.

## Releasing

Maintainers release from `main`:

1. Run `pnpm release` and choose the version. It updates the version of every package and of the Swift package, then commits and pushes. It doesn't tag.
2. When CI passes on that commit, start the Release workflow from the Actions tab or run `gh workflow run release.yml`; the workflow refuses a version that already has a tag and a commit without a successful CI run. Its first job type-checks, tests, builds, and packs every package on a Mac, so the JavaScriptCore budgets run too. The next job is the only one that gets the trusted-publishing token: it stages the packed packages on npm with provenance, doesn't install dependencies or run any package scripts, and the repository stores no npm token.
3. Approve the staged packages on npmjs.com. The workflow waits up to an hour for npm to publish them. If you approve later, run the workflow again, and it skips the packages that are already published.
4. The workflow checks each package's provenance, creates the tag, and writes the GitHub release notes from the commit history. The first release is the exception: the workflow publishes the notes in `.github/release-notes/<tag>.md`, so commit that file to `main` before you run `pnpm release`. The workflow checks for it before it stages anything. A second job then creates an app from the published packages on a Mac, checks that Xcode resolves the Swift package at the same version, launches the app on a simulator, and runs `sveltenative doctor`.

Swift Package Manager reads versions from tags, and the tag exists only after npm has published every package, so the npm packages and the Swift package always release together.
