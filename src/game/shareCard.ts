// Threads paylaşım kartı: ne zaman çıkar, paylaşım metni ve bağlantısı. Saf: arayüz ve testler kullanır.
// Apple kuralı (2014'ten beri): ödül paylaşımın yapılmasına bağlanamaz. Bu yüzden hediye "Paylaş"a
// basınca verilir; paylaşım doğrulanmaz, kullanıcı adı istenmez. Hediye yalnız bir kez verilir
// (`rewards.shared`, motor `share:threads` ödülünde denetler).
import type { Game } from "../workshop.ts";

/** FABRİKATÖR'ün App Store sayfası (Apple ID, eas.json → submit.production.ios.ascAppId). */
export const APP_STORE_URL = "https://apps.apple.com/app/id6840945027";
/** "Sonra" denince kart bu kadar süre gizlenir. */
export const SHARE_SNOOZE_MS = 24 * 60 * 60_000;
/** Kart ilk dakikada çıkmaz: oyuncu ilk siparişini teslim etmiş ve en az bu kadar ürün satmış olmalı. */
export const SHARE_MIN_SOLD = 10;
export const SHARE_MIN_DELIVERED = 1;

/** Kart şimdi gösterilmeli mi? Hediye alındıysa, erken ilerlemedeyse veya ertelendiyse hayır. */
export function shareCardDue(g: Pick<Game, "rewards" | "sold" | "delivered">, snoozeUntil: number, now: number): boolean {
  if (g.rewards.shared) return false;
  if (g.sold < SHARE_MIN_SOLD || g.delivered < SHARE_MIN_DELIVERED) return false;
  return now >= snoozeUntil;
}

/** Hazır paylaşım metni: oyuncunun cümlesi ve App Store bağlantısı. */
export const sharePostText = (line: string) => line.trim() + "\n" + APP_STORE_URL;

/** Threads'in resmî paylaşım bağlantısı (web intent): uygulama yüklüyse Threads'te, değilse tarayıcıda açılır. */
export const threadsIntentUrl = (text: string) => "https://www.threads.net/intent/post?text=" + encodeURIComponent(text);
