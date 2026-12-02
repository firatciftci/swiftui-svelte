#!/bin/sh
set -eu

family="${2:-iPhone}"
variable="${3:-SIMULATOR_UDID}"
prefix="${SIMULATOR_PREFIX:-}"

create() {
  type=$(xcrun simctl list devicetypes --json | jq -r --arg family "$family" '([.devicetypes[] | select(.name == $family)][0] // [.devicetypes[] | select((.name | startswith($family + " ")) and ($family != "iPhone" or (.name | contains("Duo") | not)))][0]).identifier')
  runtime=$(xcrun simctl list runtimes available --json | jq -r --arg type "$type" '[.runtimes[] | select(.platform == "iOS" and any(.supportedDeviceTypes[]?; .identifier == $type))] | sort_by(.version | split(".") | map(tonumber)) | last | .identifier')
  if [ "$type" = null ] || [ "$runtime" = null ]; then
    echo "There's no $family simulator, and no iOS runtime that can create one." >&2
    exit 1
  fi
  udid=$(xcrun simctl create "$prefix$family" "$type" "$runtime")
}

pick() {
  udid=$(xcrun simctl list devices available --json | jq -r --arg family "$family" --arg prefix "$prefix" '[.devices | to_entries[] | select(.key | contains("iOS")) | .value[] | select(.name | startswith($prefix + $family)) | select($family != "iPhone" or (.name | contains("Duo") | not))][0].udid')
  [ "$udid" != null ] || create
  echo "Using simulator $udid"
  echo "$variable=$udid" >> "$GITHUB_ENV"
}

case "$1" in
  pick)
    pick
    ;;
  start)
    pick
    mkdir -p build
    nohup xcrun simctl bootstatus "$udid" -b > "build/boot-$family.log" 2>&1 &
    ;;
  wait)
    eval "udid=\$$variable"
    if ! xcrun simctl bootstatus "$udid" -b; then
      state=$(xcrun simctl list devices --json | jq -r --arg udid "$udid" '.devices[][] | select(.udid == $udid) | .state')
      [ "$state" != "Shutdown" ] || exit 1
      xcrun simctl bootstatus "$udid"
    fi
    ;;
  *)
    echo "Usage: $0 pick|start|wait [iPhone|iPad|iPhone Duo] [VARIABLE]" >&2
    exit 64
    ;;
esac
