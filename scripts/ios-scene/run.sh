#!/usr/bin/env bash
# iOS simülatörde Release derleme (imzasız), kurulum ve 3B sahne akışı.
set -euo pipefail
OUT="${OUT:-qa/ios-scene}"
mkdir -p "$OUT"
# Hedef aygıt: mevcut en yeni iOS çalışma zamanındaki ilk iPhone (model adına bağlı değil).
device=$(xcrun simctl list devices available -j | python3 -c '
import json,sys
d=json.load(sys.stdin)["devices"]
for rt in sorted((k for k in d if ".iOS-" in k), reverse=True):
    for dev in d[rt]:
        if dev["name"].startswith("iPhone"):
            print(dev["udid"]); sys.exit(0)
sys.exit("iPhone simülatörü yok")')
xcrun simctl boot "$device" || true
xcrun simctl bootstatus "$device" -b
# Arayüz dili cihaz diline uyar (i18n); akış ve OCR denetimi Türkçe metinlere dayanır: simülatörü Türkçeye sabitle.
xcrun simctl spawn "$device" defaults write -g AppleLanguages -array tr
xcrun simctl spawn "$device" defaults write -g AppleLocale -string tr_TR
xcrun simctl shutdown "$device"
xcrun simctl boot "$device"
xcrun simctl bootstatus "$device" -b
# Genel simülatör hedefiyle derle: belirli model adı gerekmez.
xcodebuild -workspace ios/FABRIKATOR.xcworkspace -scheme FABRIKATOR -configuration Release \
  -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$RUNNER_TEMP/fab-build" CODE_SIGNING_ALLOWED=NO build > "$RUNNER_TEMP/xcode.log" \
  || { grep -E "error:|warning: .*expo-gl" "$RUNNER_TEMP/xcode.log" | head -40; tail -60 "$RUNNER_TEMP/xcode.log"; exit 1; }
grep -c "EXGL\|ExpoGL" "$RUNNER_TEMP/xcode.log" || true
app="$RUNNER_TEMP/fab-build/Build/Products/Release-iphonesimulator/FABRIKATOR.app"
test -d "$app/Frameworks" || ls "$app"
xcrun simctl install "$device" "$app"
xcrun simctl status_bar "$device" override --time '9:41' --batteryState charged --batteryLevel 100 || true
logs="$RUNNER_TEMP/maestro"
mkdir -p "$logs"
set +e
# Önce ilk dakika kabul akışı (rehber açık, kaydırmasız), sonra tam oyuncu akışı; ikisi de temiz kayıtla başlar.
maestro --device "$device" test --test-output-dir "$logs/ilk" scripts/ios-scene/ilk-dakika.yaml
first=$?
maestro --device "$device" test --test-output-dir "$logs" scripts/ios-scene/fabrikam.yaml
status=$?
[ "$first" -eq 0 ] || status=$first
set -e
find "$logs" -name '*.png' -exec cp {} "$OUT/" \;
# Ekran görüntüsünü kanıt saymadan önce gerçekten çizilen metni denetle (PR #11 OCR denetimi).
if [ "$status" -eq 0 ]; then
  swiftc scripts/ios/check-screen.swift -o "$RUNNER_TEMP/fab-ocr"
  for pair in "ilk-1-baslat:İlk üretimi başlat" "ilk-1-baslat:Rehber 1/10" "ilk-3-sat:Kasaya" "ilk-4-satildi:Parti kârı" "fabrika-running:Üretimde" "ayarlar-ses:Oyun müziği" "sanayi:Dokuma" "borsa:Yatırımlarım" "luks-4-koleksiyon:Koleksiyonum"; do
    "$RUNNER_TEMP/fab-ocr" "$OUT/${pair%%:*}.png" "${pair#*:}" || status=1
  done
fi
xcrun simctl spawn "$device" log show --last 5m --style compact \
  --predicate 'process == "FABRIKATOR" AND (messageType == error OR eventMessage CONTAINS[c] "gl")' \
  > "$OUT/device-log.txt" 2>/dev/null || true
tail -40 "$OUT/device-log.txt" || true
ls -la "$OUT"
exit $status
