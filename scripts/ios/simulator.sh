#!/usr/bin/env bash
set -euo pipefail

device=$(xcrun simctl list devices available -j | python3 -c '
import json,sys
devices=json.load(sys.stdin)["devices"]
for runtime in sorted((k for k in devices if ".iOS-" in k), reverse=True):
    for model in ("iPhone 17 Pro Max","iPhone 16 Pro Max"):
        for device in devices[runtime]:
            if device["name"] == model:
                print(device["udid"])
                sys.exit(0)
sys.exit("6.9-inch simulator unavailable")')
xcrun simctl boot "$device" || xcrun simctl list devices booted | grep -F "$device"
xcrun simctl bootstatus "$device" -b
xcodebuild -workspace ios/FABRIKATOR.xcworkspace -scheme FABRIKATOR -configuration Release \
  -destination "platform=iOS Simulator,id=$device" -derivedDataPath "$RUNNER_TEMP/fab-build" \
  CODE_SIGNING_ALLOWED=NO build > "$RUNNER_TEMP/fab-xcode.log" || { tail -100 "$RUNNER_TEMP/fab-xcode.log"; exit 1; }
xcrun simctl install "$device" "$RUNNER_TEMP/fab-build/Build/Products/Release-iphonesimulator/FABRIKATOR.app"
xcrun simctl status_bar "$device" override --time '9:41' --batteryState charged --batteryLevel 100
xcrun simctl launch "$device" com.fabrikator.oyun
swiftc scripts/ios/check-screen.swift -o "$RUNNER_TEMP/fab-ocr"
mkdir -p qa/ios
capture() {
  local file="qa/ios/$1.png" label="$2"
  for attempt in {1..15}; do
    xcrun simctl io "$device" screenshot "$file"
    if "$RUNNER_TEMP/fab-ocr" "$file" "$label"; then
      sips -g pixelWidth -g pixelHeight "$file"
      return 0
    fi
    sleep 2
  done
  return 1
}
capture atölye 'Mobilya'
xcrun simctl openurl "$device" 'fabrikator://sanayi'
capture sanayi 'Dokuma'
xcrun simctl openurl "$device" 'fabrikator://borsa'
capture borsa 'Portföy'
