#!/usr/bin/env python3
"""App Store Connect'te bundle id'ye bağlı uygulama kaydı var mı? Salt okunur.
Ortam: ASC_KEY_PATH, ASC_KEY_ID, ASC_ISSUER_ID, BUNDLE_ID."""
import json, os, sys, time, urllib.error, urllib.parse, urllib.request
import jwt  # PyJWT[crypto]

key = open(os.environ["ASC_KEY_PATH"]).read()
now = int(time.time())
tok = jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 900, "aud": "appstoreconnect-v1"},
                 key, algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})
bid = os.environ["BUNDLE_ID"]
API = "https://api.appstoreconnect.apple.com"


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body else None,
                                 headers={"Authorization": "Bearer " + tok, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, {}


# Paket kimliklerini kaydet (yoksa) ve yetenekleri aç; App Store Connect'te Yeni Uygulama'da seçilebilsin
for ident, name, caps in [(bid, "Pawlet", ["APP_GROUPS", "HEALTHKIT"]), (bid + ".widget", "Pawlet Widget", ["APP_GROUPS"])]:
    st, got = call("GET", "/v1/bundleIds?" + urllib.parse.urlencode({"filter[identifier]": ident}))
    rows = [d for d in got.get("data", []) if d["attributes"]["identifier"] == ident]
    if rows:
        rid = rows[0]["id"]
    else:
        st, got = call("POST", "/v1/bundleIds", {"data": {"type": "bundleIds", "attributes": {"identifier": ident, "name": name, "platform": "IOS"}}})
        if st != 201:
            print(f"::error::{ident} paket kimliği kaydedilemedi (HTTP {st}); başka bir Apple ekibinde kayıtlı olabilir")
            sys.exit(1)
        rid = got["data"]["id"]
        print(f"{ident} kaydedildi")
    for c in caps:
        st, _ = call("POST", "/v1/bundleIdCapabilities", {"data": {"type": "bundleIdCapabilities", "attributes": {"capabilityType": c},
                     "relationships": {"bundleId": {"data": {"type": "bundleIds", "id": rid}}}}})
        print(f"{ident} {c}: HTTP {st}")
url = "https://api.appstoreconnect.apple.com/v1/apps?" + urllib.parse.urlencode({"filter[bundleId]": bid, "fields[apps]": "name,bundleId"})
with urllib.request.urlopen(urllib.request.Request(url, headers={"Authorization": "Bearer " + tok}), timeout=60) as r:
    apps = [a for a in json.loads(r.read()).get("data", []) if a["attributes"]["bundleId"] == bid]
if not apps:
    print(f"::error::App Store Connect'te {bid} için uygulama kaydı yok. Uygulamalar > + > Yeni Uygulama ile oluşturup bu paket kimliğini seç, sonra yeniden çalıştır.")
    sys.exit(1)
print(f"ASC uygulaması: {apps[0]['attributes']['name']} ({apps[0]['id']})")
