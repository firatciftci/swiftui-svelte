#!/bin/sh
set -eu

installed() {
  case "$(xcodebuild -showComponent MetalToolchain)" in
  *"Status: installed"*) return 0 ;;
  esac
  return 1
}

installed && exit 0

bundles=${1:-}
if [ -z "$bundles" ]; then
  xcodebuild -downloadComponent MetalToolchain
  exit 0
fi

for bundle in "$bundles"/*.exportedBundle; do
  if [ -d "$bundle" ] && xcodebuild -importComponent metalToolchain -importPath "$bundle" && installed; then
    exit 0
  fi
done

rm -rf "$bundles"
mkdir -p "$bundles"
xcodebuild -downloadComponent metalToolchain -exportPath "$bundles"
installed && exit 0
for bundle in "$bundles"/*.exportedBundle; do
  xcodebuild -importComponent metalToolchain -importPath "$bundle" || true
done
installed && exit 0
xcodebuild -downloadComponent MetalToolchain
