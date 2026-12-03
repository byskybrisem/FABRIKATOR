#!/usr/bin/env python3
"""Üretilen .ipa'yı TestFlight'a göndermeden önce doğrular (sürüm, build no, commit, gerçek AdMob kimliği).

Kullanım: verify_ipa.py <build.json> <beklenen_commit>
Gizli değer yazdırılmaz; AdMob uygulama/birim kimlikleri herkese açık, repoda (eas.json) yazılıdır.
"""
import json, os, plistlib, re, subprocess, sys, tempfile, urllib.request, zipfile

GOOGLE_TEST_PUBLISHER = "ca-app-pub-3940256099942544"


def main() -> int:
    build = json.load(open(sys.argv[1], encoding="utf-8"))[0]
    want_commit = sys.argv[2].lower()
    app = json.load(open("app.json", encoding="utf-8"))["expo"]
    env = json.load(open("eas.json", encoding="utf-8"))["build"]["production"]["env"]
    url = build["artifacts"]["buildUrl"]
    path = os.path.join(tempfile.mkdtemp(), "app.ipa")
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req) as r, open(path, "wb") as f:
        while chunk := r.read(1 << 20):
            f.write(chunk)
    z = zipfile.ZipFile(path)
    names = z.namelist()
    base = next(n for n in names if re.fullmatch(r"Payload/[^/]+\.app/Info\.plist", n))[: -len("Info.plist")]
    info = plistlib.loads(z.read(base + "Info.plist"))
    cfg = json.loads(z.read(base + "EXConstants.bundle/app.config"))
    checks = []

    def check(name, ok, detail=""):
        checks.append(ok)
        print(("OK   " if ok else "HATA ") + name + (": " + str(detail) if detail != "" else ""))

    check("paket kimliği", info.get("CFBundleIdentifier") == app["ios"]["bundleIdentifier"], info.get("CFBundleIdentifier"))
    check("sürüm (CFBundleShortVersionString)", info.get("CFBundleShortVersionString") == app["version"], info.get("CFBundleShortVersionString"))
    check("build numarası (CFBundleVersion)", info.get("CFBundleVersion") == str(build["appBuildVersion"]), info.get("CFBundleVersion"))
    gad = info.get("GADApplicationIdentifier", "")
    check("AdMob uygulama kimliği gerçek", gad == env["ADMOB_IOS_APP_ID"] and not gad.startswith(GOOGLE_TEST_PUBLISHER), gad)
    got = (cfg.get("extra") or {}).get("build", {}).get("commit", "")
    check("commit paket içinde ve beklenenle aynı", got == want_commit, got[:7])
    check("EAS commit bilgisi", (build.get("gitCommitHash") or want_commit) == want_commit, (build.get("gitCommitHash") or "dönmedi")[:7])
    # Hermes paketinde gerçek ödüllü birim kimliği (bilgi amaçlı; bulunamazsa uyarı)
    unit = env["EXPO_PUBLIC_ADMOB_IOS_REWARDED"].encode()
    bundle = next((n for n in names if n.startswith(base) and n.endswith("main.jsbundle")), None)
    found = bundle is not None and unit in z.read(bundle)
    print(("OK   " if found else "UYARI ") + "gerçek ödüllü birim kimliği JS paketinde" + ("" if found else " bulunamadı (Hermes kodlaması olabilir)"))
    print("SONUÇ:", "DOĞRULANDI" if all(checks) else "BAŞARISIZ")
    return 0 if all(checks) else 1


if __name__ == "__main__":
    sys.exit(main())
