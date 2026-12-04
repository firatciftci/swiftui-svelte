#!/bin/sh
set -eu

device=${1:-iPhone}
run_tests() {
  xcodebuild test-without-building \
    -project example/ios/SvelteHost.xcodeproj \
    -scheme SvelteHost \
    -destination "id=$SIMULATOR_UDID" \
    -derivedDataPath build/derived \
    "$@"
}

case "$device" in
  duo)
    tests="OpensTheFirstQuarterOfTheCatalog OpensTheSecondQuarterOfTheCatalog OpensTheThirdQuarterOfTheCatalog
      OpensTheFourthQuarterOfTheCatalog ArrangesTwoPartsForTheSpaceItGets ReportsTheCameraOutsideTheSafeArea
      ShowsTheHingeOnlyOnAFoldableIPhone KeepsTheSceneAccessoryOutOfTheAppWindow"
    ;;
  ipad)
    tests="OpensTheFirstQuarterOfTheCatalog OpensTheSecondQuarterOfTheCatalog OpensTheThirdQuarterOfTheCatalog
      OpensTheFourthQuarterOfTheCatalog ShowsTabSectionsInTheSidebar BrowsesASplitView RunsATabSectionActionFromTheSidebar
      SelectsAndSortsTheRowsOfATable ShowsEveryPresentation RunsButtonsFromTheirKeyboardShortcuts
      SendsKeyPressesToTheFocusedElement"
    ;;
  *)
    tests=
    booted=SvelteHostUITests/NotificationsUITests
    ;;
esac

set --
if [ -n "$tests" ]; then
  run_tests \
    -enumerate-tests \
    -test-enumeration-style flat \
    -test-enumeration-format json \
    -test-enumeration-output-path build/tests.json > build/enumerate.log
  for test in $tests; do
    identifier=$(jq -r --arg name "/test$test()" '.values[].enabledTests[].identifier | select(endswith($name))' build/tests.json)
    if [ -z "$identifier" ]; then
      echo "There's no UI test named test$test." >&2
      exit 1
    fi
    set -- "$@" "-only-testing:${identifier%"()"}"
  done
fi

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

if [ -z "${booted:-}" ]; then
  run_tests \
    -resultBundlePath build/UITests.xcresult \
    -parallel-testing-enabled YES \
    -parallel-testing-worker-count "$workers" \
    "$@"
  exit
fi

xcrun simctl install "$SIMULATOR_UDID" build/derived/Build/Products/Debug-iphonesimulator/SvelteHost.app
xcrun simctl launch "$SIMULATOR_UDID" com.example.SvelteHost -catalog notifications > /dev/null
status=0
run_tests \
  -resultBundlePath build/UITests.xcresult \
  -parallel-testing-enabled YES \
  -parallel-testing-worker-count "$workers" \
  "-skip-testing:$booted" \
  "$@" || status=$?
xcrun simctl terminate "$SIMULATOR_UDID" com.example.SvelteHost 2> /dev/null || true
echo "The simulator's notification server starts on the first request and can take two minutes under load, so the app asked it for settings before the parallel run, and $booted runs last on that simulator."
run_tests \
  -resultBundlePath build/BootedUITests.xcresult \
  -parallel-testing-enabled NO \
  "-only-testing:$booted" || status=$?
exit "$status"
