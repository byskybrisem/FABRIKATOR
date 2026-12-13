#!/usr/bin/env python3
"""iOS dağıtım imzası: Apple ve EAS kimliklerini inceler ve ASTROKARGO'a mevcut bir sertifikayı bağlar.

  python3 scripts/ios_signing.py inspect   salt okunur rapor
  python3 scripts/ios_signing.py ensure    build öncesi: ASTROKARGO App Store kimliği hazır değilse
                                            EAS'te özel anahtarı saklı, Apple'da geçerli bir sertifikayı bağlar

ensure ASLA sertifika üretmez ve ASLA iptal etmez. Kullanılabilir sertifika yoksa durur ve iptal adayını raporlar.
Başka projelerin (ör. PAYTIME) EAS build kimliklerine ve Apple profillerine dokunmaz; yalnız ASTROKARGO bundle'ı için
yeni bir App Store profili oluşturur. Mutasyonlar eas-cli 28.1.1'in kendi kullandıklarıyla aynıdır.

Inspect: Apple (App Store Connect API) ve EAS (GraphQL, EXPO_TOKEN) üzerinden yalnız meta veri okur:
sertifika kimliği, adı, seri numarası, son kullanma tarihi, bağlı bundle'lar. Sertifika içeriği,
p12, parola ve anahtar istenmez ve yazdırılmaz. Hiçbir sertifika/profil oluşturmaz, değiştirmez, iptal etmez.

Neden: EAS CLI (28.x) non-interactive build'de yalnız projeye atanmış dağıtım sertifikasını kullanır;
atanmış sertifika yoksa `MissingCredentialsNonInteractiveError` verir, hesaptaki sertifikayı kendisi bağlamaz
ve yeni sertifika üretmez (eas-cli build/credentials/ios/actions/SetUpDistributionCertificate.js).
"""
import base64, json, os, re, subprocess, sys, time, urllib.error, urllib.request
from datetime import datetime, timezone

ASC_BASE = "https://api.appstoreconnect.apple.com"
EAS_GRAPHQL = "https://api.expo.dev/graphql"
MAIN_BUNDLE_ID = "com.lvstedy.astrokargo"
BUNDLE_ID = os.environ.get("BUNDLE_ID", MAIN_BUNDLE_ID)  # widget eklentisi için: com.lvstedy.astrokargo.widget
EXPO_ACCOUNT = os.environ.get("EXPO_ACCOUNT", "lvstedy")
EXPO_PROJECT = os.environ.get("EXPO_PROJECT", "@lvstedy/astrokargo")
DIST_TYPES = ("IOS_DISTRIBUTION", "DISTRIBUTION")


def fail(msg):
    print(f"::error::{msg}")
    sys.exit(1)


# ---------- App Store Connect ----------
def asc_token():
    import jwt  # PyJWT[crypto]
    now = int(time.time())
    with open(os.environ["EXPO_ASC_API_KEY_PATH"]) as f:
        key = f.read()
    return jwt.encode({"iss": os.environ["EXPO_ASC_ISSUER_ID"], "iat": now, "exp": now + 900, "aud": "appstoreconnect-v1"},
                      key, algorithm="ES256", headers={"kid": os.environ["EXPO_ASC_KEY_ID"], "typ": "JWT"})


def asc_get(path):
    out, included, url = [], [], ASC_BASE + path
    while url:
        req = urllib.request.Request(url, headers={"Authorization": "Bearer " + asc_token()})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                body = json.loads(r.read())
        except urllib.error.HTTPError as e:
            fail(f"Apple API GET {path.split('?')[0]} -> HTTP {e.code}")
        out += body.get("data", [])
        included += body.get("included", [])
        url = body.get("links", {}).get("next")
    return out, included


def serial(s):
    return (s or "").upper().lstrip("0")


def apple_state():
    certs, _ = asc_get("/v1/certificates?limit=200&fields[certificates]=name,displayName,certificateType,serialNumber,expirationDate")
    certs = [c for c in certs if c["attributes"]["certificateType"] in DIST_TYPES]
    profiles, included = asc_get("/v1/profiles?limit=200&include=bundleId,certificates"
                                 "&fields[profiles]=name,profileType,profileState,expirationDate,bundleId,certificates"
                                 "&fields[bundleIds]=identifier&fields[certificates]=serialNumber&limit[certificates]=50")
    bundle = {i["id"]: i["attributes"]["identifier"] for i in included if i["type"] == "bundleIds"}
    links = {}  # sertifika id -> {bundle: [profil durumları]}
    for p in profiles:
        b = bundle.get(((p.get("relationships", {}).get("bundleId") or {}).get("data") or {}).get("id"), "?")
        for c in (p.get("relationships", {}).get("certificates") or {}).get("data") or []:
            links.setdefault(c["id"], {}).setdefault(b, []).append(
                f'{p["attributes"]["profileType"]}/{p["attributes"]["profileState"]}')
    return certs, links


# ---------- EAS ----------
def eas(query, variables):
    token = os.environ.get("EXPO_TOKEN")
    if not token:
        fail("EXPO_TOKEN yok")
    req = urllib.request.Request(EAS_GRAPHQL, method="POST",
                                 data=json.dumps({"query": query, "variables": variables}).encode(),
                                 headers={"Authorization": "Bearer " + token, "Content-Type": "application/json",
                                          "User-Agent": "fabrikator-ci"})  # varsayılan Python UA Cloudflare 1010 ile engellenir
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            body = json.loads(r.read())
    except urllib.error.HTTPError as e:
        fail(f"EAS GraphQL -> HTTP {e.code}")
    if body.get("errors"):
        fail("EAS GraphQL hata: " + "; ".join(e.get("message", "?") for e in body["errors"])[:500])
    return body["data"]


EAS_CERTS = """
query($accountName: String!, $after: String) {
  account { byName(accountName: $accountName) {
    appleDistributionCertificatesPaginated(first: 50, after: $after) {
      edges { node {
        id serialNumber developerPortalIdentifier validityNotAfter
        appleTeam { id }
        iosAppBuildCredentialsList {
          iosDistributionType
          iosAppCredentials { app { fullName } appleAppIdentifier { bundleIdentifier } }
        }
      } }
      pageInfo { hasNextPage endCursor }
    }
  } }
}"""

EAS_APP = """
query($fullName: String!) {
  app { byFullName(fullName: $fullName) {
    id
    iosAppCredentials {
      id
      appleAppIdentifier { bundleIdentifier }
      iosAppBuildCredentialsList {
        id iosDistributionType
        distributionCertificate { id serialNumber }
        provisioningProfile { id developerPortalIdentifier }
      }
    }
  } }
}"""


def eas_state():
    certs, after = [], None
    while True:
        page = eas(EAS_CERTS, {"accountName": EXPO_ACCOUNT, "after": after})["account"]["byName"]["appleDistributionCertificatesPaginated"]
        certs += [e["node"] for e in page["edges"]]
        if not page["pageInfo"]["hasNextPage"]:
            break
        after = page["pageInfo"]["endCursor"]
    app = eas(EAS_APP, {"fullName": EXPO_PROJECT})["app"]["byFullName"]
    return certs, app


# ---------- p12 biçimi (macOS uyumu) ----------
# EAS build makinesi p12'yi macOS `security import` ile anahtarlığa alır. OpenSSL 3 varsayılanı (PBES2/AES + SHA-256 MAC)
# macOS'ta "could not verify the PKCS#12 MAC" hatası verir. Uyumlu biçim: SHA-1 MAC, PBE-SHA1-3DES.
# p12 ve parolası yalnız bellekte işlenir; diske ve günlüğe yazılmaz (parola ortam değişkeniyle openssl'e geçer).
EAS_CERT_SECRET = """
query($id: ID!) { appleDistributionCertificate { byId(id: $id) {
  id serialNumber developerPortalIdentifier certificateP12 certificatePassword appleTeam { id }
} } }"""

CREATE_DIST_CERT = """
mutation($i: AppleDistributionCertificateInput!, $a: ID!) { appleDistributionCertificate {
  createAppleDistributionCertificate(appleDistributionCertificateInput: $i, accountId: $a) { id serialNumber }
} }"""


def _openssl(args, data, password, pass_fds=()):
    env = dict(os.environ, P12PASS=password or "")
    r = subprocess.run(["openssl", "pkcs12", "-legacy", *args], input=data, capture_output=True, env=env, pass_fds=pass_fds)
    if r.returncode != 0:
        fail("openssl pkcs12 başarısız (ayrıntı yazdırılmadı)")
    return r


def p12_info(der, password):
    """(macOS uyumlu mu, kısa biçim açıklaması). Yalnız algoritma adları döner."""
    err = _openssl(["-info", "-noout", "-passin", "env:P12PASS"], der, password).stderr.decode(errors="replace")
    mac = re.search(r"MAC:\s*([A-Za-z0-9-]+)", err)
    mac = mac.group(1).lower() if mac else "?"
    modern = "PBES2" in err or "AES" in err.upper()
    return (mac == "sha1" and not modern), f"MAC {mac}, {'PBES2/AES' if modern else 'PBE-SHA1'}"


def p12_legacy(der, password):
    pem = _openssl(["-nodes", "-passin", "env:P12PASS"], der, password).stdout
    key = b"".join(m.group(0) for m in re.finditer(rb"-----BEGIN ([A-Z ]*PRIVATE KEY)-----.*?-----END \1-----\n?", pem, re.S))
    certs = b"".join(m.group(0) for m in re.finditer(rb"-----BEGIN CERTIFICATE-----.*?-----END CERTIFICATE-----\n?", pem, re.S))
    del pem
    if not key or not certs:
        fail("p12 içinde anahtar veya sertifika yok")
    # -export girdiyi iki kez okur; anahtar ayrı bir boru (pipe) üzerinden verilir, diske yazılmaz.
    r, w = os.pipe()
    try:
        os.write(w, key)
        os.close(w)
        return _openssl(["-export", "-in", "/dev/stdin", "-inkey", f"/dev/fd/{r}", "-passout", "env:P12PASS", "-macalg", "sha1",
                         "-keypbe", "PBE-SHA1-3DES", "-certpbe", "PBE-SHA1-3DES"], certs, password, pass_fds=(r,)).stdout
    finally:
        os.close(r)


def macos_compatible_cert(cert_id, account_id):
    """Kaydın p12'si macOS'ta açılabiliyorsa aynı kaydı; değilse aynı sertifika+anahtarın uyumlu kopyasını
    yeni EAS kaydı olarak döner. Apple'da sertifika üretilmez; eski kayıt silinmez/değişmez."""
    rec = eas(EAS_CERT_SECRET, {"id": cert_id})["appleDistributionCertificate"]["byId"]
    der = base64.b64decode(rec["certificateP12"])
    ok, desc = p12_info(der, rec["certificatePassword"])
    if ok:
        return cert_id, f"p12 biçimi macOS uyumlu ({desc})"
    new = p12_legacy(der, rec["certificatePassword"])
    ok2, desc2 = p12_info(new, rec["certificatePassword"])
    if not ok2:
        fail("p12 uyumlu biçime çevrilemedi")
    created = eas(CREATE_DIST_CERT, {"i": {
        "certP12": base64.b64encode(new).decode(), "certPassword": rec["certificatePassword"],
        "developerPortalIdentifier": rec["developerPortalIdentifier"], "appleTeamId": (rec.get("appleTeam") or {}).get("id")},
        "a": account_id})["appleDistributionCertificate"]["createAppleDistributionCertificate"]
    if serial(created["serialNumber"]) != serial(rec["serialNumber"]):
        fail("Uyumlu kopyanın seri numarası eşleşmiyor")
    del der, new
    return created["id"], f"p12 biçimi macOS uyumsuzdu ({desc}); aynı sertifika ve anahtar {desc2} biçimiyle yeni EAS kaydına alındı (Apple'da yeni sertifika yok)"


# ---------- rapor ----------
def summary(lines):
    text = "\n".join(lines) + "\n"
    print(text)
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a") as f:
            f.write(text)


def inspect():
    now = datetime.now(timezone.utc)
    apple, links = apple_state()
    eas_certs, app = eas_state()
    on_eas = {serial(c["serialNumber"]): c for c in eas_certs}
    lines = ["### Apple dağıtım sertifikaları", "",
             "| Apple ID | tür | son kullanma | seri | EAS'te anahtar | bağlı profiller (bundle: tür/durum) |", "|---|---|---|---|---|---|"]
    for c in sorted(apple, key=lambda c: c["attributes"]["expirationDate"]):
        a = c["attributes"]
        e = on_eas.get(serial(a["serialNumber"]))
        apps = "; ".join(f"{b}: {', '.join(v)}" for b, v in links.get(c["id"], {}).items()) or "yok"
        lines.append(f'| {c["id"]} | {a.get("certificateType")} | {a["expirationDate"][:10]} | {a["serialNumber"]} | '
                     f'{"var" if e else "yok"} | {apps} |')
    lines += ["", f"Apple'da dağıtım sertifikası: {len(apple)}", "", "### EAS hesabındaki dağıtım sertifikaları", "",
              "| EAS ID | seri | son kullanma | Apple'da geçerli | bağlı projeler |", "|---|---|---|---|---|"]
    apple_serials = {serial(c["attributes"]["serialNumber"]) for c in apple
                     if datetime.fromisoformat(c["attributes"]["expirationDate"].replace("Z", "+00:00")) > now}
    for c in eas_certs:
        used = "; ".join(sorted({f'{b["iosAppCredentials"]["app"]["fullName"]} ({b["iosAppCredentials"]["appleAppIdentifier"]["bundleIdentifier"]}, {b["iosDistributionType"]})'
                                 for b in c["iosAppBuildCredentialsList"]})) or "yok"
        lines.append(f'| {c["id"]} | {c["serialNumber"]} | {c["validityNotAfter"][:10]} | '
                     f'{"evet" if serial(c["serialNumber"]) in apple_serials else "hayır"} | {used} |')
    lines += ["", f"### {EXPO_PROJECT} build kimlikleri", ""]
    creds = [ac for ac in (app or {}).get("iosAppCredentials", []) if ac["appleAppIdentifier"]["bundleIdentifier"] == BUNDLE_ID]
    if not creds or not any(ac["iosAppBuildCredentialsList"] for ac in creds):
        lines.append("Atanmış build kimliği yok (non-interactive build `MissingCredentialsNonInteractiveError` verir).")
    for ac in creds:
        for b in ac["iosAppBuildCredentialsList"]:
            dc, pp = b.get("distributionCertificate"), b.get("provisioningProfile")
            lines.append(f'- {b["iosDistributionType"]}: sertifika {dc["serialNumber"] if dc else "yok"}'
                         f'{" (Apple’da geçerli)" if dc and serial(dc["serialNumber"]) in apple_serials else ""}, '
                         f'profil {pp["developerPortalIdentifier"] if pp else "yok"}')
            if dc:  # salt okunur: p12 yalnız bellekte açılır, yalnız algoritma adı yazılır
                rec = eas(EAS_CERT_SECRET, {"id": dc["id"]})["appleDistributionCertificate"]["byId"]
                ok, desc = p12_info(base64.b64decode(rec["certificateP12"]), rec["certificatePassword"])
                lines.append(f'  - p12 biçimi: {desc} → {"macOS uyumlu" if ok else "macOS uyumsuz (ensure uyumlu kopya kaydı açar)"}')
    summary(lines)


# ---------- ensure (bağlama) ----------
EAS_ACCOUNT = """query($n: String!, $b: String!) { account { byName(accountName: $n) { id appleAppIdentifiers(bundleIdentifier: $b) { id } } } }"""
CREATE_APP_ID = """mutation($i: AppleAppIdentifierInput!, $a: ID!) { appleAppIdentifier { createAppleAppIdentifier(appleAppIdentifierInput: $i, accountId: $a) { id } } }"""
CREATE_APP_CREDS = """mutation($i: IosAppCredentialsInput!, $app: ID!, $aid: ID!) { iosAppCredentials { createIosAppCredentials(iosAppCredentialsInput: $i, appId: $app, appleAppIdentifierId: $aid) { id } } }"""
CREATE_PROFILE = """mutation($i: AppleProvisioningProfileInput!, $a: ID!, $aid: ID!) { appleProvisioningProfile { createAppleProvisioningProfile(appleProvisioningProfileInput: $i, accountId: $a, appleAppIdentifierId: $aid) { id } } }"""
CREATE_BUILD_CREDS = """mutation($i: IosAppBuildCredentialsInput!, $c: ID!) { iosAppBuildCredentials { createIosAppBuildCredentials(iosAppBuildCredentialsInput: $i, iosAppCredentialsId: $c) { id } } }"""
SET_CERT = """mutation($id: ID!, $d: ID!) { iosAppBuildCredentials { setDistributionCertificate(id: $id, distributionCertificateId: $d) { id } } }"""
SET_PROFILE = """mutation($id: ID!, $p: ID!) { iosAppBuildCredentials { setProvisioningProfile(id: $id, provisioningProfileId: $p) { id } } }"""


def asc_post(path, body):
    req = urllib.request.Request(ASC_BASE + path, method="POST", data=json.dumps(body).encode(),
                                 headers={"Authorization": "Bearer " + asc_token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        fail(f"Apple API POST {path} -> HTTP {e.code}: {' '.join(e.read().decode().split())[:300]}")


def app_store_creds(app, bundle_id=None):
    bundle_id = bundle_id or BUNDLE_ID
    for ac in (app or {}).get("iosAppCredentials", []):
        if ac["appleAppIdentifier"]["bundleIdentifier"] == bundle_id:
            for b in ac["iosAppBuildCredentialsList"]:
                if b["iosDistributionType"] == "APP_STORE":
                    return ac, b
            return ac, None
    return None, None


def revoke_hint(apple, links, on_eas):
    """İptal adayı: EAS'te anahtarı olmayan, başka bundle'a bağlı olmayan en eski sertifika (iptal ETMEZ)."""
    cands = [c for c in sorted(apple, key=lambda c: c["attributes"]["expirationDate"])
             if serial(c["attributes"]["serialNumber"]) not in on_eas
             and set(links.get(c["id"], {})) <= {BUNDLE_ID}]
    if not cands:
        return "Güvenli iptal adayı bulunamadı (hepsi başka uygulamalara bağlı ya da EAS'te anahtarlı)."
    c = cands[0]
    return (f"İptal önerisi (kullanıcı onayıyla, elle): Apple ID {c['id']}, son kullanma {c['attributes']['expirationDate'][:10]}, "
            f"bağlı: {', '.join(links.get(c['id'], {})) or 'hiçbir profil'}; özel anahtarı hiçbir yerde yok.")


def ensure():
    now = datetime.now(timezone.utc)
    apple, links = apple_state()
    valid = {serial(c["attributes"]["serialNumber"]): c for c in apple
             if datetime.fromisoformat(c["attributes"]["expirationDate"].replace("Z", "+00:00")) > now}
    eas_certs, app = eas_state()
    if not app:
        fail(f"EAS projesi bulunamadı: {EXPO_PROJECT}")
    ac, bc = app_store_creds(app)
    dc = (bc or {}).get("distributionCertificate")
    if bc and dc and serial(dc["serialNumber"]) in valid and bc.get("provisioningProfile"):
        acct = eas(EAS_ACCOUNT, {"n": EXPO_ACCOUNT, "b": BUNDLE_ID})["account"]["byName"]
        cid, note = macos_compatible_cert(dc["id"], acct["id"])
        if cid != dc["id"]:
            eas(SET_CERT, {"id": bc["id"], "d": cid})  # yalnız ASTROKARGO build kimliği; profil aynı Apple sertifikasına bağlı kalır
            verify_bound(cid)
        summary([f"İmza hazır: {EXPO_PROJECT} App Store kimliği Apple sertifikası {valid[serial(dc['serialNumber'])]['id']} ile bağlı. {note}. "
                 "Apple'da yeni sertifika üretilmedi, iptal yok."])
        return
    usable = [c for c in eas_certs if serial(c["serialNumber"]) in valid]
    if not usable:
        on_eas = {serial(c["serialNumber"]) for c in eas_certs}
        summary(["### İmza durdu: kullanılabilir sertifika yok",
                 "EAS'te özel anahtarı saklı ve Apple'da geçerli dağıtım sertifikası yok; yeni sertifika üretilmez, hiçbir şey iptal edilmez.",
                 revoke_hint(apple, links, on_eas)])
        sys.exit(1)
    # Başka projeye bağlı olmayan kayıt önce (PAYTIME kaydına referans eklenmez), sonra en geç biten.
    usable.sort(key=lambda c: c["validityNotAfter"], reverse=True)
    usable.sort(key=lambda c: bool(c["iosAppBuildCredentialsList"]))
    cert = usable[0]
    if BUNDLE_ID != MAIN_BUNDLE_ID:  # eklenti, ana uygulamayla aynı dağıtım sertifikasıyla imzalanır
        _, mbc = app_store_creds(app, MAIN_BUNDLE_ID)
        mdc = (mbc or {}).get("distributionCertificate") or {}
        cert = next((c for c in usable if c["id"] == mdc.get("id")), None) or \
            next((c for c in usable if serial(c["serialNumber"]) == serial(mdc.get("serialNumber") or "")), cert)
    apple_cert = valid[serial(cert["serialNumber"])]
    team = (cert.get("appleTeam") or {}).get("id")
    acct = eas(EAS_ACCOUNT, {"n": EXPO_ACCOUNT, "b": BUNDLE_ID})["account"]["byName"]
    aid = (acct["appleAppIdentifiers"] or [{}])[0].get("id")
    if not aid:
        aid = eas(CREATE_APP_ID, {"i": {"bundleIdentifier": BUNDLE_ID, "appleTeamId": team}, "a": acct["id"]})["appleAppIdentifier"]["createAppleAppIdentifier"]["id"]
    if not ac:
        ac = {"id": eas(CREATE_APP_CREDS, {"i": {"appleTeamId": team}, "app": app["id"], "aid": aid})["iosAppCredentials"]["createIosAppCredentials"]["id"]}
    # Apple: yalnız ASTROKARGO bundle'ı için, seçilen sertifikayla yeni App Store profili.
    bundles, _ = asc_get(f"/v1/bundleIds?filter[identifier]={BUNDLE_ID}&limit=200")
    bundle = next((b for b in bundles if b["attributes"]["identifier"] == BUNDLE_ID), None)
    if not bundle:  # yeni uygulama: bundle kimliğini Apple'da kaydet (yalnız ekleme; başka hiçbir şeye dokunmaz)
        bundle = asc_post("/v1/bundleIds", {"data": {"type": "bundleIds",
            "attributes": {"identifier": BUNDLE_ID, "name": "Astro Kargo" if BUNDLE_ID == MAIN_BUNDLE_ID else "Astro Kargo Ext", "platform": "IOS"}}})["data"]
    prof = asc_post("/v1/profiles", {"data": {"type": "profiles",
        "attributes": {"name": f"ASTROKARGO{'' if BUNDLE_ID == MAIN_BUNDLE_ID else ' Widget'} AppStore EAS {int(time.time())}", "profileType": "IOS_APP_STORE"},
        "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bundle["id"]}},
                          "certificates": {"data": [{"type": "certificates", "id": apple_cert["id"]}]}}}})["data"]
    pid = eas(CREATE_PROFILE, {"i": {"appleProvisioningProfile": prof["attributes"]["profileContent"], "developerPortalIdentifier": prof["id"]},
                               "a": acct["id"], "aid": aid})["appleProvisioningProfile"]["createAppleProvisioningProfile"]["id"]
    cid, note = macos_compatible_cert(cert["id"], acct["id"])
    if bc:
        eas(SET_CERT, {"id": bc["id"], "d": cid})
        eas(SET_PROFILE, {"id": bc["id"], "p": pid})
    else:
        eas(CREATE_BUILD_CREDS, {"i": {"distributionCertificateId": cid, "iosDistributionType": "APP_STORE", "provisioningProfileId": pid}, "c": ac["id"]})
    verify_bound(cid)
    summary([f"İmza bağlandı: {EXPO_PROJECT} App Store kimliği ← mevcut Apple sertifikası {apple_cert['id']} "
             f"(son kullanma {cert['validityNotAfter'][:10]}); yeni ASTROKARGO profili {prof['id']}. {note}. Apple'da yeni sertifika üretilmedi, iptal yok."])


def verify_bound(cid):
    _, app2 = eas_state()
    _, bc2 = app_store_creds(app2)
    dc2 = (bc2 or {}).get("distributionCertificate")
    if not dc2 or dc2["id"] != cid or not bc2.get("provisioningProfile"):
        fail("Bağlama doğrulanamadı")


def app_id():
    """App Store Connect uygulama kaydının kimliğini yazdırır (eas submit için ascAppId). Kayıt yoksa açıkça durur."""
    apps, _ = asc_get(f"/v1/apps?filter[bundleId]={BUNDLE_ID}&limit=5")
    app = next((a for a in apps if a["attributes"]["bundleId"] == BUNDLE_ID), None)
    if not app:
        summary(["### TestFlight bekliyor: App Store Connect kaydı yok",
                 f"App Store Connect'te {BUNDLE_ID} paket kimliğiyle bir uygulama kaydı açılınca bu iş yeniden çalıştırılır."])
        sys.exit(1)
    print(app["id"])


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "inspect":
        inspect()
    elif cmd == "ensure":
        ensure()
    elif cmd == "app-id":
        app_id()
    else:
        fail("kullanım: ios_signing.py inspect|ensure|app-id")
