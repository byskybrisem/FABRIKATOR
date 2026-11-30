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
# Walk the same menus as a player. Opening a URL from outside the app
# invokes an iOS confirmation sheet on a fresh simulator.
mkdir -p qa/ios
maestro_output=$(mktemp -d "$RUNNER_TEMP/fab-maestro.XXXXXX")
maestro --device "$device" test --test-output-dir "$maestro_output" scripts/ios/navigation.yaml
swiftc scripts/ios/check-screen.swift -o "$RUNNER_TEMP/fab-ocr"
verify_screen() {
  local file="qa/ios/$1.png"
  local screenshot
  screenshot=$(find "$maestro_output" -type f -name "$1.png")
  if [[ ! -f "$screenshot" ]]; then
    echo "Expected one Maestro screenshot named $1.png" >&2
    return 1
  fi
  cp "$screenshot" "$file"
  "$RUNNER_TEMP/fab-ocr" "$file" "$2"
  sips -g pixelWidth -g pixelHeight "$file"
}
verify_screen atolye 'Ana Panel'
verify_screen sanayi 'Dokuma'
verify_screen borsa 'Portföy'
