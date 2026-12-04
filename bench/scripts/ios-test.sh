#!/bin/sh
set -eu

app=${1:?usage: bench/scripts/ios-test.sh <app>}
udid=${BENCH_SIMULATOR:?set BENCH_SIMULATOR to the UDID of a simulator you booted}
bundle_id=${BENCH_BUNDLE_ID:-dev.sveltenative.bench.$app}
root=$(cd "$(dirname "$0")/../.." && pwd)
derived="$root/build/bench/$app"

xcodegen generate --quiet --spec "$root/bench/ios/host/project.yml"
xcodegen generate --quiet --spec "$root/bench/ios/tests/project.yml"

xcodebuild build -quiet \
  -project "$root/bench/ios/host/BenchHost.xcodeproj" \
  -scheme BenchHost \
  -destination "id=$udid" \
  -derivedDataPath "$derived/host" \
  BENCH_APP="$app" \
  BENCH_BUNDLE_ID="$bundle_id"

xcrun simctl install "$udid" "$derived/host/Build/Products/Debug-iphonesimulator/BenchHost.app"

result="$derived/tests.xcresult"
rm -rf "$result"

status=0
TEST_RUNNER_BENCH_BUNDLE_ID="$bundle_id" xcodebuild test \
  -project "$root/bench/ios/tests/BenchTests.xcodeproj" \
  -scheme BenchUITests \
  -destination "id=$udid" \
  -derivedDataPath "$derived/tests" \
  -resultBundlePath "$result" \
  -only-testing:"BenchUITests/$(echo "$app" | awk '{ print toupper(substr($0, 1, 1)) substr($0, 2) }')AcceptanceTests" || status=$?

if [ ! -d "$result" ]; then
  echo "xcodebuild exited with $status and wrote no result bundle." >&2
  exit 1
fi

xcrun xcresulttool get test-results tests --path "$result" > "$derived/tests.json"
node "$root/bench/scripts/ios-test-results.ts" "$derived/tests.json" || status=1

exit "$status"
