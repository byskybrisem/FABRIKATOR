// Opt-in installation analytics. No endpoint means no network. Existing game data stays local.
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { usePathname } from "expo-router";
import Constants from "expo-constants";
import Storage from "expo-sqlite/kv-store";
import { usePrefs } from "../../prefs";
import { analyticsRows } from "../analytics";
import { utcDay } from "./model";

const KEY = "analytics.live.token.v1";
const BASE = process.env.EXPO_PUBLIC_FABRIKATOR_LIVE_URL?.replace(/\/+$/, "") ?? "";
const SCREENS = new Set("index uretim sirket gorevler magaza fabrikam depo piyasa siparisler finans banka ayarlar urun sanayi borsa hedefler gizlilik gelir katalog kalem hatlar tedarik kurumsal tesisler arazi lojistik enerji ekonomi yatirim ticaret rakipler holding megaprojeler raporlar gelisim".split(" "));
export const liveConfigured = Platform.OS !== "web" && /^https:\/\/[a-z0-9.-]+(?::443)?$/i.test(BASE);
const TOKEN = /^[a-f0-9]{64}$/;
const getToken = () => { try { const t=Storage.getItemSync(KEY); return t && TOKEN.test(t) ? t : null; } catch { return null; } };

export function LiveAnalytics() {
  const { prefs } = usePrefs();
  const path = usePathname();
  const route = path.split("/").filter(Boolean)[0] ?? "index";
  const screen = useRef("other");
  screen.current = SCREENS.has(route) ? route : "other";
  useEffect(() => {
    if (!liveConfigured) return;
    const enabled = prefs.analyticsShare;
    let alive = true, busy = false, last = 0;
    let controller: AbortController | null = null;
    const sent = new Map<string, number>();
    const version = Constants.expoConfig?.version ?? "0.0.0";
    const tick = async () => {
      if (!alive || busy || AppState.currentState !== "active" || Date.now()-last < 55000) return;
      busy = true; last = Date.now();
      const abort = new AbortController(); controller = abort;
      const timeout = setTimeout(() => abort.abort(), 12000);
      const request = (path: string, method: string, token?: string, body?: unknown) => fetch(BASE+path, {
        method, signal: abort.signal, redirect: "error",
        headers: { ...(token ? { Authorization: "Bearer "+token } : {}), ...(body ? {"Content-Type":"application/json"} : {}) },
        ...(body ? {body:JSON.stringify(body)} : {}),
      });
      try {
        let token = getToken();
        if (!enabled) {
          // Revocation: no counters or heartbeat; only attempt deletion of prior shared data.
          if (token) {
            const res = await request("/v1/install","DELETE",token);
            if (res.ok && getToken()===token) Storage.removeItemSync(KEY);
          }
          return;
        }
        if (!token) {
          const res = await request("/v1/register","POST");
          if (!res.ok || !alive) return;
          const body = await res.json();
          if (!alive || typeof body.token !== "string" || !TOKEN.test(body.token)) return;
          token = body.token as string;
          Storage.setItemSync(KEY,token);
        }
        if (!alive) return;
        const today = utcDay(Date.now());
        const key = (r: {event:string;day:number;variant:string}) => JSON.stringify([r.event,r.day,r.variant]);
        const rows = analyticsRows().filter(r => r.day >= today-89 && r.day <= today && sent.get(key(r)) !== r.count)
          .sort((a,b)=>b.day-a.day).slice(0,40);
        const res = await request("/v1/snapshot","POST",token,{schema:1,screen:screen.current,version,rows});
        if (!alive) return;
        if (res.ok) {
          for (const row of rows) sent.set(key(row),row.count);
          // Bound cache; repeated snapshots remain idempotent on the server.
          if (sent.size > 20000) sent.clear();
        } else if (res.status === 401 && getToken()===token) {
          Storage.removeItemSync(KEY); sent.clear();
        }
      } catch {
        // Offline, rejected or unavailable: retry while foreground; no game state mutation.
      } finally { clearTimeout(timeout); controller=null; busy=false; }
    };
    const sub = AppState.addEventListener("change", state => {
      if (state === "active") void tick();
      else controller?.abort();
    });
    const timer = setInterval(() => void tick(),60000);
    void tick();
    return () => { alive=false; controller?.abort(); clearInterval(timer); sub.remove(); };
  }, [prefs.analyticsShare]);
  return null;
}
