#!/usr/bin/env python3
"""App Store Connect API ile iOS dağıtım sertifikası ve App Store provisioning profile'ı üretir.

Etkileşimli Apple girişi gerektirmez. Çıktılar yalnızca CI çalıştırıcısında kalır:
  ios-signing/dist.p12, ios-signing/profile.mobileprovision, credentials.json
Gizli değerler (anahtar, parola) yazdırılmaz.
"""
import base64, json, os, secrets, subprocess, sys, time, urllib.error, urllib.request
import jwt  # PyJWT[crypto]

BASE = os.environ.get("ASC_BASE", "https://api.appstoreconnect.apple.com")
KEY_PATH, KEY_ID, ISSUER = (os.environ[k] for k in ("EXPO_ASC_API_KEY_PATH", "EXPO_ASC_KEY_ID", "EXPO_ASC_ISSUER_ID"))
BUNDLE_ID = os.environ.get("BUNDLE_ID", "com.fabrikator.oyun")
OUT = "ios-signing"


def token():
    now = int(time.time())
    return jwt.encode(
        {"iss": ISSUER, "iat": now, "exp": now + 900, "aud": "appstoreconnect-v1"},
        open(KEY_PATH).read(), algorithm="ES256", headers={"kid": KEY_ID, "typ": "JWT"})


def api(method, path, body=None, fatal=True):
    req = urllib.request.Request(BASE + path, method=method,
        data=json.dumps(body).encode() if body else None,
        headers={"Authorization": "Bearer " + token(), "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        detail = " ".join(e.read().decode().split())[:700]
        if not fatal:
            return {"_error": e.code, "_detail": detail}
        print(f"::error::Apple API {method} {path} -> HTTP {e.code}: {detail}")
        sys.exit(1)


def run(*cmd):
    subprocess.run(cmd, check=True)


os.makedirs(OUT, exist_ok=True)

# 1) Bundle ID kaydı (yoksa oluştur)
found = [b for b in api("GET", f"/v1/bundleIds?filter[identifier]={BUNDLE_ID}&limit=200")["data"]
         if b["attributes"]["identifier"] == BUNDLE_ID and b["attributes"]["platform"] in ("IOS", "UNIVERSAL")]
if found:
    bundle = found[0]
    print("Bundle ID mevcut.")
else:
    bundle = api("POST", "/v1/bundleIds", {"data": {"type": "bundleIds", "attributes": {
        "identifier": BUNDLE_ID, "name": "FABRIKATOR", "platform": "IOS"}}})["data"]
    print("Bundle ID oluşturuldu.")

# 2) Özel anahtar + CSR
run("openssl", "req", "-new", "-newkey", "rsa:2048", "-nodes", "-keyout", f"{OUT}/key.pem",
    "-out", f"{OUT}/req.csr", "-subj", "/CN=FABRIKATOR Distribution/C=TR")
csr = open(f"{OUT}/req.csr").read()

# 3) Dağıtım sertifikası (hesapta yer yoksa Apple 409 döner)
def create_cert():
    return api("POST", "/v1/certificates", {"data": {"type": "certificates", "attributes": {
        "certificateType": "IOS_DISTRIBUTION", "csrContent": csr}}}, fatal=False)


def ours(c):
    a = c["attributes"]
    text = f'{a.get("name", "")} {a.get("displayName", "")}'.lower()
    return "fabrikator" in text or "created via api" in text


res = create_cert()
if res.get("_error") == 409:
    revoke_all = os.environ.get("REVOKE_ALL") == "true"
    certs = api("GET", "/v1/certificates?filter[certificateType]=IOS_DISTRIBUTION,DISTRIBUTION&limit=200")["data"]
    for c in certs:
        a = c["attributes"]
        print(f'Sertifika: id={c["id"]} name={a.get("name")!r} displayName={a.get("displayName")!r} '
              f'tür={a.get("certificateType")} bitiş={a.get("expirationDate")} bizim={ours(c)}')
    victims = [c for c in certs if revoke_all or ours(c)]
    if not victims:
        print("::error::Apple sertifika sınırı doldu (HTTP 409) ve bu betiğin oluşturduğu eski bir sertifika bulunamadı. "
              "Başka sertifikaları silmemek için durdum. Hepsini silmek istiyorsanız workflow'u revoke_all=true ile çalıştırın. "
              f"Apple ayrıntısı: {res['_detail']}")
        sys.exit(1)
    for c in victims:
        r = api("DELETE", f'/v1/certificates/{c["id"]}', fatal=False)
        print(f'Sertifika iptal edildi: {c["id"]}' if not r or "_error" not in r else f'İptal edilemedi: {c["id"]} {r}')
    res = create_cert()
if "_error" in res:
    print(f"::error::Apple API POST /v1/certificates -> HTTP {res['_error']}: {res['_detail']}")
    sys.exit(1)
cert = res["data"]
open(f"{OUT}/dist.cer", "wb").write(base64.b64decode(cert["attributes"]["certificateContent"]))
print("Dağıtım sertifikası oluşturuldu.")

# 4) App Store provisioning profile
profile = api("POST", "/v1/profiles", {"data": {
    "type": "profiles",
    "attributes": {"name": f"FABRIKATOR AppStore {int(time.time())}", "profileType": "IOS_APP_STORE"},
    "relationships": {
        "bundleId": {"data": {"type": "bundleIds", "id": bundle["id"]}},
        "certificates": {"data": [{"type": "certificates", "id": cert["id"]}]}}}})["data"]
open(f"{OUT}/profile.mobileprovision", "wb").write(base64.b64decode(profile["attributes"]["profileContent"]))
print("Provisioning profile oluşturuldu.")

# 5) .p12 (eski, geniş uyumlu şifreleme: EAS CLI okuyabilsin)
pw = secrets.token_hex(16)
print(f"::add-mask::{pw}")
run("openssl", "x509", "-inform", "DER", "-in", f"{OUT}/dist.cer", "-out", f"{OUT}/cert.pem")
run("openssl", "pkcs12", "-export", "-inkey", f"{OUT}/key.pem", "-in", f"{OUT}/cert.pem",
    "-out", f"{OUT}/dist.p12", "-passout", f"pass:{pw}",
    "-keypbe", "PBE-SHA1-3DES", "-certpbe", "PBE-SHA1-3DES", "-macalg", "sha1")
json.dump({"ios": {"provisioningProfilePath": f"{OUT}/profile.mobileprovision",
                   "distributionCertificate": {"path": f"{OUT}/dist.p12", "password": pw}}},
          open("credentials.json", "w"))
for f in ("key.pem", "req.csr", "cert.pem"):
    os.remove(f"{OUT}/{f}")
os.chmod("credentials.json", 0o600)
print("credentials.json hazır (parola yazdırılmadı).")
