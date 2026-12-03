// Fabrika ses manzarası: hangi döngü çalmalı, hangi tek seferlik ses tetiklenmeli.
// Saf işlev; yalnızca gerçek kayıt farkından türetilir (çalışmayan makine ses çıkarmaz).
import type { FactorySnapshot } from "./factoryState.ts";
import { finishedGoods } from "./factoryState.ts";

export type Loops = {
  /** Atölye ortam sesi (tercih: ortam sesi). */
  ambience: boolean;
  /** Atölye bandı/makinesi: yalnız üretim sürerken. */
  workshop: boolean;
  /** Sanayi hattı uğultusu: en az bir sanayi partisi sürerken. */
  industry: boolean;
  /** Arıza ikazı: bakım bekleyen hat varken (efekt tercihi). */
  alarm: boolean;
};

export type OneShot = "complete" | "press" | "forklift";

export function loopsFor(s: FactorySnapshot | null, prefs: { ambience: boolean; sound: boolean }, active: boolean): Loops {
  const on = active && !!s;
  return {
    ambience: on && prefs.ambience,
    workshop: on && prefs.ambience && s!.status === "running",
    industry: on && prefs.ambience && s!.plants.some((p) => p.running && !p.broken),
    alarm: on && prefs.sound && s!.faults > 0,
  };
}

/** Ardışık iki kayıt arasındaki tek seferlik sesler (aynı revizyon tekrarında boş). */
export function oneShots(prev: FactorySnapshot | null, next: FactorySnapshot): OneShot[] {
  if (!prev || next.rev <= prev.rev) return [];
  const out = new Set<OneShot>();
  const before = new Map(prev.plants.map((p) => [p.id, p]));
  for (const p of next.plants) {
    const o = before.get(p.id);
    if (!o) continue;
    if (p.qty > o.qty) out.add("complete");
    if (p.queue > o.queue && p.id === "metal") out.add("press");
    if (p.qty < o.qty || (p.queue > 0 && o.queue === 0)) out.add("forklift");
  }
  if (finishedGoods(next) > finishedGoods(prev)) out.add("complete");
  if (finishedGoods(next) < finishedGoods(prev) || next.boards > prev.boards || next.kits > prev.kits) out.add("forklift");
  return [...out];
}
