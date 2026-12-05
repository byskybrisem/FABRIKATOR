#!/usr/bin/env python3
"""iOS dağıtım imzası: Apple ve EAS kimliklerini inceler ve FABRIKATOR'a mevcut bir sertifikayı bağlar.

  python3 scripts/ios_signing.py inspect   salt okunur rapor
  python3 scripts/ios_signing.py ensure    build öncesi: FABRIKATOR App Store kimliği hazır değilse
                                            EAS'te özel anahtarı saklı, Apple'da geçerli bir sertifikayı bağlar

ensure ASLA sertifika üretmez ve ASLA iptal etmez. Kullanılabilir sertifika yoksa durur ve iptal adayını raporlar.
Başka projelerin (ör. PAYTIME) EAS build kimliklerine ve Apple profillerine dokunmaz; yalnız FABRIKATOR bundle'ı için
yeni bir App Store profili oluşturur. Mutasyonlar eas-cli 28.1.1'in kendi kullandıklarıyla aynıdır.

Inspect: Apple (App Store Connect API) ve EAS (GraphQL, EXPO_TOKEN) üzerinden yalnız meta veri okur:
sertifika kimliği, adı, seri numarası, son kullanma tarihi, bağlı bundle'lar. Sertifika içeriği,
p12, parola ve anahtar istenmez ve yazdırılmaz. Hiçbir sertifika/profil oluşturmaz, değiştirmez, iptal etmez.

Neden: EAS CLI (28.x) non-interactive build'de yalnız projeye atanmış dağıtım sertifikasını kullanır;
atanmış sertifika yoksa `MissingCredentialsNonInteractiveError` verir, hesaptaki sertifikayı kendisi bağlamaz
ve yeni sertifika üretmez (eas-cli build/credentials/ios/actions/SetUpDistributionCertificate.js).
"""
import json, os, sys, time, urllib.error, urllib.request
from datetime import datetime, timezone

ASC_BASE = "https://api.appstoreconnect.apple.com"
EAS_GRAPHQL = "https://api.expo.dev/graphql"
BUNDLE_ID = os.environ.get("BUNDLE_ID", "com.fabrikator.oyun")
EXPO_ACCOUNT = os.environ.get("EXPO_ACCOUNT", "lvstedy")
EXPO_PROJECT = os.environ.get("EXPO_PROJECT", "@lvstedy/fabrikator")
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
             "| Apple ID | ad | son kullanma | seri | EAS'te anahtar | bağlı profiller (bundle: tür/durum) |", "|---|---|---|---|---|---|"]
    for c in sorted(apple, key=lambda c: c["attributes"]["expirationDate"]):
        a = c["attributes"]
        e = on_eas.get(serial(a["serialNumber"]))
        apps = "; ".join(f"{b}: {', '.join(v)}" for b, v in links.get(c["id"], {}).items()) or "yok"
        lines.append(f'| {c["id"]} | {a.get("displayName") or a.get("name")} | {a["expirationDate"][:10]} | {a["serialNumber"]} | '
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


def app_store_creds(app):
    for ac in (app or {}).get("iosAppCredentials", []):
        if ac["appleAppIdentifier"]["bundleIdentifier"] == BUNDLE_ID:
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
        summary([f"İmza hazır: {EXPO_PROJECT} App Store kimliği sertifika {dc['serialNumber']} (Apple ID {valid[serial(dc['serialNumber'])]['id']}) ile bağlı. Yeni sertifika üretilmedi."])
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
    apple_cert = valid[serial(cert["serialNumber"])]
    team = (cert.get("appleTeam") or {}).get("id")
    acct = eas(EAS_ACCOUNT, {"n": EXPO_ACCOUNT, "b": BUNDLE_ID})["account"]["byName"]
    aid = (acct["appleAppIdentifiers"] or [{}])[0].get("id")
    if not aid:
        aid = eas(CREATE_APP_ID, {"i": {"bundleIdentifier": BUNDLE_ID, "appleTeamId": team}, "a": acct["id"]})["appleAppIdentifier"]["createAppleAppIdentifier"]["id"]
    if not ac:
        ac = {"id": eas(CREATE_APP_CREDS, {"i": {"appleTeamId": team}, "app": app["id"], "aid": aid})["iosAppCredentials"]["createIosAppCredentials"]["id"]}
    # Apple: yalnız FABRIKATOR bundle'ı için, seçilen sertifikayla yeni App Store profili.
    bundles, _ = asc_get(f"/v1/bundleIds?filter[identifier]={BUNDLE_ID}&limit=200")
    bundle = next((b for b in bundles if b["attributes"]["identifier"] == BUNDLE_ID), None)
    if not bundle:
        fail(f"Apple'da bundle yok: {BUNDLE_ID}")
    prof = asc_post("/v1/profiles", {"data": {"type": "profiles",
        "attributes": {"name": f"FABRIKATOR AppStore EAS {int(time.time())}", "profileType": "IOS_APP_STORE"},
        "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": bundle["id"]}},
                          "certificates": {"data": [{"type": "certificates", "id": apple_cert["id"]}]}}}})["data"]
    pid = eas(CREATE_PROFILE, {"i": {"appleProvisioningProfile": prof["attributes"]["profileContent"], "developerPortalIdentifier": prof["id"]},
                               "a": acct["id"], "aid": aid})["appleProvisioningProfile"]["createAppleProvisioningProfile"]["id"]
    if bc:
        eas(SET_CERT, {"id": bc["id"], "d": cert["id"]})
        eas(SET_PROFILE, {"id": bc["id"], "p": pid})
    else:
        eas(CREATE_BUILD_CREDS, {"i": {"distributionCertificateId": cert["id"], "iosDistributionType": "APP_STORE", "provisioningProfileId": pid}, "c": ac["id"]})
    _, app2 = eas_state()
    _, bc2 = app_store_creds(app2)
    dc2 = (bc2 or {}).get("distributionCertificate")
    if not dc2 or serial(dc2["serialNumber"]) != serial(cert["serialNumber"]):
        fail("Bağlama doğrulanamadı")
    summary([f"İmza bağlandı: {EXPO_PROJECT} App Store kimliği ← mevcut sertifika {cert['serialNumber']} (Apple ID {apple_cert['id']}, "
             f"son kullanma {cert['validityNotAfter'][:10]}); yeni FABRIKATOR profili {prof['id']}. Yeni sertifika üretilmedi, iptal yok."])


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "inspect":
        inspect()
    elif cmd == "ensure":
        ensure()
    else:
        fail("kullanım: ios_signing.py inspect|ensure")
