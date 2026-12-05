import { createSign } from "node:crypto";
import { readFile } from "node:fs/promises";

export const DAY = 86_400_000;
export const isoDay = (date) => new Date(date).toISOString().slice(0, 10);
export const shiftDay = (day, offset) => isoDay(Date.parse(day) + offset * DAY);
export const number = (value) => {
  if (typeof value !== "number" && (typeof value !== "string" || !value.trim())) return null;
  const result = Number(value);
  return Number.isFinite(result) ? result : null;
};

export class SourceError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export async function upstream(url, options = {}) {
  const response = await fetch(url, { ...options, redirect: "error", signal: AbortSignal.timeout(15_000) });
  if (!response.ok) {
    await response.body?.cancel();
    throw new SourceError(response.status, "Kaynak yanıtı HTTP " + response.status);
  }
  return response;
}

export const bearer = (token) => ({ Authorization: "Bearer " + token });
export const postJson = (value, token) => ({
  method: "POST",
  headers: { ...bearer(token), "Content-Type": "application/json" },
  body: JSON.stringify(value),
});

export function signedJwt(header, claims, key, encoding) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const content = encode(header) + "." + encode(claims);
  const signature = createSign("SHA256").update(content).sign({ key, dsaEncoding: encoding });
  return content + "." + signature.toString("base64url");
}

export function googleTokenProvider(env) {
  const endpoint = "https://oauth2.googleapis.com/token";
  const sessions = new Map();

  async function exchange(scope) {
    let params;
    if (scope === "https://www.googleapis.com/auth/admob.report") {
      params = {
        grant_type: "refresh_token",
        client_id: env.ADMOB_CLIENT_ID,
        client_secret: env.ADMOB_CLIENT_SECRET,
        refresh_token: env.ADMOB_REFRESH_TOKEN,
      };
    } else {
      const json = await readFile(env.GOOGLE_APPLICATION_CREDENTIALS, "utf8");
      const { client_email: email, private_key: key } = JSON.parse(json);
      const iat = Math.floor(Date.now() / 1000);
      params = {
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: signedJwt({ alg: "RS256", typ: "JWT" }, { iss: email, aud: endpoint, iat, exp: iat + 3600, scope }, key),
      };
    }
    const body = await (await upstream(endpoint, { method: "POST", body: new URLSearchParams(params) })).json();
    if (!body.access_token) throw new Error("OAuth token missing");
    return { token: body.access_token, expires: Date.now() + (Number(body.expires_in) || 3600) * 1000 - 60_000 };
  }

  return async (scope) => {
    let session = sessions.get(scope);
    if (!session || session.expires < Date.now()) {
      session = { expires: Infinity, pending: exchange(scope) };
      sessions.set(scope, session);
      session.pending.then((result) => { session.expires = result.expires; }, () => sessions.delete(scope));
    }
    return (await session.pending).token;
  };
}
