#!/usr/bin/env bash
# Build both macOS slices on either CPU. Requires full Xcode 26 or newer.
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(cat VERSION)
[[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Invalid VERSION"; exit 1; }
work="$(mktemp -d)"
trap 'rm -r "$work"' EXIT
app="$work/Cat Cursor.app"
resources="$app/Contents/Resources"
mkdir -p "$resources" "$app/Contents/MacOS" dist
mcache="${CATCURSOR_MODULE_CACHE:-/tmp/catcursor-module-cache}"
mkdir -p "$mcache"
pids=()
for arch in arm64 x86_64; do
  mkdir -p "$mcache-$arch"
  xcrun swiftc -swift-version 6 -O -whole-module-optimization -parse-as-library \
    -module-cache-path "$mcache-$arch" \
    -target "$arch-apple-macos14.0" -module-name CatCursor \
    Sources/CatCursor/*/*.swift -o "$work/CatCursor-$arch" &
  pids+=($!)
done
for pid in "${pids[@]}"; do wait "$pid"; done
xcrun lipo -create "$work/CatCursor-arm64" "$work/CatCursor-x86_64" \
  -output "$app/Contents/MacOS/CatCursor"
if xcrun -f actool >/dev/null 2>&1; then
  xcrun actool Assets/CatCursor.icon --compile "$resources" --app-icon CatCursor \
    --platform macosx --target-device mac --minimum-deployment-target 14.0 \
    --output-partial-info-plist "$work/asset-info.plist" --output-format human-readable-text
else
  iconset="$work/CatCursor.iconset"
  mkdir -p "$iconset"
  for s in 16 32 128 256 512; do
    sips -z "$s" "$s" docs/images/icon.png --out "$iconset/icon_${s}x${s}.png" >/dev/null
    s2=$((s * 2))
    sips -z "$s2" "$s2" docs/images/icon.png --out "$iconset/icon_${s}x${s}@2x.png" >/dev/null
  done
  if ! iconutil -c icns "$iconset" -o "$resources/CatCursor.icns" 2>/dev/null; then
    python3 - "$iconset" "$resources/CatCursor.icns" <<'PY'
import pathlib, struct, sys
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
chunks = []
for code, name in [(b'icp4','icon_16x16.png'),(b'ic11','icon_16x16@2x.png'),(b'ic12','icon_32x32@2x.png'),
                   (b'ic07','icon_128x128.png'),(b'ic08','icon_256x256.png'),(b'ic09','icon_512x512.png'),(b'ic10','icon_512x512@2x.png')]:
    data = (src / name).read_bytes()
    chunks.append(code + struct.pack('>I', 8 + len(data)) + data)
body = b''.join(chunks)
out.write_bytes(b'icns' + struct.pack('>I', 8 + len(body)) + body)
PY
  fi
fi
cp -R Assets/*.lproj "$resources/"
cp Resources/overlay.html Resources/{overlay,critters,menagerie,companions,habits,trails}.js "$resources/"
(cd ThirdParty/CatCursor && shasum -a 256 -c SHA256SUMS)
cp ThirdParty/CatCursor/{pose,rig,clips,controller}.js "$resources/"
cp Resources/Portraits/{black,orange}.png "$resources/"
cp THIRD_PARTY_NOTICES.md "$resources/"
cp LICENSE "$resources/LICENSE.txt"
cat > "$app/Contents/Info.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleDevelopmentRegion</key><string>en</string>
  <key>CFBundleExecutable</key><string>CatCursor</string>
  <key>CFBundleIdentifier</key><string>io.github.0xlau.CatCursor</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundleName</key><string>Cat Cursor</string>
  <key>CFBundleDisplayName</key><string>Cat Cursor</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleIconName</key><string>CatCursor</string>
  <key>CFBundleIconFile</key><string>CatCursor</string>
  <key>CFBundleShortVersionString</key><string>$version</string>
  <key>CFBundleVersion</key><string>$version</string>
  <key>LSMinimumSystemVersion</key><string>14.0</string>
  <key>LSUIElement</key><true/>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSHumanReadableCopyright</key><string>© 2026 Cat Cursor contributors</string>
</dict></plist>
PLIST
plutil -lint "$app/Contents/Info.plist" "$resources"/*.lproj/Localizable.strings
case "${SIGN_MODE:-development}" in
  development) codesign --force --sign - --timestamp=none "$app" ;;
  personal)
    identity='Developer ID Application: PEIQIANG LIU (ZK7D6M3F8L)'
    flags=(--force --options runtime --timestamp --sign "$identity")
    if [[ -n "${SIGNING_KEYCHAIN:-}" ]]; then flags+=(--keychain "$SIGNING_KEYCHAIN"); fi
    codesign "${flags[@]}" "$app"
    scripts/verify-identity.sh "$app"
    ;;
  *) echo "Unsupported signing mode" >&2; exit 1 ;;
esac
scripts/verify.sh "$app"
if [[ -e 'dist/Cat Cursor.app' ]]; then
  mv 'dist/Cat Cursor.app' "$work/previous.app"
fi
mv "$app" dist/
echo "Built dist/Cat Cursor.app ($version)"
