// Rehber kartı ile ekran arasındaki küçük köprü: kartın ölçülen yüksekliği (ekran alt boşluğu buna göre
// ayarlanır, kart son butonları örtmez) ve rehberin vurguladığı öğeyi görünür yapan kaydırma.
import { useSyncExternalStore } from "react";
/** RN 0.88 tipleri bileşen örneğini dışa vermez; yalnız kullanılan yöntemler. */
type Measurable = { measureLayout: (rel: unknown, ok: (x: number, y: number) => void, fail?: () => void) => void };
type Scrollable = { scrollTo: (o: { y: number; animated?: boolean }) => void; getInnerViewRef?: () => unknown };

let coachHeight = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((fn) => fn());

/** Rehber kartı her yerleşimde kendi yüksekliğini bildirir (kapalıyken 0). */
export function setCoachHeight(h: number) {
  const v = Math.max(0, Math.round(h));
  if (v === coachHeight) return;
  coachHeight = v;
  emit();
}
export function useCoachHeight() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    () => coachHeight,
    () => coachHeight,
  );
}

let scroll: Scrollable | null = null;
const anchors = new Map<string, Measurable>();

/** Odaktaki ekranın kaydırma alanı (Screen kaydeder). */
export function setRevealScroll(s: unknown) {
  scroll = (s as Scrollable | null) ?? null;
}
/** Ekran odaktan çıkınca: yalnız hâlâ kendi alanıysa temizler (yeni ekranın kaydını silmez). */
export function clearRevealScroll(s: unknown) {
  if (scroll === s) scroll = null;
}
/** Rehberin vurgulayabileceği öğe için ref: `ref={anchor("quick-depo")}`. */
export const anchor = (id: string) => (v: unknown) => {
  if (v) anchors.set(id, v as Measurable);
  else anchors.delete(id);
};
/** Öğe kaydırılabilir alandaysa görünür yapar; bulunamazsa false. */
export function reveal(id: string): boolean {
  const a = anchors.get(id);
  const s = scroll;
  if (!a || !s) return false;
  try {
    const inner = s.getInnerViewRef?.() ?? s;
    a.measureLayout(inner, (_x, y) => s.scrollTo({ y: Math.max(0, y - 24), animated: true }), () => undefined);
    return true;
  } catch {
    return false;
  }
}
