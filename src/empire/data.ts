// Kurumsal katman verisi (ekonomik model sabitleri). Motor kodu değildir. Kimlikler kalıcıdır:
// yayımlanmış bir kimlik değiştirilmez veya başka anlama verilmez (kayıt anahtarıdır).
// Tutarlar kuruş; TL ile yazılanlar `TL()` ile çevrilir. Süreler dönem (1 saat) cinsindendir.
// Fiyat eğrisinin gerekçesi ve simülasyon sonuçları: docs/EMPIRE.md.
import type { Branch } from "../production/data.ts";

const TL = (v: number) => Math.round(v * 100);
const MN = (v: number) => TL(v * 1_000_000);
const MR = (v: number) => TL(v * 1_000_000_000);

/** Zaman: bir dönem = 1 saat. Kapalı kalınan sürede en çok 8 dönem işlenir (üretim ağıyla aynı sınır). */
export const PERIOD_MS = 3_600_000;
export const CORP_CATCHUP = 8;
/** Raporlarda tutulan dönem sayısı (son 24 saat). */
export const HIST = 24;
/** Şirket değerlemesinde kazanç çarpanı (dönem): son 24 dönem ortalama kârı × 72. */
export const EARN_MULT = 72;
/** Satış vergisi (%) — mevcut ekonomiyle aynı. */
export const CORP_TAX_PERCENT = 5;
/** Rakip şirket pay sayısı. */
export const SHARES = 1_000_000;

// ── Kademeler ────────────────────────────────────────────────────────────────
export type TierReq = {
  /** Şirket değeri (kuruş). */
  value: number;
  /** Toplam üretim adedi (atölye + ağ + kurumsal tesis). */
  produced: number;
  /** Birikmiş net kâr (kuruş). */
  profit: number;
  employees: number;
  /** Sahip olunan kol (fabrika) sayısı. */
  factories: number;
  /** Teknoloji seviyesi = Ar-Ge seviyeleri toplamı + tesis genişletme seviyeleri / 10. */
  tech: number;
  /** Ticari itibar (0..1000). */
  rep: number;
  /** Herhangi bir sektörde holding pazar payı (baz puan). */
  share: number;
  /** Bağlı şirket, ihracat pazarı ve tamamlanmış mega proje sayıları. */
  subs: number;
  markets: number;
  megas: number;
};
export const TIERS: { id: number; name: string; req: TierReq; perks: string[] }[] = [
  { id: 1, name: "Atölye sahibi", req: req(0, 0, 0, 0, 0, 0, 0, 0), perks: ["Atölye ve sanayi bölgesi"] },
  {
    id: 2, name: "Fabrikatör", req: req(MN(25), 2_000, MN(8), 4, 1, 0, 0, 0),
    perks: ["Kurumsal yapı ve yatırım merkezi", "Tesis genişletme", "Arsa ve kiralama", "Üçüncü taraf lojistik"],
  },
  {
    id: 3, name: "Sanayici", req: req(MN(250), 20_000, MN(80), 150, 3, 4, 350, 300),
    perks: ["Robotik hatlar", "Kendi filon ve dağıtım merkezi", "Güneş ve rüzgâr", "Rakip paylarına yatırım", "Kamu ihaleleri"],
  },
  {
    id: 4, name: "Büyük sanayici", req: req(MR(2), 150_000, MN(700), 800, 5, 12, 500, 1_200),
    perks: ["Şirket devralma", "İhracat pazarları", "Enerji santrali", "Mega projeler (1. grup)"],
  },
  {
    id: 5, name: "Holding sahibi", req: { ...req(MR(15), 800_000, MR(5), 3_000, 7, 24, 650, 2_000), subs: 1 },
    perks: ["Holding genel merkezi", "Merkezi finans ve kaynak transferi", "Birleşmeler", "Mega projeler (2. grup)"],
  },
  {
    id: 6, name: "Uluslararası sanayi devi", req: { ...req(MR(150), 4_000_000, MR(50), 12_000, 8, 40, 800, 3_000), subs: 3, markets: 3, megas: 1 },
    perks: ["Uluslararası sanayi bölgesi arsaları", "Mega projeler (3. grup)", "Prestij koleksiyonu tamamı"],
  },
  {
    id: 7, name: "Sanayi imparatoru", req: { ...req(MR(1_500), 20_000_000, MR(400), 40_000, 8, 60, 950, 4_000), subs: 6, markets: 5, megas: 6 },
    perks: ["İmparatorluk unvanı ve kalıcı prestij"],
  },
];
function req(value: number, produced: number, profit: number, employees: number, factories: number, tech: number, rep: number, share: number): TierReq {
  return { value, produced, profit, employees, factories, tech, rep, share, subs: 0, markets: 0, megas: 0 };
}

// ── Kurumsal tesis (kol başına) ──────────────────────────────────────────────
/**
 * Kol tesisi ekonomisi. `price` birim satış fiyatı; `q` bir üretim hattı seviyesinin dönemlik
 * kapasitesi; `line` ilk hattın bedeli. Birim maliyet payları (temel koşulda, fiyata oranla):
 * malzeme %46, işçilik %16, enerji `kwh × enerji fiyatı` ≈ %8, nakliye (3. taraf) ≈ %6 → vergi
 * öncesi marj ≈ %24, vergi sonrası ≈ %19. İleri kollar hat başına daha çok kazandırır (×1,1^i)
 * ama hat bedeli kolun ölçeğiyle (k) artar. Böylece ilk hat ~150 dönemde, 4. hat ~600 dönemde
 * kendini öder (azalan getiri, docs/EMPIRE.md).
 */
export type FacSpec = { unit: string; price: number; q: number; kwh: number; vol: number; line: number; k: number };
export const FAC: Record<Branch, FacSpec> = {
  furniture: fac("Ofis mobilyası seti", 2_400, 34, 64, 1.2, 1),
  textile: fac("Kumaş topu (100 m)", 1_600, 88, 43, 0.8, 1.6),
  plastics: fac("Ambalaj paleti", 1_900, 127, 51, 0.95, 2.5),
  food: fac("Paketli gıda paleti", 2_200, 194, 59, 1.1, 4),
  metal: fac("Çelik profil (ton)", 3_800, 185, 101, 1.9, 6),
  building: fac("Yapı malzemesi (ton)", 1_300, 892, 35, 0.65, 9),
  electronics: fac("Kontrol modülü kolisi", 9_500, 209, 253, 4.75, 14),
  automotive: fac("Yan sanayi parça seti", 7_800, 400, 208, 3.9, 20),
};
function fac(unit: string, priceTL: number, q: number, kwh: number, vol: number, k: number): FacSpec {
  return { unit, price: TL(priceTL), q, kwh, vol, line: MN(3 * k), k };
}
/** Birim maliyet payları (baz puan, fiyata oranla; temel koşulda). */
export const COST_BPS = { material: 4_600, labor: 1_600 };
/** İthal malzeme payı (kur endeksinden etkilenir). */
export const IMPORT_BPS = 2_500;
/** Temel enerji fiyatı (kuruş/kWh) ve üçüncü taraf nakliye (kuruş/m³). */
export const ENERGY_PRICE = 300;
export const FREIGHT_3PL = TL(120);
/** Tesis sabit gideri: genişletme defter değerinin dönemlik bu baz puanı (bakım ve genel gider). */
export const FAC_OPEX_BPS = 2;
/** Fabrika arsası olmadan tesiste kullanılabilecek alan (slot); her fabrika binası seviyesi +4. */
export const BASE_SLOTS = 4;
export const FACTORY_SLOTS = 4;
/** Depo genişletmesi seviyesi başına stok kapasitesi (dönemlik kapasitenin katı) — 0 seviyede 2 dönemlik. */
export const STOCK_PERIODS = [2, 6, 12, 24, 36, 48];

export type ExpansionId = "hat" | "makine" | "ekipman" | "robot" | "kalite" | "paket" | "iklim" | "depo" | "lojistik";
export type ExpansionSpec = {
  name: string;
  /** Kategori (yatırım merkezi grupları). */
  group: "yatirim" | "operasyon";
  max: number;
  /** İlk seviye bedeli = kolun hat bedeli × bu oran; sonraki seviyeler × growth. */
  costRatio: number;
  growth: number;
  /** Yapım süresi (dönem), seviye başına +%50. */
  build: number;
  /** Kullandığı alan (slot). */
  slots: number;
  tier: number;
  effect: string;
};
export const EXPANSIONS: Record<ExpansionId, ExpansionSpec> = {
  hat: { name: "Yeni üretim hattı", group: "yatirim", max: 8, costRatio: 1, growth: 1.55, build: 2, slots: 1, tier: 2, effect: "Kapasite +1 hat" },
  makine: { name: "Ek makine kapasitesi", group: "yatirim", max: 5, costRatio: 0.8, growth: 1.7, build: 2, slots: 0, tier: 2, effect: "Kapasite +%12" },
  ekipman: { name: "Gelişmiş üretim ekipmanı", group: "yatirim", max: 4, costRatio: 1.2, growth: 1.8, build: 3, slots: 0, tier: 2, effect: "Malzeme −%5, kalite +3" },
  robot: { name: "Robotik üretim hattı", group: "yatirim", max: 4, costRatio: 4, growth: 1.9, build: 6, slots: 1, tier: 3, effect: "Kapasite +%30, işçilik −%22" },
  kalite: { name: "Kalite kontrol merkezi", group: "yatirim", max: 3, costRatio: 1.5, growth: 2, build: 4, slots: 1, tier: 2, effect: "Fiyat +%3, kalite +5, itibar" },
  paket: { name: "Otomatik paketleme", group: "yatirim", max: 3, costRatio: 1, growth: 1.8, build: 3, slots: 0, tier: 2, effect: "İşçilik −%10, kapasite +%6" },
  iklim: { name: "Endüstriyel soğutma ve havalandırma", group: "operasyon", max: 3, costRatio: 0.7, growth: 1.8, build: 2, slots: 0, tier: 2, effect: "Enerji −%10, duruş −%3" },
  depo: { name: "Depo genişletmesi", group: "operasyon", max: 5, costRatio: 0.6, growth: 1.7, build: 2, slots: 1, tier: 2, effect: "Stok kapasitesi artar" },
  lojistik: { name: "Lojistik alanı", group: "operasyon", max: 3, costRatio: 0.9, growth: 1.9, build: 3, slots: 1, tier: 2, effect: "Nakliye −%8, filo yükleme +%15" },
};
export const expansionIds = Object.keys(EXPANSIONS) as ExpansionId[];
/** Genişletme sökülürse bedelin bu yüzdesi geri alınır (kalanı zarar yazılır). */
export const DISMANTLE_PERCENT = 40;

// ── Arazi ve gayrimenkul ─────────────────────────────────────────────────────
export type RegionId = "osb" | "liman" | "serbest" | "teknopark" | "koridor" | "uluslararasi";
export type RegionSpec = {
  name: string;
  /** Parsel fiyatı (kuruş) ve dönemlik kira. */
  price: number;
  rent: number;
  /** Dönemlik değer artışı (baz puan, bileşik değil, en çok +%150). */
  apprBps: number;
  tier: number;
  /** Bölgede alınabilecek en çok parsel. */
  max: number;
  /** Bölge avantajı: nakliye (−bps), ihracat nakliyesi (−bps), Ar-Ge süresi (−bps), enerji verimi (+bps). */
  freightBps: number;
  exportBps: number;
  researchBps: number;
  energyBps: number;
  note: string;
};
/** Değer artışı (apprBps, dönem başına): simülasyonda 4–7 bps/dönem arsa al-tut-sat döngüsünü üretimden getirili kıldı
 * (40 %/30 gün, risksiz); 1–3 bps ile ≈ %7–22/30 gün, üretim yatırımının altında. */
export const REGIONS: Record<RegionId, RegionSpec> = {
  osb: region("Organize sanayi bölgesi", MN(6), 2, 2, 12, 0, 0, 0, 0, "Fabrika ve depo için dengeli seçenek."),
  liman: region("Liman sanayi bölgesi", MN(18), 1, 3, 6, 400, 1_500, 0, 0, "İhracat nakliyesi ucuz."),
  koridor: region("Lojistik koridoru", MN(12), 2, 3, 8, 1_200, 0, 0, 0, "Dağıtım merkezi ve depo için ideal."),
  teknopark: region("Teknopark", MN(40), 3, 3, 4, 0, 0, 2_000, 0, "Ar-Ge süresi kısalır; ileri teknoloji tesisleri."),
  serbest: region("Serbest bölge", MN(90), 2, 4, 6, 600, 2_500, 0, 1_000, "İhracat ve enerji avantajı."),
  uluslararasi: region("Uluslararası sanayi bölgesi", MR(2), 2, 6, 6, 1_000, 4_000, 1_000, 1_000, "Mega projeler ve küresel dağıtım."),
};
function region(name: string, price: number, apprBps: number, tier: number, max: number, freightBps: number, exportBps: number, researchBps: number, energyBps: number, note: string): RegionSpec {
  // Kira: parsel fiyatının dönemlik binde 1,2'si (≈ 830 dönemde satın alma bedeline eşit).
  return { name, price, rent: Math.round((price * 12) / 10_000), apprBps, tier, max, freightBps, exportBps, researchBps, energyBps, note };
}
export const regionIds = Object.keys(REGIONS) as RegionId[];
/** Değer artışı üst sınırı (satın alma bedelinin +%150'si). */
export const APPRECIATION_CAP_BPS = 15_000;
/** Arsa satışında piyasa değerinden alınan komisyon (%). */
export const PARCEL_SALE_FEE = 5;
export const MAX_PARCELS = 40;

export type ParcelUse = "fabrika" | "depo" | "dagitim" | "gunes" | "ruzgar" | "kompleks";
export type UseSpec = { name: string; tier: number; /** Seviye bedeli (1., 2., 3. seviye). */ cost: [number, number, number]; build: number; effect: string; leaseOk: boolean };
export const USES: Record<ParcelUse, UseSpec> = {
  fabrika: { name: "Fabrika binası", tier: 2, cost: [MN(8), MN(20), MN(48)], build: 6, effect: "Bağlı kol tesisine +4 alan", leaseOk: true },
  depo: { name: "Depo", tier: 2, cost: [MN(5), MN(12), MN(30)], build: 3, effect: "Bütün tesislerde stok kapasitesi +%10", leaseOk: true },
  dagitim: { name: "Dağıtım merkezi", tier: 3, cost: [MN(25), MN(60), MN(140)], build: 8, effect: "Nakliye −%6, teslim güvenilirliği +1 puan, filo kapasitesi +%10", leaseOk: true },
  gunes: { name: "Güneş enerjisi tesisi", tier: 3, cost: [MN(30), MN(70), MN(160)], build: 6, effect: "Seviye başına 12.000 kWh/dönem (ortalama)", leaseOk: false },
  ruzgar: { name: "Rüzgâr türbinleri", tier: 3, cost: [MN(55), MN(130), MN(300)], build: 10, effect: "Seviye başına 22.000 kWh/dönem (ortalama)", leaseOk: false },
  kompleks: { name: "Merkezi üretim ve dağıtım kompleksi", tier: 5, cost: [MR(1.2), MR(3), MR(7)], build: 24, effect: "Bütün tesislere +%4 kapasite, nakliye −%5", leaseOk: false },
};
export const useIds = Object.keys(USES) as ParcelUse[];

// ── Lojistik ─────────────────────────────────────────────────────────────────
export type VehicleId = "kamyonet" | "kamyon" | "tir";
/**
 * Araç: dönemlik taşıma kapasitesi (m³), sabit dönem gideri (sürücü + bakım + sigorta),
 * değişken yakıt (kuruş/m³, enerji endeksiyle). Tam dolulukta m³ maliyeti 3. taraf tarifesinin
 * ~%45'i; düşük dolulukta sabit gider yüzünden pahalı.
 */
export const VEHICLES: Record<VehicleId, { name: string; price: number; cap: number; fixed: number; fuel: number; tier: number; resale: number }> = {
  kamyonet: { name: "Kamyonet", price: MN(1.2), cap: 60, fixed: TL(1_800), fuel: TL(22), tier: 2, resale: 50 },
  kamyon: { name: "Kamyon", price: MN(3.5), cap: 220, fixed: TL(4_600), fuel: TL(20), tier: 3, resale: 50 },
  tir: { name: "Tır", price: MN(7.5), cap: 520, fixed: TL(9_000), fuel: TL(18), tier: 3, resale: 50 },
};
export const vehicleIds = Object.keys(VEHICLES) as VehicleId[];
export const MAX_VEHICLES = 400;
/** Teslim güvenilirliği (baz puan): 3. taraf, kendi filo, dağıtım merkezi bonusu. */
export const RELIABILITY = { thirdParty: 9_200, own: 9_700, hub: 100, max: 9_950 };

// ── Enerji ───────────────────────────────────────────────────────────────────
export type EnergyId = "depolama" | "santral" | "verim";
export const ENERGY: Record<EnergyId, { name: string; price: number; tier: number; max: number; kwh: number; maint: number; effect: string }> = {
  depolama: { name: "Endüstriyel enerji depolama", price: MN(40), tier: 3, max: 10, kwh: 0, maint: TL(2_000), effect: "Güneş ve rüzgâr üretiminin %25'ini değerlendirir (birim başına, en çok %100)" },
  santral: { name: "Kombine çevrim enerji santrali", price: MN(650), tier: 4, max: 6, kwh: 320_000, maint: TL(260_000), effect: "Sabit 320.000 kWh/dönem; yakıt enerji endeksine bağlı (piyasanın %55'i)" },
  verim: { name: "Fabrika enerji verimliliği programı", price: MN(15), tier: 2, max: 6, kwh: 0, maint: 0, effect: "Bütün tesislerde enerji tüketimi −%5 (seviye başına, bileşik değil)" },
};
export const energyIds = Object.keys(ENERGY) as EnergyId[];
/** Fazla enerji satışı: piyasa fiyatının %40'ı; dönemde en çok kendi üretimin %30'u satılabilir. */
export const FEED_IN_PERCENT = 40;
export const FEED_IN_CAP_PERCENT = 30;
/** Santral yakıt maliyeti piyasa fiyatına oranı (%). */
export const PLANT_FUEL_PERCENT = 55;
export const ENERGY_RESALE = 60;

// ── Rakipler ─────────────────────────────────────────────────────────────────
export type RivalId =
  | "mese" | "lale" | "pamukova" | "simkes" | "polikent" | "akrilsan" | "bozkir" | "harman"
  | "orsan" | "dokumpas" | "harcli" | "kirectasi" | "devrekart" | "sinyal" | "rotmil" | "krank";
export type Strategy = "agresif" | "dengeli" | "temkinli";
export type RivalSpec = { name: string; branch: Branch; /** Başlangıç kapasitesi (hat eşdeğeri). */ lines: number; q: number; strategy: Strategy; /** Başlangıç borcu / varlık (bps). */ lev: number; seed: number };
export const RIVALS: Record<RivalId, RivalSpec> = {
  mese: { name: "Meşe Konsept Mobilya", branch: "furniture", lines: 9, q: 72, strategy: "dengeli", lev: 2_000, seed: 11 },
  lale: { name: "Lale Ofis Sistemleri", branch: "furniture", lines: 6, q: 66, strategy: "agresif", lev: 4_500, seed: 23 },
  pamukova: { name: "Pamukova Dokuma", branch: "textile", lines: 8, q: 68, strategy: "temkinli", lev: 1_200, seed: 37 },
  simkes: { name: "Simkeş Tekstil", branch: "textile", lines: 7, q: 74, strategy: "dengeli", lev: 3_000, seed: 41 },
  polikent: { name: "Polikent Plastik", branch: "plastics", lines: 9, q: 65, strategy: "agresif", lev: 5_000, seed: 53 },
  akrilsan: { name: "Akrilsan Ambalaj", branch: "plastics", lines: 6, q: 70, strategy: "temkinli", lev: 1_500, seed: 67 },
  bozkir: { name: "Bozkır Gıda", branch: "food", lines: 8, q: 69, strategy: "dengeli", lev: 2_500, seed: 71 },
  harman: { name: "Harman Un Sanayi", branch: "food", lines: 7, q: 64, strategy: "temkinli", lev: 1_000, seed: 83 },
  orsan: { name: "Örsan Metal", branch: "metal", lines: 8, q: 71, strategy: "agresif", lev: 4_000, seed: 97 },
  dokumpas: { name: "Dökümpaş Çelik", branch: "metal", lines: 7, q: 67, strategy: "dengeli", lev: 2_800, seed: 101 },
  harcli: { name: "Harçlı Yapı Malzemeleri", branch: "building", lines: 9, q: 63, strategy: "dengeli", lev: 3_500, seed: 113 },
  kirectasi: { name: "Kireçtaşı Beton", branch: "building", lines: 6, q: 68, strategy: "temkinli", lev: 1_800, seed: 127 },
  devrekart: { name: "Devrekart Elektronik", branch: "electronics", lines: 7, q: 76, strategy: "agresif", lev: 3_800, seed: 131 },
  sinyal: { name: "Sinyal Mikrosistem", branch: "electronics", lines: 6, q: 73, strategy: "dengeli", lev: 2_200, seed: 149 },
  rotmil: { name: "Rotmil Otomotiv", branch: "automotive", lines: 8, q: 72, strategy: "dengeli", lev: 3_200, seed: 151 },
  krank: { name: "Krank Yan Sanayi", branch: "automotive", lines: 6, q: 69, strategy: "agresif", lev: 4_800, seed: 163 },
};
export const rivalIds = Object.keys(RIVALS) as RivalId[];
/** Rakip varlık değeri: kapasite birimi başına kol hat bedelinin bu katı (bina, makine, stok). */
export const RIVAL_ASSET_MULT = 1.6;
/** Rakip kapasitesi başlangıcın en çok bu katına büyür, en az bu oranına küçülür. */
export const RIVAL_CAP_MAX = 3.5;
export const RIVAL_CAP_MIN = 0.4;
/** Kontrol primi (baz puan) ve pay alım-satım farkı. */
export const CONTROL_PREMIUM = 3_000;
export const SPREAD_BPS = 200;
/** Piyasadan alınabilecek en çok pay (devralma teklifi dışında): %49. */
export const MARKET_STAKE_MAX = 490_000;
/** Bağlı şirket satışı: değerlemenin %90'ı. Birleşme maliyeti: değerin %5'i. */
export const SUB_SALE_PERCENT = 90;
export const MERGE_COST_PERCENT = 5;
/** Birleşmede bağlı şirket kapasitesinin tesise geçen oranı (%). */
export const MERGE_CAP_PERCENT = 80;
/** Yeniden yapılandırma: değerin %4'ü gider; maliyet tabanı −%6, kapasite −%8 (en çok 3 kez). */
export const RESTRUCTURE_COST_PERCENT = 4;
/** Holding: en çok bağlı şirket (genel merkez seviyesine göre) ve genel merkez bedelleri. */
export const HQ_COST = [0, MR(1.5), MR(6), MR(20)];
export const MAX_SUBS = [2, 4, 7, 10];
/** Holding sinerjisi: bağlı şirket maliyet tabanı −%2 / genel merkez seviyesi. */
export const HQ_SYNERGY_BPS = 200;

// ── Kurumsal müşteriler, ihale ve ihracat ────────────────────────────────────
export const CLIENTS: { name: string; kind: "kurumsal" | "kamu" | "dagitici"; bias: number }[] = [
  { name: "Marmara Perakende Zinciri", kind: "kurumsal", bias: 0 },
  { name: "Anadolu Konut Kooperatifi", kind: "kurumsal", bias: -0.03 },
  { name: "Kuzey Otel ve Tatil Grubu", kind: "kurumsal", bias: 0.05 },
  { name: "Delta Beyaz Eşya Üretim", kind: "kurumsal", bias: 0.02 },
  { name: "Ege Tarım Kooperatifleri Birliği", kind: "kurumsal", bias: -0.02 },
  { name: "Başkent Ofis Parkları", kind: "kurumsal", bias: 0.04 },
  { name: "Trakya Araç Montaj", kind: "kurumsal", bias: 0.03 },
  { name: "Güney Hastane Grubu", kind: "kurumsal", bias: 0.01 },
  { name: "Büyükşehir altyapı ihalesi", kind: "kamu", bias: -0.06 },
  { name: "Kamu hastaneleri tedarik ihalesi", kind: "kamu", bias: -0.04 },
  { name: "Okul donatım ihalesi", kind: "kamu", bias: -0.05 },
  { name: "Toplu konut ihalesi", kind: "kamu", bias: -0.07 },
  { name: "Avrasya Dağıtım", kind: "dagitici", bias: 0.02 },
  { name: "Körfez Ticaret Ortaklığı", kind: "dagitici", bias: 0.04 },
];
/** Aynı anda yürütülebilecek kurumsal sözleşme (kademe 2..7). */
export const MAX_CONTRACTS = [0, 0, 2, 4, 6, 8, 10, 12];
/** Teklif yenileme aralığı (dönem) ve liste uzunluğu. */
export const OFFER_EVERY = 6;
export const OFFER_COUNT = 4;
/** Karşı teklif artışı (%). */
export const CORP_COUNTER_PERCENT = 8;

export type MarketId = "balkan" | "avrupa" | "ortadogu" | "afrika" | "asya" | "amerika";
export type MarketSpec = {
  name: string;
  tier: number;
  /** Giriş bedeli (gider): pazarlama, hukuk, temsilcilik. */
  entry: number;
  cert: CertId | "";
  /** İç pazar fiyatına oran (%), nakliye (fiyatın %'si), gümrük (%), talep (iç pazar talebinin %'si). */
  priceP: number;
  freightP: number;
  tariffP: number;
  demandP: number;
};
export const MARKETS: Record<MarketId, MarketSpec> = {
  balkan: { name: "Balkanlar", tier: 4, entry: MN(120), cert: "iso9001", priceP: 104, freightP: 5, tariffP: 2, demandP: 20 },
  ortadogu: { name: "Orta Doğu", tier: 4, entry: MN(250), cert: "iso9001", priceP: 108, freightP: 7, tariffP: 4, demandP: 30 },
  afrika: { name: "Kuzey Afrika", tier: 4, entry: MN(300), cert: "", priceP: 102, freightP: 9, tariffP: 6, demandP: 35 },
  avrupa: { name: "Avrupa Birliği", tier: 5, entry: MR(1.2), cert: "ce", priceP: 122, freightP: 8, tariffP: 0, demandP: 45 },
  asya: { name: "Orta ve Doğu Asya", tier: 6, entry: MR(4), cert: "iso14001", priceP: 112, freightP: 14, tariffP: 5, demandP: 70 },
  amerika: { name: "Kuzey Amerika", tier: 6, entry: MR(9), cert: "iso50001", priceP: 130, freightP: 16, tariffP: 4, demandP: 60 },
};
export const marketIds = Object.keys(MARKETS) as MarketId[];

export type CertId = "iso9001" | "iso14001" | "ce" | "iso50001" | "iatf";
export const CERTS: Record<CertId, { name: string; price: number; tier: number; upkeep: number; effect: string }> = {
  iso9001: { name: "ISO 9001 kalite yönetimi", price: MN(5), tier: 2, upkeep: TL(1_500), effect: "Kurumsal müşterilerin çoğu ister; itibar +40" },
  iso14001: { name: "ISO 14001 çevre yönetimi", price: MN(18), tier: 3, upkeep: TL(4_000), effect: "Kamu ihaleleri ve Asya pazarı; itibar +40" },
  ce: { name: "CE uygunluk işareti", price: MN(30), tier: 4, upkeep: TL(6_000), effect: "Avrupa pazarı; itibar +30" },
  iso50001: { name: "ISO 50001 enerji yönetimi", price: MN(45), tier: 4, upkeep: TL(8_000), effect: "Enerji tüketimi −%4; Kuzey Amerika" },
  iatf: { name: "IATF 16949 otomotiv kalite", price: MN(80), tier: 4, upkeep: TL(14_000), effect: "Otomotiv sözleşmeleri, otomotiv fiyatı +%4" },
};
export const certIds = Object.keys(CERTS) as CertId[];

// ── Ar-Ge ────────────────────────────────────────────────────────────────────
export type ResearchId = "malzeme" | "enerji" | "otomasyon" | "kalite" | "lojistik" | "urun";
/** Seviye bedeli = base × growth^seviye (gider), süre = build × (1 + seviye / 2) dönem. 10 seviye. */
export const RESEARCH: Record<ResearchId, { name: string; base: number; growth: number; build: number; tier: number; effect: string }> = {
  malzeme: { name: "Malzeme verimliliği", base: MN(4), growth: 2.1, build: 4, tier: 2, effect: "Malzeme maliyeti −%2 / seviye" },
  enerji: { name: "Enerji verimliliği", base: MN(3), growth: 2.1, build: 4, tier: 2, effect: "Enerji tüketimi −%3 / seviye" },
  otomasyon: { name: "Otomasyon yazılımı", base: MN(5), growth: 2.15, build: 5, tier: 2, effect: "İşçilik −%3 / seviye" },
  kalite: { name: "Kalite mühendisliği", base: MN(4), growth: 2.1, build: 4, tier: 2, effect: "Kalite +2 / seviye" },
  lojistik: { name: "Rota optimizasyonu", base: MN(3), growth: 2.05, build: 3, tier: 3, effect: "Nakliye −%3 / seviye" },
  urun: { name: "Ürün geliştirme", base: MN(6), growth: 2.2, build: 6, tier: 3, effect: "Satış fiyatı +%1,5 / seviye" },
};
export const researchIds = Object.keys(RESEARCH) as ResearchId[];
export const RESEARCH_MAX = 10;

// ── Mega projeler ────────────────────────────────────────────────────────────
export type MegaId =
  | "megafabrika" | "lojistikmerkezi" | "enerjikompleksi" | "arastirma" | "kampus"
  | "genelmerkez" | "ihracatmerkezi" | "entegre" | "uluslararasibolge" | "sanayisehri" | "kureselag";
/** Aşamalar: arazi, inşaat, ekipman, personel, işletmeye alma (bedel payları %, süre payları). */
export const MEGA_PHASES: { name: string; costP: number; timeP: number }[] = [
  { name: "Arazi", costP: 10, timeP: 10 },
  { name: "İnşaat", costP: 40, timeP: 40 },
  { name: "Ekipman", costP: 30, timeP: 25 },
  { name: "Personel", costP: 10, timeP: 10 },
  { name: "İşletmeye alma", costP: 10, timeP: 15 },
];
export type MegaSpec = { name: string; cost: number; /** Toplam süre (dönem). */ time: number; tier: number; prestige: number; branch: boolean; effect: string };
export const MEGAS: Record<MegaId, MegaSpec> = {
  megafabrika: { name: "Tam otomatik mega fabrika", cost: MR(6), time: 96, tier: 4, prestige: 60, branch: true, effect: "Seçilen kolda kapasite +%35, işçilik −%15" },
  lojistikmerkezi: { name: "Dev lojistik merkezi", cost: MR(4), time: 72, tier: 4, prestige: 40, branch: false, effect: "Nakliye −%20, teslim güvenilirliği +1,5 puan" },
  arastirma: { name: "Araştırma merkezi", cost: MR(5), time: 96, tier: 4, prestige: 50, branch: false, effect: "Ar-Ge bedeli −%25, süre −%30" },
  enerjikompleksi: { name: "Büyük enerji kompleksi", cost: MR(14), time: 120, tier: 5, prestige: 70, branch: false, effect: "+1.500.000 kWh/dönem, bakım düşük" },
  kampus: { name: "Teknoloji kampüsü", cost: MR(18), time: 120, tier: 5, prestige: 80, branch: false, effect: "Bütün tesislerde kalite +6, fiyat +%3" },
  genelmerkez: { name: "Holding genel merkezi kulesi", cost: MR(25), time: 144, tier: 5, prestige: 150, branch: false, effect: "Bağlı şirket sınırı +3, holding sinerjisi +%3, itibar +100" },
  ihracatmerkezi: { name: "İhracat merkezi", cost: MR(30), time: 144, tier: 6, prestige: 90, branch: false, effect: "İhracat talebi +%30, ihracat nakliyesi −%35" },
  entegre: { name: "Entegre üretim kompleksi", cost: MR(70), time: 192, tier: 6, prestige: 120, branch: false, effect: "Bütün tesislerde malzeme −%8, kapasite +%10" },
  uluslararasibolge: { name: "Uluslararası sanayi bölgesi", cost: MR(120), time: 216, tier: 6, prestige: 160, branch: false, effect: "Bütün pazarlarda talep +%25; uluslararası parsel sınırı +6" },
  sanayisehri: { name: "Çok sektörlü sanayi şehri", cost: MR(350), time: 288, tier: 6, prestige: 300, branch: false, effect: "Bütün tesislerde kapasite +%20, sektör talebi +%10, itibar +150" },
  kureselag: { name: "Uluslararası sanayi ağı", cost: MR(900), time: 360, tier: 6, prestige: 500, branch: false, effect: "İhracat talebi ×2, ihracat fiyatı +%6" },
};
export const megaIds = Object.keys(MEGAS) as MegaId[];

// ── Prestij ──────────────────────────────────────────────────────────────────
export type PrestigeId =
  | "kurumsalkimlik" | "filorengi" | "cephe" | "muze1" | "muze2" | "muze3" | "lobi" | "heykel" | "cati" | "imparatorluk";
export const PRESTIGE: Record<PrestigeId, { name: string; price: number; tier: number; points: number; effect: string }> = {
  kurumsalkimlik: { name: "Kurumsal kimlik ve tabela", price: MN(20), tier: 2, points: 10, effect: "Fabrika tabelaları ve kurumsal renkler" },
  filorengi: { name: "Filo kurumsal boyası", price: MN(60), tier: 3, points: 15, effect: "Kamyonlar şirket renginde" },
  cephe: { name: "Özel fabrika cephe tasarımı", price: MN(300), tier: 4, points: 30, effect: "Tesis binalarında mimari cephe" },
  muze1: { name: "Endüstri koleksiyonu: buhar makinesi", price: MN(500), tier: 4, points: 25, effect: "Fabrika avlusunda sergi" },
  lobi: { name: "Genel merkez lobisi ve showroom", price: MR(1.5), tier: 5, points: 45, effect: "Holding binasında showroom" },
  muze2: { name: "Endüstri koleksiyonu: ilk CNC tezgâhı", price: MR(3), tier: 5, points: 40, effect: "Koleksiyona ikinci parça" },
  heykel: { name: "Sanayi anıtı", price: MR(8), tier: 6, points: 70, effect: "Meydanda büyük çelik anıt" },
  muze3: { name: "Endüstri koleksiyonu: ilk montaj robotu", price: MR(12), tier: 6, points: 60, effect: "Koleksiyon tamamlanır" },
  cati: { name: "Kule çatı helikopter pisti", price: MR(30), tier: 6, points: 90, effect: "Genel merkez kulesine helipad" },
  imparatorluk: { name: "İmparatorluk arşivi ve sanayi müzesi", price: MR(150), tier: 7, points: 200, effect: "Sanayi imparatorunun kalıcı müzesi" },
};
export const prestigeIds = Object.keys(PRESTIGE) as PrestigeId[];

// ── Kriz ve kurtarma ─────────────────────────────────────────────────────────
/** Borç yapılandırma: vade ×2 (en çok 60 taksit), kalan anaparanın %8'i ek faiz; 24 dönemde bir. */
export const LOAN_RESTRUCTURE = { termMult: 2, maxLeft: 60, extraInterestPercent: 8, every: 24 };
/**
 * Kurtarma kredisi: kredi notu veya limit yetmediğinde teminatlı (arsa piyasa değeri + kurumsal
 * defter değerinin yarısı) finansman. En çok teminatın %40'ı, faiz büyüme kredisinin 1,5 katı.
 */
/** Aynı anda süren yapım işi (mega projeler hariç), kademeye göre (dizin = kademe). */
export const BUILD_SLOTS = [0, 0, 2, 3, 4, 5, 6, 8];
/** Aynı anda süren mega proje aşaması. */
export const MEGA_SLOTS = 2;
export const RESCUE = { collateralPercent: 40, maxCashRatio: 2_000 };
