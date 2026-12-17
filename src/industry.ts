import { localized } from "./i18n/lazy.ts";
// Money is in kuruş. Each prepaid batch reserves output space and one shift crew.
// LiveOps çarpanları (src/liveops/effective.ts) yalnız kullanım anında uygulanır: yeni parti maliyeti, süre,
// satış fiyatı, fabrika alış fiyatı ve bakım. Varsayılan yapılandırmada hepsi kimlik çarpandır.
import { machineBps, priceBps, rawCostBps, scaleMoney, scaleTime, timeBps, upkeepBps } from "./liveops/effective.ts";
import { LIMITS } from "./liveops/schema.ts";
import { LEGACY_PLANT_ITEMS } from "./production/data.ts";
export const sectors = {
  textile: sector("", "", "", "", 10, 45000, 8, 3200, 240, 1, 760, 75),
  plastics: sector("", "", "", "", 50, 70000, 20, 4900, 450, 2, 430, 95),
  food: sector("", "", "", "", 75, 85000, 24, 6800, 390, 2, 520, 90),
  metal: sector("", "", "", "", 110, 105000, 30, 8800, 900, 2, 580, 115),
  building: sector("", "", "", "", 150, 130000, 40, 11200, 1100, 3, 610, 130),
  electronics: sector("", "", "", "", 200, 175000, 12, 17000, 900, 3, 2450, 155),
  automotive: sector("", "", "", "", 260, 210000, 16, 21500, 1800, 4, 2350, 175),
  // Sonradan eklendi: sektör sırası pazar döngüsünü etkilediği için sona yazılır (açılış eşiği gıda ile metal arası).
  fashion: sector("", "", "", "", 90, 95000, 12, 7600, 600, 2, 1100, 105),
};
function sector(name: string, machine: string, material: string, product: string, unlockSales: number,
  purchase: number, batch: number, inputs: number, energy: number, crew: number, price: number, seconds: number) {
  return { name, machine, material, product, unlockSales, purchase: purchase * 100, batch,
    inputs: inputs * 100, energy: energy * 100, crew, price: price * 100, duration: seconds * 1000 };
}
for (const [id, sp] of Object.entries(sectors))
  for (const f of ["name", "machine", "material", "product"] as const) localized(sp, f, `namesCorp:sectors.${id}.${f}`);
export type Sector = keyof typeof sectors;
export const sectorIds = Object.keys(sectors) as Sector[];
export type Plant = {
  technology: number;
  cycles: number;
  wear: number;
  queue: number;
  ready: number;
  wip: number;
  qty: number;
  cost: number;
  soldDay: number;
  taken: number;
  /** Kuyruk başlatılırken uygulanan hammadde çarpanı (bps); yalnız kuyruk doluyken ve 10000'den farklıysa yazılır. */
  wipBps?: number;
};
export type Industries = Partial<Record<Sector, Plant>>;
export const emptyPlant = (): Plant => ({
  technology: 1, cycles: 0, wear: 0, queue: 0, ready: 0, wip: 0, qty: 0, cost: 0, soldDay: 0, taken: 0,
});
/** Yapılandırmasız (taban) vardiya maliyeti: kayıt doğrulaması sınırları ve ekonomi testleri için. */
export const baseShiftCost = (id: Sector) => sectors[id].inputs + sectors[id].energy + sectors[id].crew * 18000;
/** Yeni bir partinin maliyeti: hammadde (girdi) kalemi etkin çarpanla; enerji ve ekip sabit. */
export const shiftCost = (id: Sector, now: number = Date.now()) => batchCost(id, rawCostBps("", now, id));
/** Verilen hammadde çarpanıyla parti maliyeti (saf, tam sayı kuruş); başlatma ve doğrulama aynı fonksiyonu kullanır. */
export const batchCost = (id: Sector, bps: number) =>
  scaleMoney(sectors[id].inputs, bps) + sectors[id].energy + sectors[id].crew * 18000;
/** Parti süresi (ms); etkin süre çarpanı yalnız bu çağrının zamanında başlayan işe uygulanır. */
export const shiftTime = (id: Sector, p: Plant, now: number = Date.now()) =>
  scaleTime(Math.ceil(sectors[id].duration * 4 / (3 + p.technology)), timeBps(id, now));
/** Fabrika (tesis) alış fiyatı. */
export const plantPrice = (id: Sector) => scaleMoney(sectors[id].purchase, machineBps(id));
export const capacity = (id: Sector, p: Plant) => sectors[id].batch * (3 + p.technology);
export const researchCost = (id: Sector, p: Plant) => Math.ceil(sectors[id].purchase * p.technology / 4);
export const serviceCost = (id: Sector, p: Plant) => scaleMoney(p.wear * sectors[id].energy, upkeepBps());
const plantItem = (id: Sector) => Object.keys(LEGACY_PLANT_ITEMS).find((k) => LEGACY_PLANT_ITEMS[k].sector === id) ?? "";
export function industryMarket(id: Sector, p: Plant, day: number, now: number = Date.now()) {
  const slot = (day + sectorIds.indexOf(id)) % 5;
  return { price: scaleMoney(Math.round(sectors[id].price * [100, 105, 96, 110, 99][slot] / 100), priceBps(plantItem(id), id, now)),
    demand: sectors[id].batch * (1 + slot % 3) - (day === p.soldDay ? p.taken : 0) };
}
export function industrialValue(plants: Industries) {
  return Object.values(plants).reduce((total, plant) => total + plant.wip + plant.cost, 0);
}
/** Kuyruktaki partilerin ödenmiş maliyeti tam eşitlik: boşsa wip=0 ve wipBps yok; doluysa wip = kuyruk × batchCost(kayıtlı çarpan).
 * wipBps yoksa (eski kayıt / kimlik çarpan) 10000 sayılır. */
function validWip(id: Sector, p: Plant) {
  if (!p.queue) return p.wip === 0 && p.wipBps === undefined;
  const bps = p.wipBps === undefined ? 10_000 : p.wipBps;
  return Number.isSafeInteger(bps) && bps >= LIMITS.bps.min && bps <= LIMITS.bps.max && p.wip === p.queue * batchCost(id, bps);
}
export function validatePlants(plants: Industries) {
  if (!plants || typeof plants !== "object" || Array.isArray(plants)) throw new Error("Fabrika kaydı okunamadı.");
  for (const [key, plant] of Object.entries(plants)) {
    const id = key as Sector;
    if (!Object.hasOwn(sectors, id) || !plant ||
        Object.keys(emptyPlant()).some(k => !Number.isSafeInteger(plant[k as keyof Plant]) || plant[k as keyof Plant]! < 0) ||
        plant.technology < 1 || plant.technology > 3 || plant.wear + plant.queue > 10 ||
        plant.queue > plant.technology || !!plant.queue !== !!plant.ready || !validWip(id, plant) ||
        !!plant.qty !== !!plant.cost || plant.qty + plant.queue * sectors[id].batch > capacity(id, plant) ||
        plant.taken > sectors[id].batch * 3)
      throw new Error("Sanayi hattı veya stok tutarsız.");
  }
}
