#!/usr/bin/env python3
"""EAS iOS build'inin gerçekten beklenen sürümde olduğunu doğrular.

Kullanım: verify_ios_build.py <build.json> <beklenen_sürüm> [beklenen_bundle_id]
build.json: `eas build --json` (dizi) ya da `eas build:view <id> --json` (nesne) çıktısı.
1) EAS meta verisi: durum FINISHED, platform IOS, appVersion == beklenen.
2) Asıl kanıt: .ipa indirilir, Payload/*.app/Info.plist içindeki
   CFBundleShortVersionString == beklenen ve CFBundleIdentifier == bundle id.
Başarısızlıkta 1 ile çıkar. Başarıda build kimliğini GITHUB_OUTPUT'a (build_id) yazar.
"""
import json, os, plistlib, sys, tempfile, urllib.request, zipfile

if len(sys.argv) < 3:
    sys.exit("kullanım: verify_ios_build.py <build.json> <beklenen_sürüm> [bundle_id]")
path, expected = sys.argv[1], sys.argv[2]
bundle = sys.argv[3] if len(sys.argv) > 3 else "com.fabrikator.oyun"


def fail(msg):
    print(f"::error::{msg}")
    sys.exit(1)


data = json.load(open(path))
if isinstance(data, list):
    if len(data) != 1:
        fail(f"Tek build bekleniyordu, {len(data)} geldi")
    data = data[0]

bid = data.get("id")
print(f"Build {bid}: durum={data.get('status')} platform={data.get('platform')} "
      f"appVersion={data.get('appVersion')} buildNumber={data.get('appBuildVersion')} "
      f"profil={data.get('buildProfile')}")
if data.get("status") != "FINISHED":
    fail(f"Build bitmedi: {data.get('status')}")
if data.get("platform") != "IOS":
    fail(f"iOS build değil: {data.get('platform')}")
if data.get("appVersion") != expected:
    fail(f"EAS appVersion {data.get('appVersion')!r}, beklenen {expected!r}")

url = (data.get("artifacts") or {}).get("buildUrl")
if not url:
    fail("buildUrl yok; .ipa doğrulanamadı")

with tempfile.TemporaryDirectory() as tmp:
    ipa = os.path.join(tmp, "app.ipa")
    req = urllib.request.Request(url, headers={"User-Agent": "curl/8.5.0", "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=300) as r, open(ipa, "wb") as f:
        while chunk := r.read(1 << 20):
            f.write(chunk)
    with zipfile.ZipFile(ipa) as z:
        names = [n for n in z.namelist() if n.startswith("Payload/") and n.endswith(".app/Info.plist")
                 and n.count("/") == 2]
        if len(names) != 1:
            fail(f"Ana Info.plist bulunamadı: {names}")
        info = plistlib.loads(z.read(names[0]))

short, build_no, bid_plist = (info.get(k) for k in ("CFBundleShortVersionString", "CFBundleVersion", "CFBundleIdentifier"))
print(f".ipa Info.plist: CFBundleShortVersionString={short} CFBundleVersion={build_no} CFBundleIdentifier={bid_plist}")
if short != expected:
    fail(f".ipa içindeki sürüm {short!r}, beklenen {expected!r}")
if bid_plist != bundle:
    fail(f".ipa bundle id {bid_plist!r}, beklenen {bundle!r}")
if str(build_no) != str(data.get("appBuildVersion")):
    fail(f"Build numarası uyuşmuyor: .ipa {build_no!r} / EAS {data.get('appBuildVersion')!r}")

print(f"DOĞRULANDI: {bundle} {short} ({build_no}), build {bid}")
if os.environ.get("GITHUB_OUTPUT"):
    with open(os.environ["GITHUB_OUTPUT"], "a") as f:
        f.write(f"build_id={bid}\nbuild_number={build_no}\n")
if os.environ.get("GITHUB_STEP_SUMMARY"):
    with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
        f.write(f"### iOS build doğrulandı\n- Sürüm: **{short}** ({build_no})\n- Build kimliği: `{bid}`\n")
