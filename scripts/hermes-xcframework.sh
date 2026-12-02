#!/bin/sh
set -eu

root=$(cd "$(dirname "$0")/.." && pwd -P)
version=$(node -p 'require(process.argv[1]).devDependencies["hermes-compiler"]' "$root/package.json")
name="hermes-ios-$version-hermes-ios-release.tar.gz"
url="https://repo1.maven.org/maven2/com/facebook/hermes/hermes-ios/$version/$name"
work="$root/.build/hermes-$version"
framework="$work/hermesvm.xcframework"
archive="$work/hermesvm.xcframework.zip"

rm -rf "$work"
mkdir -p "$work/download"
curl -fsSL -o "$work/download/$name" "$url"
expected=$(curl -fsSL "$url.sha512" | cut -c1-128)
actual=$(shasum -a 512 "$work/download/$name" | cut -c1-128)
if [ "$expected" != "$actual" ]; then
  echo "The Hermes $version download doesn't match its Maven Central checksum." >&2
  exit 1
fi
tar -xzf "$work/download/$name" -C "$work/download"
destroot="$work/download/destroot"

mkdir -p "$framework"
cp "$destroot/Library/Frameworks/universal/hermesvm.xcframework/Info.plist" "$framework/Info.plist"
plist="$framework/Info.plist"
count=$(/usr/libexec/PlistBuddy -c "Print :AvailableLibraries" "$plist" | grep -c LibraryIdentifier)
index=$((count - 1))
while [ "$index" -ge 0 ]; do
  identifier=$(/usr/libexec/PlistBuddy -c "Print :AvailableLibraries:$index:LibraryIdentifier" "$plist")
  case "$identifier" in
    ios-* | xros-*) cp -R "$destroot/Library/Frameworks/universal/hermesvm.xcframework/$identifier" "$framework/" ;;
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

find "$framework" -exec touch -h -t 202601010000 {} +
(cd "$work" && find hermesvm.xcframework | LC_ALL=C sort | TZ=UTC zip -q -X -y "$archive" -@)
checksum=$(xcrun swift package compute-checksum "$archive")
sed -i '' -E \
  -e "s,(let hermesVersion = \")[^\"]+(\"),\1$version\2," \
  -e "s,(let hermesChecksum = \")[0-9a-f]+(\"),\1$checksum\2," \
  "$root/Package.swift"
echo "Packaged Hermes $version at $archive ($checksum)"
