#!/bin/sh
set -eu

app=${1:?usage: bench/scripts/ios-test.sh <app>}
udid=${BENCH_SIMULATOR:?set BENCH_SIMULATOR to the UDID of a simulator you booted}
bundle_id=${BENCH_BUNDLE_ID:-dev.sveltenative.bench.$app}
root=$(cd "$(dirname "$0")/../.." && pwd)
derived="$root/build/bench/$app"
app_dir=${BENCH_APP_DIR:-bench/apps/$app}
result=${BENCH_RESULT:-$derived/result.xcresult}

xcodegen generate --quiet --spec "$root/bench/ios/host/project.yml"
xcodegen generate --quiet --spec "$root/bench/ios/tests/project.yml"

xcodebuild build -quiet \
  -project "$root/bench/ios/host/BenchHost.xcodeproj" \
  -scheme BenchHost \
  -destination "id=$udid" \
  -derivedDataPath "$derived/host" \
  BENCH_APP="$app" \
  BENCH_APP_DIR="$app_dir" \
  BENCH_BUNDLE_ID="$bundle_id"

xcrun simctl install "$udid" "$derived/host/Build/Products/Debug-iphonesimulator/BenchHost.app"

rm -rf "$result"

TEST_RUNNER_BENCH_BUNDLE_ID="$bundle_id" xcodebuild test \
  -project "$root/bench/ios/tests/BenchTests.xcodeproj" \
  -scheme BenchUITests \
  -destination "id=$udid" \
  -derivedDataPath "$derived/tests" \
  -resultBundlePath "$result" \
  -only-testing:"BenchUITests/$(echo "$app" | awk '{ print toupper(substr($0, 1, 1)) substr($0, 2) }')AcceptanceTests"
