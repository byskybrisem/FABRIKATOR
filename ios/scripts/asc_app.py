#!/usr/bin/env python3
"""App Store Connect'te bundle id'ye bağlı uygulama kaydı var mı? Salt okunur.
Ortam: ASC_KEY_PATH, ASC_KEY_ID, ASC_ISSUER_ID, BUNDLE_ID."""
import json, os, sys, time, urllib.parse, urllib.request
import jwt  # PyJWT[crypto]

key = open(os.environ["ASC_KEY_PATH"]).read()
now = int(time.time())
tok = jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 900, "aud": "appstoreconnect-v1"},
                 key, algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})
bid = os.environ["BUNDLE_ID"]
url = "https://api.appstoreconnect.apple.com/v1/apps?" + urllib.parse.urlencode({"filter[bundleId]": bid, "fields[apps]": "name,bundleId"})
with urllib.request.urlopen(urllib.request.Request(url, headers={"Authorization": "Bearer " + tok}), timeout=60) as r:
    apps = [a for a in json.loads(r.read()).get("data", []) if a["attributes"]["bundleId"] == bid]
if not apps:
    print(f"::error::App Store Connect'te {bid} için uygulama kaydı yok. Uygulamalar > + > Yeni Uygulama ile oluşturup bu paket kimliğini seç, sonra yeniden çalıştır.")
    sys.exit(1)
print(f"ASC uygulaması: {apps[0]['attributes']['name']} ({apps[0]['id']})")
