#!/bin/sh
set -eu

version=260318099.0.8
sha256=2ae13b286699a3a132fd84e516f26ce34121a40b4be4262bc92258f1628b7b7a
root=$(cd "$(dirname "$0")/.." && pwd -P)
compiler=$(node -p 'require(process.argv[1]).devDependencies["hermes-compiler"]' "$root/package.json")
if [ "$compiler" != "$version" ]; then
  echo "hermes-compiler is $compiler, but scripts/build-hermes.sh pins Hermes $version. Update the version and SHA-256 in this script together." >&2
  exit 1
fi

output="$root/Hermes"
stamp="$output/version"
if [ -d "$output/hermesvm.xcframework" ] && [ "$(cat "$stamp" 2>/dev/null)" = "$version" ]; then
  echo "Hermes $version is already at $output/hermesvm.xcframework"
  exit 0
fi

name="hermes-ios-$version-hermes-ios-release.tar.gz"
url="https://repo1.maven.org/maven2/com/facebook/hermes/hermes-ios/$version/$name"
work="$root/.build/hermes-$version"
rm -rf "$work"
mkdir -p "$work"
curl -fsSL -o "$work/$name" "$url"
if [ "$(shasum -a 256 "$work/$name" | cut -d ' ' -f 1)" != "$sha256" ]; then
  echo "The Hermes $version download from Maven Central doesn't match its pinned SHA-256." >&2
  exit 1
fi
tar -xzf "$work/$name" -C "$work"
destroot="$work/destroot"
universal="$destroot/Library/Frameworks/universal/hermesvm.xcframework"

staging="$work/Hermes"
framework="$staging/hermesvm.xcframework"
mkdir -p "$framework"
plist="$framework/Info.plist"
cp "$universal/Info.plist" "$plist"
count=$(/usr/libexec/PlistBuddy -c "Print :AvailableLibraries" "$plist" | grep -c LibraryIdentifier)
index=$((count - 1))
while [ "$index" -ge 0 ]; do
  identifier=$(/usr/libexec/PlistBuddy -c "Print :AvailableLibraries:$index:LibraryIdentifier" "$plist")
  case "$identifier" in
    ios-* | xros-*) cp -R "$universal/$identifier" "$framework/" ;;
    *) /usr/libexec/PlistBuddy -c "Delete :AvailableLibraries:$index" "$plist" ;;
  esac
  index=$((index - 1))
done

macos=macos-arm64_x86_64
mkdir -p "$framework/$macos"
cp -R "$destroot/Library/Frameworks/macosx/hermesvm.framework" "$framework/$macos/"
/usr/libexec/PlistBuddy \
  -c "Add :AvailableLibraries:0 dict" \
  -c "Add :AvailableLibraries:0:BinaryPath string hermesvm.framework/Versions/1/hermesvm" \
  -c "Add :AvailableLibraries:0:LibraryIdentifier string $macos" \
  -c "Add :AvailableLibraries:0:LibraryPath string hermesvm.framework" \
  -c "Add :AvailableLibraries:0:SupportedArchitectures array" \
  -c "Add :AvailableLibraries:0:SupportedArchitectures:0 string arm64" \
  -c "Add :AvailableLibraries:0:SupportedArchitectures:1 string x86_64" \
  -c "Add :AvailableLibraries:0:SupportedPlatform string macos" \
  "$plist"

headers="$work/headers"
mkdir -p "$headers/hermes/Public" "$headers/jsi"
cp "$destroot/include/hermes/hermes.h" "$headers/hermes/"
cp "$destroot/include/hermes/Public/"*.h "$headers/hermes/Public/"
cp "$destroot/include/jsi/"*.h "$headers/jsi/"
find "$headers" -name '*.h' -exec sed -i '' -E 's,#([[:space:]]*)include ([<"])(hermes|jsi)/,#\1include \2hermesvm/\3/,' {} +

for slice in "$framework"/*/hermesvm.framework; do
  if [ -d "$slice/Versions/1" ]; then
    cp -R "$headers" "$slice/Versions/1/Headers"
    ln -s Versions/Current/Headers "$slice/Headers"
  else
    cp -R "$headers" "$slice/Headers"
  fi
done

echo "$version" > "$staging/version"
rm -rf "$output"
mv "$staging" "$output"
rm -rf "$work"
echo "Assembled Hermes $version from Maven Central at $output/hermesvm.xcframework"
