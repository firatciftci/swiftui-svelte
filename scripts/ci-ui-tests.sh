#!/bin/sh
set -eu

. "$(dirname "$0")/ui-test-lib.sh"

device=${1:-iPhone}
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

selection=build/ui-selection.txt
: > "$selection"
if [ -n "$tests" ]; then
  enumerate_tests
  for test in $tests; do
    identifier=$(jq -r --arg name "/test$test()" '.values[].enabledTests[].identifier | select(endswith($name))' build/tests.json)
    if [ -z "$identifier" ]; then
      echo "There's no UI test named test$test." >&2
      exit 1
    fi
    echo "${identifier%"()"}" >> "$selection"
  done
fi

run_ui_tests "${booted:-}" "$selection"

