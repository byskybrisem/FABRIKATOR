import { awayRun } from "./game/away.ts";
import { permanentManagerMs } from "./monetization/catalog.ts";
import {
  advance,
  CAPITAL,
  due,
  initial,
  upgradeGame,
  validate,
  type Arg,
  type Command,
  type Game,
} from "./workshop.ts";
import { engineWorkshop as w } from "./i18n/engineWorkshop.ts";

type DB = {
  execSync(sql: string): void;
  getFirstSync<T>(sql: string, ...params: (number | string)[]): T | null;
  runSync(sql: string, ...params: (number | string)[]): { changes: number };
};
export type Entry = {
  revision: number;
  kind: string;
  movement: number;
  balance: number;
  at: number;
};
/** Dış kaynaklı (satın alma, reklam, günlük) ödüllerin kalıcı defteri: aynı işlem iki kez ödüllendirilmez. */
const LEDGER_SQL = `CREATE TABLE IF NOT EXISTS reward_ledger(
  tx_id TEXT PRIMARY KEY, source TEXT NOT NULL, grant_id TEXT NOT NULL, amount INTEGER NOT NULL,
  revision INTEGER NOT NULL, at INTEGER NOT NULL)`;
export type GrantSource = "iap" | "ad" | "daily";
export type GrantResult = { game: Game; duplicate: boolean; amount: number };
function transaction<T>(db: DB, work: () => T) {
  db.execSync("BEGIN IMMEDIATE");
  try {
    const value = work();
    db.execSync("COMMIT");
    return value;
  } catch (error) {
    db.execSync("ROLLBACK");
    throw error;
  }
}
function legacy(db: DB, now: number): Game {
  const fresh = initial(now);
  if (
    !db.getFirstSync(
      "SELECT name FROM sqlite_master WHERE type='table' AND name='workshop'",
    )
  )
    return fresh;
  const old = db.getFirstSync<{
    cash: number;
    boards: number;
    kits: number;
    ready_at: number | null;
    chairs: number;
    sold: number;
    profit: number;
  }>("SELECT * FROM workshop WHERE id=1");
  if (
    !old ||
    old.boards !== old.kits * 2 ||
    old.kits % 10 ||
    old.profit !== old.sold * 5000
  )
    throw new Error(w.store.previousUnreadable);
  // İlk prototipin tablosu tek ürünlü biçime çevrilip ortak taşıma adımından geçer.
  const lots = old.kits / 10;
  const running = old.ready_at !== null;
  return upgradeGame({
    cash: old.cash + CAPITAL - 200000,
    lots,
    rawCost: lots * 100000,
    chairs: old.chairs,
    goodsCost: old.chairs * 13000,
    workers: running ? 1 : 0,
    level: 1,
    job: running ? 10 : 0,
    wip: running ? 130000 : 0,
    ready: running ? old.ready_at : 0,
    born: now,
    last: now,
    marketDay: 1,
    taken: 0,
    sold: old.sold,
    income: old.sold * 18000,
    cogs: old.sold * 13000,
    tax: 0,
    freight: 0,
    investment: 0,
    rev: 0,
  });
}
export function read(db: DB) {
  const row = db.getFirstSync<{ data: string; revision: number }>(
    "SELECT data,revision FROM factory_save WHERE id=1",
  );
  if (!row) throw new Error(w.store.workshopMissing);
  // Çalışan sistemi öncesindeki kayıtlar okunurken tamamlanır; ilk işlemde yeni biçimle yazılır.
  const game: Game = upgradeGame(JSON.parse(row.data));
  validate(game);
  if (game.rev !== row.revision) throw new Error(w.store.workshopRevisionMismatch);
  return game;
}
function record(db: DB, g: Game, kind: string, movement: number) {
  db.runSync(
    "INSERT INTO factory_log(revision,kind,movement,balance,at) VALUES(?,?,?,?,?)",
    g.rev,
    kind,
    movement,
    g.cash,
    g.last,
  );
}
// An independent logical copy at the same revision can repair a damaged save row.
// The player chooses recovery. A stale copy must never undo a completed sale.
function ensureCheckpoint(db: DB, g: Game) {
  db.execSync("CREATE TABLE IF NOT EXISTS factory_checkpoint(id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, data TEXT NOT NULL)");
  db.runSync("INSERT OR IGNORE INTO factory_checkpoint VALUES(1,?,?)", g.rev, JSON.stringify(g));
}
export function recoverWorkshop(db: DB) {
  return transaction(db, () => {
    const row = db.getFirstSync<{revision: number; data: string}>("SELECT revision,data FROM factory_checkpoint WHERE id=1");
    const log = db.getFirstSync<Entry>("SELECT * FROM factory_log ORDER BY revision DESC LIMIT 1");
    if (!row || !log) throw new Error(w.store.noRecoverable);
    const g = upgradeGame(JSON.parse(row.data));
    validate(g);
    if (row.revision !== g.rev || log.revision !== g.rev || log.balance !== g.cash)
      throw new Error(w.store.backupMissingLast);
    db.runSync("INSERT OR REPLACE INTO factory_save VALUES(1,?,?)", g.rev, JSON.stringify(g));
    return g;
  });
}
export function openWorkshop(db: DB, now = Date.now(), beforeResume?: () => void) {
  transaction(db, () => {
    db.execSync(LEDGER_SQL);
    if (
      db.getFirstSync(
        "SELECT name FROM sqlite_master WHERE type='table' AND name='factory_save'",
      )
    ) {
      const g = read(db);
      const entry = db.getFirstSync<Entry>(
        "SELECT * FROM factory_log ORDER BY revision DESC LIMIT 1",
      );
      if (entry?.revision !== g.rev || entry.balance !== g.cash)
        throw new Error(w.store.ledgerMismatch);
      ensureCheckpoint(db, g);
      return;
    }
    const g = legacy(db, now);
    validate(g);
    db.execSync(`CREATE TABLE factory_save(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,data TEXT NOT NULL);
      CREATE TABLE factory_log(revision INTEGER PRIMARY KEY,kind TEXT NOT NULL,movement INTEGER NOT NULL,balance INTEGER NOT NULL,at INTEGER NOT NULL);`);
    db.runSync(
      "INSERT INTO factory_save VALUES(1,?,?)",
      g.rev,
      JSON.stringify(g),
    );
    record(db, g, "opening", g.cash);
    ensureCheckpoint(db, g);
  });
  beforeResume?.();
  return resume(db, now);
}
export function apply(
  db: DB,
  cmd: Command,
  rev: number,
  now = Date.now(),
  arg: number | Arg = {},
) {
  // Mağaza kaynaklı ödül/avantaj değişimi (`iap:`, `restore:`, `revoke:`) yalnız grantReward üzerinden,
  // doğrulanmış işlem kimliğiyle yapılır: arayüz bunları doğrudan yazamaz.
  guardGrant(cmd, arg);
  return transaction(db, () => applyIn(db, cmd, rev, now, arg));
}
function guardGrant(cmd: Command, arg: number | Arg) {
  if (cmd === "grant" && typeof arg === "object" && /^(iap|restore|revoke):/.test(String(arg.id ?? "")))
    throw new Error(w.store.purchaseRewardOnly);
}
/** Tek komut; çağıran işlem (transaction) içinde çalışır. */
function applyIn(db: DB, cmd: Command, rev: number, now: number, arg: number | Arg) {
  let prev = read(db);
  if (prev.rev !== rev)
    throw new Error(w.store.alreadyProcessed);
  // Biten üretim ve yeni günün maaşı, oyuncunun işleminden önce ayrı satırlar olarak yazılır.
  for (
    let auto = due(prev, now);
    auto && auto !== cmd;
    auto = due(prev, now)
  ) {
    const step = advance(prev, auto, now);
    save(db, step, auto, step.cash - prev.cash);
    prev = step;
  }
  const g = advance(prev, cmd, now, arg);
  save(db, g, cmd, g.cash - prev.cash);
  return g;
}
/**
 * Komut dizisi tek işlemde: her komut defterde kendi satırını yazar, ama biri hata verirse hepsi geri alınır
 * (ör. hızlı başlangıçta malzeme alınıp üretim başlayamazsa para ve malzeme değişmez).
 */
export function applySeq(db: DB, steps: { cmd: Command; arg?: number | Arg }[], rev: number, now = Date.now()) {
  for (const st of steps) guardGrant(st.cmd, st.arg ?? {});
  return transaction(db, () => {
    let g: Game | null = null;
    let r = rev;
    for (const st of steps) {
      g = applyIn(db, st.cmd, r, now, st.arg ?? {});
      r = g.rev;
    }
    if (!g) throw new Error(w.store.alreadyProcessed);
    return g;
  });
}
/**
 * Kimlikli ödül: `txId` daha önce işlendiyse hiçbir şey yazılmaz (duplicate). Ödül, kayıt ve defter
 * satırı tek işlemde yazılır; ortada kesilirse ikisi de yazılmaz ve işlem yeniden denenebilir.
 * Satın almada txId mağaza işlem kimliğidir (StoreKit transactionId / Play orderId).
 */
export function grantReward(
  db: DB,
  source: GrantSource,
  txId: string,
  id: string,
  now = Date.now(),
  tz?: number,
): GrantResult {
  if (!txId || txId.length > 200) throw new Error(w.store.invalidTxId);
  return transaction(db, () => {
    db.execSync(LEDGER_SQL);
    let prev = read(db);
    const seen = db.getFirstSync<{ amount: number }>("SELECT amount FROM reward_ledger WHERE tx_id=?", txId);
    if (seen) return { game: prev, duplicate: true, amount: seen.amount };
    for (let auto = due(prev, now); auto; auto = due(prev, now)) {
      const step = advance(prev, auto, now);
      save(db, step, auto, step.cash - prev.cash);
      prev = step;
    }
    const g = advance(prev, "grant", now, { id, tz });
    const amount = g.cash - prev.cash;
    save(db, g, "grant", amount);
    db.runSync(
      "INSERT INTO reward_ledger(tx_id,source,grant_id,amount,revision,at) VALUES(?,?,?,?,?,?)",
      txId,
      source,
      id,
      amount,
      g.rev,
      g.last,
    );
    return { game: g, duplicate: false, amount };
  });
}
/** Mağaza işlemi daha önce ödüllendirildi mi (bitirme/finish kararı için). */
export function hasLedger(db: DB, txId: string) {
  db.execSync(LEDGER_SQL);
  return !!db.getFirstSync("SELECT 1 FROM reward_ledger WHERE tx_id=?", txId);
}
function save(db: DB, g: Game, kind: string, movement: number) {
  db.runSync(
    "UPDATE factory_save SET revision=?,data=? WHERE id=1",
    g.rev,
    JSON.stringify(g),
  );
  const mirrored = db.runSync("UPDATE factory_checkpoint SET revision=?, data=? WHERE id=1", g.rev, JSON.stringify(g));
  if (mirrored.changes !== 1) throw new Error(w.store.mirrorFailed);
  record(db, g, kind, movement);
}
/**
 * Oyun kapalıyken atölye üretimi (src/game/away.ts): yarı hız, en çok 4 saat (kalıcı yöneticiyle tam hız,
 * 12/24 saat), yalnız malzeme ve
 * işçi varsa. Sonuç tek kayıt ve tek defter satırı ("away") olarak yazılır; üretim yoksa yazılmaz.
 */
export function awayCatchUp(db: DB, since: number, product: unknown, now = Date.now()) {
  return transaction(db, () => {
    const prev = read(db);
    // Kalıcı yönetici her dönüşte sınırı 12/24 saate çıkarır; eski havuz (varsa) daha uzunsa o kullanılır.
    const left = prev.rewards.managerMs ?? 0;
    const perm = permanentManagerMs(prev.owned);
    const r = awayRun(prev, since, product, now, Math.max(perm, left));
    if (!r || r.units <= 0) return null;
    // Eski havuz yalnız kalıcı sınırı aştığı kadar kullanıldıysa düşer.
    if (r.managed > perm && left > 0) r.game = { ...r.game, rewards: { ...r.game.rewards, managerMs: Math.max(0, left - r.managed) } };
    validate(r.game);
    save(db, r.game, "away", r.game.cash - prev.cash);
    return r;
  });
}
export function resume(db: DB, now = Date.now()) {
  let g = read(db);
  // Önce biten üretim, ardından bekleyen günlerin maaşı işlenir.
  for (let cmd = due(g, now); cmd; cmd = due(g, now))
    g = apply(db, cmd, g.rev, now);
  return g;
}

/** The caller has obtained the player's explicit reset confirmation. */
export function resetWorkshop(db: DB, revision: number, now = Date.now()) {
  return transaction(db, () => {
    const prev = read(db);
    if (prev.rev !== revision) throw new Error(w.store.workshopChanged);
    const g = initial(now);
    // Satın alınan kalıcı avantajlar ve günlük ödül sınırları sıfırlamayla geri alınmaz/yenilenmez.
    g.owned = [...prev.owned];
    g.rewards = { ...prev.rewards, ads: { ...prev.rewards.ads }, tasks: [...prev.rewards.tasks], base: { sold: 0, delivered: 0, cycles: 0 } };
    g.rev = prev.rev + 1;
    db.execSync("DELETE FROM factory_log");
    // Use the same revision sequence across resets to invalidate delayed taps.
    save(db, g, "opening", g.cash);
    return g;
  });
}
