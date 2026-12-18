#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
root="$(pwd -P)"
swift build --package-path apps/macos -c release --arch arm64
bin=$(swift build --package-path apps/macos -c release --arch arm64 --show-bin-path)
app="$root/dist/VourContent.app"
contents="$app/Contents"
mkdir -p "$contents"/{MacOS,Resources}
resources="VourContent_VourContentApp.bundle"
install -m 644 "$bin/$resources/vourdev-logo.jpeg" "$contents/Resources/vourdev-logo.jpeg"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
cp scripts/build-app-icon.swift "$tmp/main.swift"
swiftc apps/macos/Sources/VourContentCore/Theme/VourArtwork.swift "$tmp/main.swift" -o "$tmp/build-icon"
"$tmp/build-icon" "$contents/Resources/vourdev-logo.jpeg" "$tmp/AppIcon.iconset"
iconutil -c icns "$tmp/AppIcon.iconset" -o "$contents/Resources/AppIcon.icns"
install -m 755 "$bin/VourContentApp" "$contents/MacOS/VourContentApp"
install -m 755 "$(command -v node)" "$contents/MacOS/node"
printf '%s\n' "$root" > "$contents/Resources/vcm-root.txt"
cat > "$contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>com.vour.content-management</string>
<key>CFBundleExecutable</key><string>VourContentApp</string>
<key>CFBundleName</key><string>VourContent</string>
<key>CFBundleIconFile</key><string>AppIcon.icns</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>CFBundleVersion</key><string>2</string>
<key>LSMinimumSystemVersion</key><string>15.0</string>
<key>NSHighResolutionCapable</key><true/>
<key>NSMicrophoneUsageDescription</key><string>Record voice clips for your video timeline.</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
plutil -insert VCMRoot -string "$root" "$contents/Info.plist"
plutil -insert VCMNodeBin -string "$(dirname "$(command -v npx)")" "$contents/Info.plist"
codesign --force --deep --sign - "$app"
codesign --verify --strict --deep "$app"
