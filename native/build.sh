#!/bin/sh
# Builds the Touch ID helper as one universal binary for both DMG architectures.
set -e
cd "$(dirname "$0")"
mkdir -p build
for arch in arm64 x86_64; do
  swiftc -O -target "$arch-apple-macos13" touchid.swift -o "build/touchid-$arch"
done
lipo -create build/touchid-arm64 build/touchid-x86_64 -output build/zarubka-touchid
rm build/touchid-arm64 build/touchid-x86_64
