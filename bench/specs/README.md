# Reference app specs

The reference suite is ten small apps (feed, chat, maps, media, forms, settings, onboarding, commerce, notes, and dashboard), each with its own file in this folder. Every Svelte Native, SwiftUI, Compose, Expo, and Exact implementation builds its app from the same spec, and one set of acceptance tests grades all of them through accessibility identifiers.

Each spec has four parts: the screens, the fixtures, the identifiers, and the acceptance tests. Because the specs name behavior and identifiers rather than a framework's components, any implementation can follow them.

## Identifiers

Every element that a spec names carries an accessibility identifier, spelled exactly as the spec writes it, and each framework exposes it as follows:

- iOS: `accessibilityIdentifier`, read by XCUITest.
- Svelte Native: `testid`.
- Compose: `Modifier.testTag`, exposed as a resource ID with `testTagsAsResourceId`, which UI Automator reads.
- Expo: `testID`.

Identifiers are lowercase and dot-separated, where the area is a screen or a region, as in `<app>.<area>.<element>`; a repeated item uses its zero-based index, such as `feed.post.3`, and a list row uses its position on screen when the spec says so.

Put an identifier on the leaf that a test taps or reads, because on Svelte Native the `testid` of a `div` or other container also applies to its children unless an `aria-label` or a `role` groups them.

## Reading values

- Text: the visible text.
- Text field: its current text.
- Switch: on or off, as each harness reads the platform's checked state.
- Button: enabled or disabled.
- Absent means the identifier is not in the accessibility tree.

## Launch contract

Every acceptance test launches the app with the `-benchReset` argument on iOS, or with the `benchReset` intent extra on Android, which makes the app clear everything it has persisted and start from its seed data. A persistence test relaunches the app without that argument to check what survived.

The apps make no network requests, and their data comes from the fixtures in each spec, with dates, times, and random values fixed. The apps are English only, and money is in US dollars, formatted with a dollar sign, thousands separators, and two decimal places, such as `$1,234.56`.

Tests wait up to 10 seconds for an element to appear, without assuming how long an animation takes.

## Test IDs

Each acceptance test has an ID, such as `FEED-1`, and its iOS method name carries that ID in lower camel case, as in `testFeed1ShowsTheFirstTwentyPosts`.

## Running the iOS tests

The test bundle lives in `bench/ios/tests`, reads the bundle identifier of the app under test from `BENCH_BUNDLE_ID`, and launches only that app, so any implementation can run the same tests as long as it installs under that identifier.

To run a Svelte Native app, put it in `bench/apps/<app>` with a `main.ts` entry, then run `bench/scripts/ios-test.sh <app>`, which builds the host with the app's bundle, installs it on the simulator named by `BENCH_SIMULATOR`, and runs that app's test class.

## Android

The Android tests will live in `bench/android/tests`, where they use UI Automator with the same identifiers and launch extra and read the app package from `BENCH_PACKAGE`.
