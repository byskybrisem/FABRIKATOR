#!/usr/bin/env python3
"""iOS dağıtım imzası: Apple ve EAS kimliklerini inceler (salt okunur).

  python3 scripts/ios_signing.py inspect

Apple (App Store Connect API) ve EAS (GraphQL, EXPO_TOKEN) üzerinden yalnız meta veri okur:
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


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "inspect":
        inspect()
    else:
        fail("kullanım: ios_signing.py inspect")
