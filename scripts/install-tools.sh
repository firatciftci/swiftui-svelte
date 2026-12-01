#!/bin/sh
set -eu
root=$(cd "$(dirname "$0")/.." && pwd)
dest=${1:-$root/.build/tools}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$dest/bin"

fetch() {
  curl -fsSL -o "$work/$1.zip" "$2"
  echo "$3  $work/$1.zip" | shasum -a 256 -c - >/dev/null
  unzip -q -o "$work/$1.zip" -d "$work/$1"
}

while read -r tool version checksum; do
  case "$tool" in
    swiftlint)
      fetch swiftlint "https://github.com/realm/SwiftLint/releases/download/$version/portable_swiftlint.zip" "$checksum"
      install -m 755 "$work/swiftlint/swiftlint" "$dest/bin/swiftlint"
      ;;
    xcodegen)
      fetch xcodegen "https://github.com/yonaskolb/XcodeGen/releases/download/$version/xcodegen.zip" "$checksum"
      rm -rf "$dest/xcodegen"
      mv "$work/xcodegen/xcodegen" "$dest/xcodegen"
      ;;
  esac
done < "$root/.tool-versions"
echo "$dest/bin"
echo "$dest/xcodegen/bin"
