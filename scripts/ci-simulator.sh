#!/bin/sh
set -eu

family="${2:-iPhone}"
variable="${3:-SIMULATOR_UDID}"

case "$1" in
  start)
    mkdir -p build
    udid=$(xcrun simctl list devices available --json | jq -r --arg family "$family" '[.devices | to_entries[] | select(.key | contains("iOS")) | .value[] | select(.name | startswith($family))][0].udid')
    echo "Using simulator $udid"
    echo "$variable=$udid" >> "$GITHUB_ENV"
    nohup xcrun simctl bootstatus "$udid" -b > "build/boot-$family.log" 2>&1 &
    ;;
  wait)
    eval "udid=\$$variable"
    state=$(xcrun simctl list devices --json | jq -r --arg udid "$udid" '.devices[][] | select(.udid == $udid) | .state')
    if [ "$state" = "Shutdown" ]; then
      xcrun simctl bootstatus "$udid" -b
    else
      xcrun simctl bootstatus "$udid"
    fi
    ;;
  *)
    echo "Usage: $0 start|wait [iPhone|iPad] [VARIABLE]" >&2
    exit 64
    ;;
esac
