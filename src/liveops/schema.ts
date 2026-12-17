// LiveOps uzaktan yapılandırma sözleşmesi (v1). TEK KAYNAK: hem oyun istemcisi hem Cloudflare Worker bu
// dosyayı kullanır (Worker wrangler ile paketler). Saf TypeScript, yalnız silinebilir tip sözdizimi; Node
// testleri doğrudan içe aktarır. Para birimi kuruştur (1 TL = 100). Çarpanlar baz puandır (10000 = 1×).
//
// Güvenlik ilkesi: sınırlar burada sabittir; sunucu sınır dışını REDDEDER, istemci de aynı doğrulamayı yapar
// ve geçersiz belgeyi bütünüyle yok sayıp son geçerli yapılandırmada kalır. Yönetici anahtarı ele geçirilse
// bile oyuncu ekonomisi bu sınırların dışına itilemez. Sınırları değiştirmek normal sürüm (build) gerektirir.

export const LIVEOPS_SCHEMA = 1 as const;
export const TL = 100;
export const BPS = 10_000;

export const BRANCHES = ["furniture", "textile", "plastics", "food", "metal", "building", "electronics", "automotive", "fashion"] as const;
export type BranchId = (typeof BRANCHES)[number];
export const TASK_IDS = ["sell", "deliver", "batch"] as const;
export type QuestId = (typeof TASK_IDS)[number];
export const EFFECT_KINDS = ["price", "cost", "time", "adCoin", "login"] as const;
export type EffectKind = (typeof EFFECT_KINDS)[number];
export const ANNOUNCE_LEVELS = ["info", "event", "warning"] as const;

/** Güvenli aralıklar. Değişiklik = ekonomi kararı (Opus) + yeni build. */
export const LIMITS = {
  adCoin: { min: 500 * TL, max: 35_000 * TL },
  reward: { min: 0, max: 50_000 * TL },
  questGoal: { min: 1, max: 500 },
  /** Fiyat, hammadde, süre, makine, bakım çarpanları (0,5×–2×). */
  bps: { min: 5_000, max: 20_000 },
  /** Etkinlik etkisi tek başına; etkin toplam yine `bps` (ödüllerde ilgili tutar sınırı) ile kırpılır. */
  effectBps: { min: 5_000, max: 30_000 },
  orderBonusBps: { min: 10_000, max: 13_000 },
  orderQty: { min: 1, max: 50 },
  /** Etkinlik/sipariş/duyuru penceresi en fazla 14 gün. */
  windowMs: 14 * 86_400_000,
  items: 200,
  machines: 100,
  orders: 2,
  events: 10,
  announcements: 5,
  idLen: 40,
  titleLen: 60,
  bodyLen: 280,
} as const;

export type Bps = number;
export type BpsMap = { all: Bps; byKey: Record<string, Bps> };
export type Econ = {
  /** Ödüllü reklam "Ücretsiz sermaye" tutarı (kuruş). Varsayılan 3.000 TL. */
  adCoin: number;
  /** 7 günlük giriş serisi (kuruş). */
  loginRewards: number[];
  /** Günlük ücretsiz paket (kuruş). */
  freePack: number;
  /** Ürün satış fiyatı: tümü + kol (BranchId) ya da ürün kimliğine göre. Kol ve ürün birlikte çarpılır. */
  price: { all: Bps; branch: Partial<Record<BranchId, Bps>>; item: Record<string, Bps> };
  /** Hammadde alış maliyeti: tümü + hammadde kimliği. */
  rawCost: BpsMap;
  /** Üretim süresi: tümü + kol. Yalnız yeni başlayan işlere uygulanır. */
  time: { all: Bps; branch: Partial<Record<BranchId, Bps>> };
  /** Yeni makine/hat/tesis satın alma fiyatı: tümü + makine kimliği. Satın alınmış varlıklar etkilenmez. */
  machine: BpsMap;
  /** Bakım ve onarım maliyetleri. */
  upkeep: Bps;
};
export type QuestOverride = { id: QuestId; enabled: boolean; goal: number; reward: number };
export type SpecialOrder = { id: string; title: string; item: string; qty: number; bonusBps: Bps; from: number; to: number };
export type LiveEffect = { kind: EffectKind; target: "all" | BranchId | string; bps: Bps };
export type LiveEvent = { id: string; type: "event" | "campaign"; title: string; body: string; from: number; to: number; effects: LiveEffect[] };
export type Announcement = { id: string; level: (typeof ANNOUNCE_LEVELS)[number]; title: string; body: string; from: number; to: number };

export type LiveConfig = {
  schema: typeof LIVEOPS_SCHEMA;
  /** Sunucunun atadığı artan sürüm; 0 = gömülü varsayılan. */
  version: number;
  /** Bu yapılandırmayı uygulayabilecek en düşük/en yüksek uygulama sürümü (semver "1.2.1"); null = sınırsız. */
  minApp: string;
  maxApp: string | null;
  econ: Econ;
  quests: QuestOverride[];
  orders: SpecialOrder[];
  events: LiveEvent[];
  announcements: Announcement[];
};

/** Bugünkü oyunla birebir aynı değerler (tests/liveops-schema.test.mjs rewards.ts ile eşitliği doğrular). */
export const DEFAULT_CONFIG: LiveConfig = Object.freeze({
  schema: LIVEOPS_SCHEMA,
  version: 0,
  minApp: "0.0.0",
  maxApp: null,
  econ: {
    adCoin: 3000 * TL,
    loginRewards: [1000, 1500, 2000, 2500, 3000, 4000, 8000].map((v) => v * TL),
    freePack: 3000 * TL,
    price: { all: BPS, branch: {}, item: {} },
    rawCost: { all: BPS, byKey: {} },
    time: { all: BPS, branch: {} },
    machine: { all: BPS, byKey: {} },
    upkeep: BPS,
  },
  quests: [
    { id: "sell", enabled: true, goal: 20, reward: 2000 * TL },
    { id: "deliver", enabled: true, goal: 1, reward: 3000 * TL },
    { id: "batch", enabled: true, goal: 2, reward: 2000 * TL },
  ],
  orders: [],
  events: [],
  announcements: [],
}) as LiveConfig;

export type Catalog = { items?: ReadonlySet<string>; raws?: ReadonlySet<string>; machines?: ReadonlySet<string> };
export type Validation = { ok: true; config: LiveConfig; warnings: string[] } | { ok: false; errors: string[] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const SEMVER = /^\d{1,3}\.\d{1,3}\.\d{1,3}$/;
const ID = /^[a-z0-9][a-z0-9_.-]*$/i;

export function cmpVersion(a: string, b: string): number {
  const x = a.split(".").map(Number);
  const y = b.split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0) ? -1 : 1;
  return 0;
}

/** Uygulama sürümü bu yapılandırmayla uyumlu mu? */
export function compatible(c: Pick<LiveConfig, "minApp" | "maxApp">, appVersion: string): boolean {
  if (!SEMVER.test(appVersion)) return false;
  return cmpVersion(appVersion, c.minApp) >= 0 && (c.maxApp === null || cmpVersion(appVersion, c.maxApp) <= 0);
}

/**
 * Belgeyi KATI doğrular: bilinmeyen alan, eksik alan, sınır dışı değer veya bilinmeyen kimlik = hata.
 * Kırpma YOK; geçersiz belge bütünüyle reddedilir. `catalog` verilirse ürün/hammadde/makine kimlikleri
 * oyun kataloğuna karşı denetlenir (istemci her zaman verir; sunucu dışa aktarılmış kimlik listesini verir).
 */
export function validateConfig(raw: unknown, catalog: Catalog = {}): Validation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const err = (p: string, m: string) => void errors.push(p + ": " + m);
  const keys = (p: string, o: Record<string, unknown>, allowed: readonly string[]) => {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) err(p, "bilinmeyen alan '" + k + "'");
    for (const k of allowed) if (!Object.hasOwn(o, k)) err(p, "eksik alan '" + k + "'");
  };
  const int = (p: string, v: unknown, min: number, max: number) => {
    if (!Number.isSafeInteger(v)) return err(p, "tam sayı olmalı");
    if ((v as number) < min || (v as number) > max) err(p, min + "–" + max + " aralığında olmalı");
  };
  const str = (p: string, v: unknown, max: number, re?: RegExp) => {
    if (typeof v !== "string" || v.trim() === "" || v.length > max) return err(p, "1–" + max + " karakterlik metin olmalı");
    if (re && !re.test(v)) err(p, "geçersiz biçim");
  };
  const window = (p: string, from: unknown, to: unknown) => {
    int(p + ".from", from, 0, Number.MAX_SAFE_INTEGER);
    int(p + ".to", to, 0, Number.MAX_SAFE_INTEGER);
    if (typeof from === "number" && typeof to === "number") {
      if (to <= from) err(p, "bitiş başlangıçtan sonra olmalı");
      else if (to - from > LIMITS.windowMs) err(p, "pencere en fazla 14 gün");
    }
  };
  const bpsMap = (p: string, m: unknown, limit: number, known: ReadonlySet<string> | undefined, kind: string) => {
    if (!isObj(m)) return err(p, "nesne olmalı");
    const ids = Object.keys(m);
    if (ids.length > limit) err(p, "en fazla " + limit + " kayıt");
    for (const id of ids) {
      if (known && !known.has(id)) err(p + "." + id, "bilinmeyen " + kind);
      int(p + "." + id, m[id], LIMITS.bps.min, LIMITS.bps.max);
    }
  };
  const uniq = (p: string, list: { id: unknown }[]) => {
    const seen = new Set<unknown>();
    for (const x of list) {
      if (seen.has(x.id)) err(p, "yinelenen kimlik '" + String(x.id) + "'");
      seen.add(x.id);
    }
  };

  if (!isObj(raw)) return { ok: false, errors: ["kök: nesne olmalı"] };
  keys("kök", raw, ["schema", "version", "minApp", "maxApp", "econ", "quests", "orders", "events", "announcements"]);
  if (raw.schema !== LIVEOPS_SCHEMA) err("schema", "desteklenmeyen şema " + String(raw.schema));
  int("version", raw.version, 0, Number.MAX_SAFE_INTEGER);
  str("minApp", raw.minApp, 11, SEMVER);
  if (raw.maxApp !== null) str("maxApp", raw.maxApp, 11, SEMVER);
  if (typeof raw.minApp === "string" && typeof raw.maxApp === "string" && SEMVER.test(raw.minApp) && SEMVER.test(raw.maxApp) && cmpVersion(raw.minApp, raw.maxApp) > 0)
    err("maxApp", "minApp'ten küçük olamaz");

  const e = raw.econ;
  if (!isObj(e)) err("econ", "nesne olmalı");
  else {
    keys("econ", e, ["adCoin", "loginRewards", "freePack", "price", "rawCost", "time", "machine", "upkeep"]);
    int("econ.adCoin", e.adCoin, LIMITS.adCoin.min, LIMITS.adCoin.max);
    if (!Array.isArray(e.loginRewards) || e.loginRewards.length !== 7) err("econ.loginRewards", "7 elemanlı dizi olmalı");
    else e.loginRewards.forEach((v, i) => int("econ.loginRewards[" + i + "]", v, LIMITS.reward.min, LIMITS.reward.max));
    int("econ.freePack", e.freePack, LIMITS.reward.min, LIMITS.reward.max);
    int("econ.upkeep", e.upkeep, LIMITS.bps.min, LIMITS.bps.max);
    const branchMap = (p: string, v: unknown) => bpsMap(p, v, BRANCHES.length, new Set(BRANCHES), "kol");
    if (!isObj(e.price)) err("econ.price", "nesne olmalı");
    else {
      keys("econ.price", e.price, ["all", "branch", "item"]);
      int("econ.price.all", e.price.all, LIMITS.bps.min, LIMITS.bps.max);
      branchMap("econ.price.branch", e.price.branch);
      bpsMap("econ.price.item", e.price.item, LIMITS.items, catalog.items, "ürün");
    }
    if (!isObj(e.time)) err("econ.time", "nesne olmalı");
    else {
      keys("econ.time", e.time, ["all", "branch"]);
      int("econ.time.all", e.time.all, LIMITS.bps.min, LIMITS.bps.max);
      branchMap("econ.time.branch", e.time.branch);
    }
    for (const [name, known, limit, kind] of [
      ["rawCost", catalog.raws, LIMITS.items, "hammadde"],
      ["machine", catalog.machines, LIMITS.machines, "makine"],
    ] as const) {
      const m = e[name];
      if (!isObj(m)) err("econ." + name, "nesne olmalı");
      else {
        keys("econ." + name, m, ["all", "byKey"]);
        int("econ." + name + ".all", m.all, LIMITS.bps.min, LIMITS.bps.max);
        bpsMap("econ." + name + ".byKey", m.byKey, limit, known, kind);
      }
    }
  }

  if (!Array.isArray(raw.quests)) err("quests", "dizi olmalı");
  else {
    if (raw.quests.length > TASK_IDS.length) err("quests", "en fazla " + TASK_IDS.length + " kayıt");
    raw.quests.forEach((q, i) => {
      const p = "quests[" + i + "]";
      if (!isObj(q)) return err(p, "nesne olmalı");
      keys(p, q, ["id", "enabled", "goal", "reward"]);
      if (!TASK_IDS.includes(q.id as QuestId)) err(p + ".id", "bilinmeyen görev");
      if (typeof q.enabled !== "boolean") err(p + ".enabled", "true/false olmalı");
      int(p + ".goal", q.goal, LIMITS.questGoal.min, LIMITS.questGoal.max);
      int(p + ".reward", q.reward, LIMITS.reward.min, LIMITS.reward.max);
    });
    uniq("quests", raw.quests.filter(isObj) as { id: unknown }[]);
  }

  if (!Array.isArray(raw.orders)) err("orders", "dizi olmalı");
  else {
    if (raw.orders.length > LIMITS.orders) err("orders", "en fazla " + LIMITS.orders + " kayıt");
    raw.orders.forEach((o, i) => {
      const p = "orders[" + i + "]";
      if (!isObj(o)) return err(p, "nesne olmalı");
      keys(p, o, ["id", "title", "item", "qty", "bonusBps", "from", "to"]);
      str(p + ".id", o.id, LIMITS.idLen, ID);
      str(p + ".title", o.title, LIMITS.titleLen);
      str(p + ".item", o.item, LIMITS.idLen, ID);
      if (catalog.items && typeof o.item === "string" && !catalog.items.has(o.item)) err(p + ".item", "bilinmeyen ürün");
      int(p + ".qty", o.qty, LIMITS.orderQty.min, LIMITS.orderQty.max);
      int(p + ".bonusBps", o.bonusBps, LIMITS.orderBonusBps.min, LIMITS.orderBonusBps.max);
      window(p, o.from, o.to);
    });
    uniq("orders", raw.orders.filter(isObj) as { id: unknown }[]);
  }

  if (!Array.isArray(raw.events)) err("events", "dizi olmalı");
  else {
    if (raw.events.length > LIMITS.events) err("events", "en fazla " + LIMITS.events + " kayıt");
    raw.events.forEach((ev, i) => {
      const p = "events[" + i + "]";
      if (!isObj(ev)) return err(p, "nesne olmalı");
      keys(p, ev, ["id", "type", "title", "body", "from", "to", "effects"]);
      str(p + ".id", ev.id, LIMITS.idLen, ID);
      if (ev.type !== "event" && ev.type !== "campaign") err(p + ".type", "event veya campaign olmalı");
      str(p + ".title", ev.title, LIMITS.titleLen);
      str(p + ".body", ev.body, LIMITS.bodyLen);
      window(p, ev.from, ev.to);
      if (!Array.isArray(ev.effects) || ev.effects.length < 1 || ev.effects.length > 4) err(p + ".effects", "1–4 etki olmalı");
      else
        ev.effects.forEach((f, j) => {
          const q = p + ".effects[" + j + "]";
          if (!isObj(f)) return err(q, "nesne olmalı");
          keys(q, f, ["kind", "target", "bps"]);
          if (!EFFECT_KINDS.includes(f.kind as EffectKind)) err(q + ".kind", "bilinmeyen etki");
          int(q + ".bps", f.bps, LIMITS.effectBps.min, LIMITS.effectBps.max);
          const t = f.target;
          if (typeof t !== "string") return err(q + ".target", "metin olmalı");
          if (f.kind === "adCoin" || f.kind === "login") {
            if (t !== "all") err(q + ".target", "bu etki yalnız 'all' hedefler");
          } else if (t !== "all" && !BRANCHES.includes(t as BranchId)) {
            const known = f.kind === "cost" ? catalog.raws : f.kind === "price" ? catalog.items : undefined;
            if (f.kind === "time") err(q + ".target", "süre etkisi 'all' ya da kol hedefler");
            else if (known && !known.has(t)) err(q + ".target", "bilinmeyen hedef");
            else if (!ID.test(t) || t.length > LIMITS.idLen) err(q + ".target", "geçersiz hedef");
          }
        });
    });
    uniq("events", raw.events.filter(isObj) as { id: unknown }[]);
  }

  if (!Array.isArray(raw.announcements)) err("announcements", "dizi olmalı");
  else {
    if (raw.announcements.length > LIMITS.announcements) err("announcements", "en fazla " + LIMITS.announcements + " kayıt");
    raw.announcements.forEach((a, i) => {
      const p = "announcements[" + i + "]";
      if (!isObj(a)) return err(p, "nesne olmalı");
      keys(p, a, ["id", "level", "title", "body", "from", "to"]);
      str(p + ".id", a.id, LIMITS.idLen, ID);
      if (!ANNOUNCE_LEVELS.includes(a.level as (typeof ANNOUNCE_LEVELS)[number])) err(p + ".level", "info/event/warning olmalı");
      str(p + ".title", a.title, LIMITS.titleLen);
      str(p + ".body", a.body, LIMITS.bodyLen);
      window(p, a.from, a.to);
    });
    uniq("announcements", raw.announcements.filter(isObj) as { id: unknown }[]);
  }

  if (errors.length) return { ok: false, errors };
  const config = structuredClone(raw) as LiveConfig;
  const d = DEFAULT_CONFIG.econ;
  if (config.econ.adCoin >= d.adCoin * 5) warnings.push("Reklam ödülü varsayılanın 5 katı veya üstü (" + config.econ.adCoin / TL + " TL).");
  if (config.econ.price.all !== BPS) warnings.push("Bütün ürün fiyatları değişiyor (" + config.econ.price.all / 100 + "%).");
  if (config.econ.rawCost.all < config.econ.price.all * 0.6)
    warnings.push("Hammadde maliyeti fiyatlara göre çok düşük; kâr marjı ve al-sat dengesi simülasyonla doğrulanmalı.");
  return { ok: true, config, warnings };
}

export type Change = { path: string; from: unknown; to: unknown };

/** Önizleme için yaprak düzeyinde fark (yalnız değişen alanlar). */
export function diffConfig(a: unknown, b: unknown, path = ""): Change[] {
  if (Object.is(a, b)) return [];
  const bothObj = (isObj(a) || Array.isArray(a)) && (isObj(b) || Array.isArray(b)) && Array.isArray(a) === Array.isArray(b);
  if (!bothObj) return [{ path: path || "kök", from: a, to: b }];
  const ak = Object.keys(a as object);
  const bk = Object.keys(b as object);
  const out: Change[] = [];
  for (const k of new Set([...ak, ...bk])) {
    if (path === "" && k === "version") continue;
    const sub = Array.isArray(a) ? path + "[" + k + "]" : path ? path + "." + k : k;
    out.push(...diffConfig((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], sub));
  }
  return out;
}

/** Çarpanları güvenli aralıkta birleştir (bps × bps / 10000), sonuç [min,max] içinde. */
export function combineBps(values: readonly number[], min: number = LIMITS.bps.min, max: number = LIMITS.bps.max): number {
  let acc = BPS;
  for (const v of values) acc = Math.round((acc * v) / BPS);
  return Math.min(max, Math.max(min, acc));
}

/** Kuruş tutarı × bps, aşağı yuvarlanmış tam sayı. */
export const applyBps = (amount: number, bps: number) => Math.floor((amount * bps) / BPS);
