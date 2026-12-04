#!/bin/sh
run_tests() {
  xcodebuild test-without-building \
    -project example/ios/SvelteHost.xcodeproj \
    -scheme SvelteHost \
    -destination "id=$SIMULATOR_UDID" \
    -derivedDataPath build/derived \
    "$@"
}

enumerate_tests() {
  rm -f build/tests.json
  run_tests \
    -enumerate-tests \
    -test-enumeration-style flat \
    -test-enumeration-format json \
    -test-enumeration-output-path build/tests.json > build/enumerate.log
}

ui_test_workers() {
  cores=$(sysctl -n hw.ncpu)
  gigabytes=$(($(sysctl -n hw.memsize) / 1073741824))
  workers=$((gigabytes / 3))
  [ "$workers" -le "$cores" ] || workers=$cores
  [ "$workers" -ge 2 ] || workers=2
  if [ "${GITHUB_ACTIONS:-}" != true ]; then
    limit=${UI_TEST_WORKERS:-3}
    [ "$workers" -le "$limit" ] || workers=$limit
  fi
  echo "This machine has $cores cores and $gigabytes GB of memory, so the UI tests run on $workers simulators."
}

run_ui_tests() {
  booted=$1
  selection=$2
  ui_test_workers
  rm -rf build/UITests.xcresult build/BootedUITests.xcresult

  set --
  only=
  if [ -s "$selection" ]; then
    while IFS= read -r identifier; do
      case "$identifier" in
        "$booted" | "$booted"/*) ;;
        *) set -- "$@" "-only-testing:$identifier" ;;
      esac
    done < "$selection"
    only=1
  fi

  if [ -z "$booted" ]; then
    run_tests \
      -resultBundlePath build/UITests.xcresult \
      -parallel-testing-enabled YES \
      -parallel-testing-worker-count "$workers" \
      "$@"
    return
  fi

  status=0
  if [ -z "$only" ] || [ "$#" -gt 0 ]; then
    xcrun simctl bootstatus "$SIMULATOR_UDID" -b > /dev/null
    xcrun simctl install "$SIMULATOR_UDID" build/derived/Build/Products/Debug-iphonesimulator/SvelteHost.app
    xcrun simctl launch "$SIMULATOR_UDID" com.example.SvelteHost -catalog notifications > /dev/null
    run_tests \
      -resultBundlePath build/UITests.xcresult \
      -parallel-testing-enabled YES \
      -parallel-testing-worker-count "$workers" \
      "-skip-testing:$booted" \
      "$@" || status=$?
    xcrun simctl terminate "$SIMULATOR_UDID" com.example.SvelteHost 2> /dev/null || true
  fi
  echo "The simulator's notification server starts on the first request and can take two minutes under load, so the app asked it for settings before the parallel run, and $booted runs last on that simulator."
  set --
  if [ -s "$selection" ]; then
    while IFS= read -r identifier; do
      case "$identifier" in
        "$booted" | "$booted"/*) set -- "$@" "-only-testing:$identifier" ;;
      esac
    done < "$selection"
    if [ "$#" -eq 0 ]; then
      return "$status"
    fi
  else
    set -- "-only-testing:$booted"
  fi
  run_tests \
    -resultBundlePath build/BootedUITests.xcresult \
    -parallel-testing-enabled NO \
    "$@" || status=$?
  return "$status"
}
