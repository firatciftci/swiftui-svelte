#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
. scripts/ui-test-lib.sh

usage() {
  echo "Usage: scripts/ui-tests.sh --udid <id> [--only Class[/test],...] [--sample PERCENT% --seed NAME]" >&2
  exit 2
}

udid=
only=
percent=
seed=
while [ "$#" -gt 0 ]; do
  case "$1" in
    --udid | --only | --sample | --seed)
      [ "$#" -ge 2 ] || usage
      case "$1" in
        --udid) udid=$2 ;;
        --only) only=$2 ;;
        --sample) percent=$2 ;;
        --seed) seed=$2 ;;
      esac
      shift 2
      ;;
    *) usage ;;
  esac
done
[ -n "$udid" ] || usage
if [ -n "$percent" ] || [ -n "$seed" ]; then
  [ -n "$percent" ] && [ -n "$seed" ] || usage
fi

SIMULATOR_UDID=$udid
export SIMULATOR_UDID

pnpm build
xcodegen generate --spec example/ios/project.yml
xcodebuild build-for-testing \
  -project example/ios/SvelteHost.xcodeproj \
  -scheme SvelteHost \
  -destination "id=$SIMULATOR_UDID" \
  -derivedDataPath build/derived \
  CODE_SIGN_IDENTITY=- \
  CODE_SIGN_STYLE=Manual \
  DEVELOPMENT_TEAM=

enumerate_tests
jq -r '.values[].enabledTests[].identifier | select(startswith("SvelteHostUITests/") and endswith("()")) | rtrimstr("()")' build/tests.json | sort > build/ui-candidates.txt
total=$(wc -l < build/ui-candidates.txt | tr -d ' ')

if [ -n "$only" ]; then
  : > build/ui-only.txt
  old_ifs=$IFS
  IFS=,
  for entry in $only; do
    IFS=$old_ifs
    entry=${entry%"()"}
    matches=$(awk -v entry="$entry" '
      BEGIN { split(entry, parts, "/") }
      {
        n = split($0, segments, "/")
        if (segments[2] != parts[1]) next
        if (parts[2] != "" && segments[3] != parts[2] && segments[3] != "test" parts[2]) next
        print
      }' build/ui-candidates.txt)
    if [ -z "$matches" ]; then
      echo "No UI test matches $entry." >&2
      exit 1
    fi
    echo "$matches" >> build/ui-only.txt
    IFS=,
  done
  IFS=$old_ifs
  sort -u build/ui-only.txt > build/ui-candidates.txt
fi

selection=build/ui-selection.txt
if [ -n "$percent" ]; then
  node scripts/sample.ts --sample "$percent" --seed "$seed" < build/ui-candidates.txt > "$selection"
else
  cp build/ui-candidates.txt "$selection"
fi

echo "Selected $(wc -l < "$selection" | tr -d ' ') of $total UI tests:"
cat "$selection"
if [ ! -s "$selection" ]; then
  echo "No UI tests were selected." >&2
  exit 1
fi

run_ui_tests SvelteHostUITests/NotificationsUITests "$selection"
