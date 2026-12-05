// Kurumsal katman (şirket imparatorluğu) kayıt şeması. Bu dosya KAYIT SÖZLEŞMESİDİR:
// alan adları ve anlamları yayımlandıktan sonra değiştirilmez; yeni alan eklenirse `upgradeCorp`
// eksik alanı doldurur. Tutarlar kuruş (güvenli tam sayı), zaman birimi "dönem" (1 saat).
// Ayrıntılı ekonomik model: docs/EMPIRE.md.
import type { Branch } from "../production/data.ts";
import type {
  CertId,
  EnergyId,
  ExpansionId,
  MarketId,
  MegaId,
  ParcelUse,
  PrestigeId,
  RegionId,
  ResearchId,
  RivalId,
  VehicleId,
} from "./data.ts";

export type { Branch };

/** Tesis üretim modu (alternatif üretim stratejisi). */
export type FacMode = "standart" | "ekonomik" | "premium";
/** Bir dönemin tesis sonuçları (rapor ve 3B sahne için; hesap kaynağı değildir). */
export type FacPeriod = {
  /** Üretilen, iç pazarda satılan, sözleşmeye teslim edilen, ihraç edilen adet. */
  made: number;
  sold: number;
  con: number;
  exp: number;
  /** Dönem satış hasılatı ve satılan malın maliyeti + lojistik (kuruş). */
  rev: number;
  cost: number;
};
/** Sahip olunan bir kolun kurumsal tesisi (kol sahipliği: production/engine `branchOwned`). */
export type Facility = {
  /** Genişletme seviyeleri. */
  lv: Record<ExpansionId, number>;
  /** Birleşmeyle devralınan kapasite (adet/dönem). */
  acq: number;
  /** Kadro düzeyi (%): 60, 80 veya 100. Gider azaltma = kapasite de düşer. */
  staff: number;
  /** Geçici kapatma: üretim yok, sabit giderin %20'si sürer. */
  closed: boolean;
  mode: FacMode;
  /** Satılmamış kurumsal ürün stoğu (adet) ve kayıtlı maliyeti. qty=0 ⇔ cost=0. */
  stock: number;
  cost: number;
  /** Aktifleştirilmiş genişletme bedeli (defter değeri). */
  book: number;
  /** Son 24 dönemin faaliyet kârı (işaretli; en yenisi sonda). */
  hist: number[];
  last: FacPeriod;
};
/** Arsa: satın alınmış (aktif) veya kiralık (gider). */
export type Parcel = {
  id: string;
  region: RegionId;
  own: "buy" | "lease";
  /** Satın alma bedeli (kiralıkta 0). Defter değeri; piyasa değeri bölge değer artışıyla hesaplanır. */
  paid: number;
  /** Alındığı/kiralandığı dönem. */
  since: number;
  /** Üzerindeki yapı ("" = boş). */
  use: ParcelUse | "";
  /** Yapı seviyesi (0 = boş, 1..3). */
  lv: number;
  /** Fabrika binası hangi kolun tesisine bağlı ("" diğer yapılarda). */
  branch: Branch | "";
  /** Yapıların defter değeri. */
  bbook: number;
  /** Kira ödenemeyen üst üste dönem (3 olunca kira sona erer). */
  missed: number;
};
/** Süren yapım işi (genişletme, arsa yapısı, enerji, Ar-Ge, mega proje aşaması, prestij). */
export type Build = {
  id: string;
  kind: "exp" | "parcel" | "energy" | "research" | "mega" | "prestige";
  /** Hedef anahtarı: "furniture:hat", parsel kimliği, enerji/araştırma/mega/prestij kimliği. */
  key: string;
  /** Bittiği dönem (bu dönem işlenince etkisi başlar). */
  done: number;
  /** Ödenen bedel (yapım sırasında hedef defterinde/giderde zaten kayıtlı; bilgi amaçlı). */
  cost: number;
};
export type ContractKind = "tedarik" | "toplu" | "ozel" | "ihale" | "ihracat";
/** Kurumsal müşteri teklifi. */
export type CorpOffer = {
  id: string;
  kind: ContractKind;
  /** data.ts CLIENTS dizini. */
  client: number;
  branch: Branch;
  /** Dönem başına adet (toplu siparişte toplam adet). */
  qty: number;
  /** Süre (dönem). Toplu siparişte teslim için süre. */
  periods: number;
  /** Birim fiyat (kuruş). İhracatta TL karşılığı teslim döneminin kuruyla değişir (fx). */
  price: number;
  /** Eksik teslimde eksik değerin bu baz puanı ceza. */
  penalty: number;
  /** Gereken ticari itibar ve sertifika/pazar. */
  minRep: number;
  cert: CertId | "";
  market: MarketId | "";
  /** Teklifin geçerli olduğu son dönem. */
  expires: number;
  /** Karşı teklifte kabul edilecek en yüksek birim fiyat (gizli). */
  ceiling: number;
  /** Karşı teklif yapıldı mı (bir kez). */
  countered: boolean;
};
export type Contract = {
  id: string;
  kind: ContractKind;
  client: number;
  branch: Branch;
  qty: number;
  periods: number;
  price: number;
  penalty: number;
  market: MarketId | "";
  /** Başladığı dönem ve kalan dönem. */
  start: number;
  left: number;
  /** Teslim edilen ve eksik kalan toplam adet. */
  delivered: number;
  short: number;
};
export type SubPolicy = "buyu" | "koru" | "kucult";
/** Rakip şirketin dinamik durumu (statik bilgiler data.ts RIVALS). */
export type Rival = {
  id: RivalId;
  /** Şu anki ana sektörü (pazar değiştirebilir). */
  branch: Branch;
  /** Kapasite (adet/dönem). */
  cap: number;
  /** Kalite 40..100. */
  q: number;
  /** Şirket kasası ve borcu (kuruş, ≥ 0). Oyuncunun varlığı değildir. */
  cash: number;
  debt: number;
  /** Son 24 dönem kârı (işaretli). */
  hist: number[];
  /** Son dönem satılan adet. */
  sold: number;
  /** Oyuncunun sahip olduğu pay (0..SHARES) ve bunların defter maliyeti. */
  own: number;
  paid: number;
  /** "bagimsiz": rakip; "bagli": oyuncunun %100 bağlı şirketi; "birlesti": oyuncu tesisine katıldı. */
  status: "bagimsiz" | "bagli" | "birlesti";
  /** Bağlı şirkete konan ve geri çekilmemiş sermaye (defter değerine eklenir). */
  inj: number;
  /** Bağlı şirket politikası ve kâr dağıtım oranı (baz puan). */
  policy: SubPolicy;
  payout: number;
  /** Yeniden yapılandırma sayısı (maliyet tabanı düşer). */
  restr: number;
  /** Pazar değiştirme sayısı. */
  pivots: number;
  /** Pazarlıkta karşı fiyat (pay başına kuruş) ve geçerlilik dönemi; 0 = yok. */
  ask: number;
  askUntil: number;
  /** Pazarlık denemeleri ve sayım dönemi (24 dönemde en çok 3). */
  tries: number;
  triesPd: number;
};
export type MegaState = {
  /** Tamamlanan aşama sayısı (0..5). */
  ph: number;
  /** Aktifleştirilmiş bedel. */
  book: number;
  /** Kol seçen projelerde (mega fabrika) seçilen kol. */
  branch: Branch | "";
};
/** Kurumsal kâr/zarar kalemleri (birikimli, ≥ 0). */
export type CorpLedger = {
  /** İç pazar, sözleşme ve ihracat hasılatı. */
  rev: number;
  con: number;
  exp: number;
  /** Satılan malın maliyeti (malzeme, işçilik, satın alınan enerji). */
  cogs: number;
  /** Satış vergisi (%5). */
  tax: number;
  /** Tesis sabit giderleri (kadro dışı genel gider, bakım). */
  opex: number;
  /** Nakliye: üçüncü taraf lojistik + filonun yakıt ve bakımı + dağıtım merkezi işletmesi. */
  logi: number;
  /** Arsa kirası. */
  rent: number;
  /** Enerji tesisi işletme ve bakım. */
  emaint: number;
  /** Ar-Ge, sertifika, pazara giriş ve yeniden yapılandırma giderleri. */
  res: number;
  cert: number;
  restr: number;
  /** Sözleşme cezaları. */
  pen: number;
  /** Alınan temettü (pay ve bağlı şirket), enerji fazlası satışı. */
  div: number;
  esale: number;
  /** Varlık satışında gerçekleşen kazanç ve zarar. */
  gain: number;
  loss: number;
};
/** Bir dönemin nakit akışı özeti (rapor). */
export type PeriodFlow = { pd: number; op: number; capex: number; disp: number };
export type Corp = {
  /** Şema sürümü. */
  v: 1;
  /** Kurumsal yapıya geçildi mi (corpFound). Geçilmeden dönem işlenmez, rakipler bekler. */
  on: boolean;
  /** İşlenen son dönem. */
  pd: number;
  /** Ulaşılan en yüksek kademe (1..7; düşmez). */
  tier: number;
  seq: number;
  /** Ticari itibar 0..1000. */
  rep: number;
  /** Kurumsal tesislerde üretilen toplam adet (kademe ölçütü). */
  made: number;
  fac: Partial<Record<Branch, Facility>>;
  parcels: Parcel[];
  fleet: Record<VehicleId, number>;
  /** Filo defter değeri. */
  fbook: number;
  /** Arazisiz enerji yatırımları (depolama, santral, verimlilik) adetleri ve defter değeri. */
  energy: Record<EnergyId, number>;
  ebook: number;
  builds: Build[];
  offers: CorpOffer[];
  offPd: number;
  contracts: Contract[];
  rivals: Rival[];
  /** Holding genel merkezi seviyesi (0 = holding yok) ve defter değeri. */
  hq: number;
  hqbook: number;
  mega: Partial<Record<MegaId, MegaState>>;
  res: Partial<Record<ResearchId, number>>;
  certs: CertId[];
  markets: MarketId[];
  prestige: PrestigeId[];
  pbook: number;
  /** Son borç yapılandırma dönemi (0 = hiç). */
  restrPd: number;
  pl: CorpLedger;
  /** Son 24 dönemin nakit akışı. */
  flow: PeriodFlow[];
  /** Son dönem sektör pazarı: talep, oyuncu tesisi satışı, holding (bağlı şirketler dahil) satışı. */
  mkt: Partial<Record<Branch, { d: number; p: number; h: number }>>;
};

export type CorpCommand =
  | "corpFound"
  | "corpTick"
  | "expBuild"
  | "expSell"
  | "facMode"
  | "facStaff"
  | "facClose"
  | "facOpen"
  | "parcelBuy"
  | "parcelLease"
  | "parcelBuild"
  | "parcelSell"
  | "fleetBuy"
  | "fleetSell"
  | "energyBuild"
  | "energySell"
  | "offerAccept"
  | "offerCounter"
  | "offerDecline"
  | "tenderBid"
  | "marketEnter"
  | "certBuy"
  | "research"
  | "stakeBuy"
  | "stakeSell"
  | "takeover"
  | "subPolicy"
  | "subInject"
  | "subSweep"
  | "subRestructure"
  | "subSell"
  | "subMerge"
  | "holdingFound"
  | "megaStart"
  | "prestigeBuy"
  | "loanRestructure"
  | "rescueLoan";
export const CORP_COMMANDS: CorpCommand[] = [
  "corpFound", "corpTick", "expBuild", "expSell", "facMode", "facStaff", "facClose", "facOpen",
  "parcelBuy", "parcelLease", "parcelBuild", "parcelSell", "fleetBuy", "fleetSell", "energyBuild", "energySell",
  "offerAccept", "offerCounter", "offerDecline", "tenderBid", "marketEnter", "certBuy", "research",
  "stakeBuy", "stakeSell", "takeover", "subPolicy", "subInject", "subSweep", "subRestructure", "subSell", "subMerge",
  "holdingFound", "megaStart", "prestigeBuy", "loanRestructure", "rescueLoan",
];
/** Kurumsal komut bağımsız değişkenleri (workshop.ts `Arg` ile birleşir: qty, id, quote ortak). */
export type CorpArg = {
  branch?: Branch;
  exp?: ExpansionId;
  mode?: FacMode;
  region?: RegionId;
  parcel?: string;
  use?: ParcelUse;
  vehicle?: VehicleId;
  energy?: EnergyId;
  market?: MarketId;
  cert?: CertId;
  research?: ResearchId;
  rival?: RivalId;
  policy?: SubPolicy;
  /** Kâr dağıtım oranı (baz puan) veya yeni fiyat (kuruş) veya tutar (kuruş). */
  payout?: number;
  price?: number;
  amount?: number;
  mega?: MegaId;
  prestige?: PrestigeId;
};

/** 3B sahne ve arayüz için salt okunur kurumsal görünüm (view.ts `empireView`). Eksik/bozuk kayıtta boş. */
export type EmpireView = {
  on: boolean;
  tier: number;
  facilities: {
    branch: Branch;
    hat: number;
    makine: number;
    robot: number;
    kalite: number;
    paket: number;
    iklim: number;
    depo: number;
    lojistik: number;
    closed: boolean;
    /** Son dönem kullanım oranı 0..1. */
    util: number;
  }[];
  parcels: { id: string; region: RegionId; use: ParcelUse | ""; lv: number; branch: Branch | "" }[];
  fleet: Record<VehicleId, number>;
  energy: { gunes: number; ruzgar: number; depolama: number; santral: number };
  hq: number;
  megas: { id: MegaId; ph: number }[];
  prestige: PrestigeId[];
  /** Süren yapımlar (sahnede iskele/vinç). */
  builds: { kind: Build["kind"]; key: string }[];
};
