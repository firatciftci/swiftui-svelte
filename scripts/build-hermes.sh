#!/bin/sh
set -eu

# Pinned to 25ea3a77. Per-iteration let/const bindings need ES6 block scoping, enabled at runtime in HermesShim (withES6BlockScoping) and for hermesc with -Xes6-block-scoping; this commit supports both.
commit=25ea3a77c9422c3449aa129f2b7c539aadee6dcc
root=$(cd "$(dirname "$0")/.." && pwd -P)
cache="${SVELTE_NATIVE_CACHE:-$HOME/Library/Caches/SvelteNative}/hermes-$commit"
output="$root/Hermes/hermesvm.xcframework"
jobs=$(sysctl -n hw.ncpu)

if [ -d "$output" ] && [ -f "$root/Hermes/include/jsi/jsi.h" ]; then
  echo "Hermes is already built at $output"
  exit 0
fi

src="$cache/src"
if [ ! -f "$src/CMakeLists.txt" ]; then
  rm -rf "$src"
  mkdir -p "$src"
  curl -fsSL "https://codeload.github.com/facebook/hermes/tar.gz/$commit" | tar -xz -C "$src" --strip-components=1
fi

host="$cache/host"
if [ ! -f "$host/ImportHostCompilers.cmake" ]; then
  cmake -S "$src" -B "$host" -G Ninja -DCMAKE_BUILD_TYPE=Release -DHERMES_ENABLE_TEST_SUITE=OFF
  cmake --build "$host" --target hermesc --parallel "$jobs"
fi

build_slice() {
  platform=$1
  architectures=$2
  deployment=$3
  build="$cache/build-$platform"
  cmake -S "$src" -B "$build" -G Ninja \
    -DHERMES_APPLE_TARGET_PLATFORM:STRING="$platform" \
    -DCMAKE_OSX_ARCHITECTURES:STRING="$architectures" \
    -DCMAKE_OSX_DEPLOYMENT_TARGET:STRING="$deployment" \
    -DHERMES_ENABLE_DEBUGGER:BOOLEAN=false \
    -DHERMES_ENABLE_INTL:BOOLEAN=true \
    -DHERMES_ENABLE_LIBFUZZER:BOOLEAN=false \
    -DHERMES_ENABLE_FUZZILLI:BOOLEAN=false \
    -DHERMES_ENABLE_TEST_SUITE:BOOLEAN=false \
    -DHERMES_ENABLE_BITCODE:BOOLEAN=false \
    -DHERMES_BUILD_APPLE_FRAMEWORK:BOOLEAN=true \
    -DHERMES_BUILD_SHARED_JSI:BOOLEAN=false \
    -DCMAKE_CXX_FLAGS:STRING="-gdwarf" \
    -DCMAKE_C_FLAGS:STRING="-gdwarf" \
    -DIMPORT_HOST_COMPILERS:PATH="$host/ImportHostCompilers.cmake" \
    -DJSI_DIR:PATH="$src/API/jsi" \
    -DCMAKE_BUILD_TYPE=Release
  cmake --build "$build" --target hermesvm --parallel "$jobs"
}

build_slice macosx "x86_64;arm64" 15.0
build_slice iphoneos arm64 18.0
build_slice iphonesimulator "x86_64;arm64" 18.0

mkdir -p "$root/Hermes"
rm -rf "$output"
xcodebuild -create-xcframework \
  -framework "$cache/build-macosx/lib/hermesvm.framework" \
  -framework "$cache/build-iphoneos/lib/hermesvm.framework" \
  -framework "$cache/build-iphonesimulator/lib/hermesvm.framework" \
  -output "$output"

rm -rf "$root/Hermes/include"
mkdir -p "$root/Hermes/include/hermes/Public" "$root/Hermes/include/hermes/cdp" "$root/Hermes/include/jsi"
cp "$src/API/hermes/"*.h "$root/Hermes/include/hermes/"
cp "$src/public/hermes/Public/"*.h "$root/Hermes/include/hermes/Public/"
cp "$src/API/hermes/cdp/"*.h "$root/Hermes/include/hermes/cdp/"
cp "$src/API/jsi/jsi/"*.h "$root/Hermes/include/jsi/"
echo "Built Hermes at $output"
