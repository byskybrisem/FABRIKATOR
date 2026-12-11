// Oyunun arka plana geçtiği an ve hattın son ürünü (kv-store; ekonomi kaydından ayrı, tek kullanımlık).
import Storage from "expo-sqlite/kv-store";

const KEY = "fabrikator.away.v1";
const LAST = "fabrikator.lastProduct.v1";

export type AwayMark = { at: number; product: string };

/** Hatta en son başlatılan ürün ("start" komutu başarılı olunca yazılır). */
export function rememberProduct(product: string) {
  try {
    Storage.setItemSync(LAST, product);
  } catch {}
}
export function markAway(at: number, current: string) {
  try {
    const product = current || Storage.getItemSync(LAST) || "";
    if (product) Storage.setItemSync(KEY, JSON.stringify({ at, product }));
  } catch {}
}
/** Kaydı okur ve siler (aynı süre iki kez sayılmaz). */
export function takeAway(): AwayMark | null {
  try {
    const raw = Storage.getItemSync(KEY);
    if (!raw) return null;
    Storage.removeItemSync(KEY);
    const v = JSON.parse(raw) as Partial<AwayMark>;
    return typeof v.at === "number" && typeof v.product === "string" ? { at: v.at, product: v.product } : null;
  } catch {
    return null;
  }
}
