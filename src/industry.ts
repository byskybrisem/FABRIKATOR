// Money is in kuruş. Each prepaid batch reserves output space and one shift crew.
export const sectors = {
  textile: sector("Tekstil", "Dokuma tezgâhı", "Pamuk ipliği", "Kumaş topu", 10, 45000, 8, 3200, 240, 1, 760, 75),
  plastics: sector("Plastik", "Enjeksiyon presi", "Granül", "Kasa", 50, 70000, 20, 4900, 450, 2, 430, 95),
  food: sector("Gıda", "Paketleme hattı", "Buğday", "Un çuvalı", 75, 85000, 24, 6800, 390, 2, 520, 90),
  metal: sector("Metal", "Kesim presi", "Çelik sac", "Bağlantı plakası", 110, 105000, 30, 8800, 900, 2, 580, 115),
  building: sector("İnşaat malzemeleri", "Blok presi", "Çimento", "Yapı bloğu", 150, 130000, 40, 11200, 1100, 3, 610, 130),
  electronics: sector("Elektronik", "Dizgi hattı", "Devre kartı seti", "Kontrol kartı", 200, 175000, 12, 17000, 900, 3, 2450, 155),
  automotive: sector("Otomotiv parçaları", "CNC hücresi", "Alaşım kütüğü", "Mil yatağı", 260, 210000, 16, 21500, 1800, 4, 2350, 175),
};
function sector(name: string, machine: string, material: string, product: string, unlockSales: number,
  purchase: number, batch: number, inputs: number, energy: number, crew: number, price: number, seconds: number) {
  return { name, machine, material, product, unlockSales, purchase: purchase * 100, batch,
    inputs: inputs * 100, energy: energy * 100, crew, price: price * 100, duration: seconds * 1000 };
}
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
};
export type Industries = Partial<Record<Sector, Plant>>;
export const emptyPlant = (): Plant => ({
  technology: 1, cycles: 0, wear: 0, queue: 0, ready: 0, wip: 0, qty: 0, cost: 0, soldDay: 0, taken: 0,
});
export const shiftCost = (id: Sector) => sectors[id].inputs + sectors[id].energy + sectors[id].crew * 18000;
export const shiftTime = (id: Sector, p: Plant) => Math.ceil(sectors[id].duration * 4 / (3 + p.technology));
export const capacity = (id: Sector, p: Plant) => sectors[id].batch * (3 + p.technology);
export const researchCost = (id: Sector, p: Plant) => Math.ceil(sectors[id].purchase * p.technology / 4);
export const serviceCost = (id: Sector, p: Plant) => p.wear * sectors[id].energy;
export function industryMarket(id: Sector, p: Plant, day: number) {
  const slot = (day + sectorIds.indexOf(id)) % 5;
  return { price: Math.round(sectors[id].price * [100, 105, 96, 110, 99][slot] / 100),
    demand: sectors[id].batch * (1 + slot % 3) - (day === p.soldDay ? p.taken : 0) };
}
export function industrialValue(plants: Industries) {
  return Object.values(plants).reduce((total, plant) => total + plant.wip + plant.cost, 0);
}
export function validatePlants(plants: Industries) {
  if (!plants || typeof plants !== "object" || Array.isArray(plants)) throw new Error("Fabrika kaydı okunamadı.");
  for (const [key, plant] of Object.entries(plants)) {
    const id = key as Sector;
    if (!Object.hasOwn(sectors, id) || !plant ||
        Object.keys(emptyPlant()).some(k => !Number.isSafeInteger(plant[k as keyof Plant]) || plant[k as keyof Plant] < 0) ||
        plant.technology < 1 || plant.technology > 3 || plant.wear + plant.queue > 10 ||
        plant.queue > plant.technology || !!plant.queue !== !!plant.ready || plant.wip !== plant.queue * shiftCost(id) ||
        !!plant.qty !== !!plant.cost || plant.qty + plant.queue * sectors[id].batch > capacity(id, plant) ||
        plant.taken > sectors[id].batch * 3)
      throw new Error("Sanayi hattı veya stok tutarsız.");
  }
}
