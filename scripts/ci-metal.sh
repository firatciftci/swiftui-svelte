#!/bin/sh
set -eu

case "$(xcodebuild -showComponent MetalToolchain)" in
*"Status: installed"*) exit 0 ;;
esac
xcodebuild -downloadComponent MetalToolchain
