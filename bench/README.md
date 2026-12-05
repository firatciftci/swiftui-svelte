# Reference apps

The apps under `apps/` are small ports of common app types: feed, chat, maps, media, forms, settings, onboarding, commerce, notes, and dashboard. Each one has acceptance tests that run in XCUITest on an iOS simulator.

## Running the iOS tests

Boot a simulator, then run the wrapper with the app name:

```sh
BENCH_SIMULATOR=<udid> bench/scripts/ios-test.sh forms
```

The wrapper builds the host and the tests, runs the app's `<App>AcceptanceTests` class, and reads the outcome from the `.xcresult` bundle (`build/bench/<app>/tests.xcresult`). It exits nonzero and prints the name of each failing test when any test fails, when the run crashes or leaves no result bundle, or when no tests ran; it exits 0 only when every test passed. The parsing lives in `scripts/ios-test-results.ts`, which `test/ios-test-results.test.ts` checks against recorded results in `test/fixtures/ios-test`.

Do not pipe the wrapper into another command such as `tail` without `set -o pipefail`, because the pipeline then reports the last command's status and hides a failure.

## Password fields and AutoFill

When the field takes focus first, an `<input type="password" autocomplete="new-password">` makes iOS show a "Use Strong Password?" sheet in place of the keyboard, and the sheet blocks `typeText`, so the field keeps only one character and the test fails with a misleading message. The tests' `type(_:into:)` helper closes the sheet before typing into a secure field, and once the keyboard is already up, as when focus moves from another field, the sheet does not appear.
