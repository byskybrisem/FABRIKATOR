// Son geçerli LiveOps yapılandırmasının yerel önbelleği (küçük bir SQLite tablosu). Oyun kaydı tablosuna
// ve kayıt JSON'una yapılandırma YAZILMAZ. Okuma her açılışta yeniden doğrulanır; bozuksa silinir.
import { validateConfig, compatible, type LiveConfig } from "./schema.ts";
import { gameCatalog } from "./catalog.ts";

export type LiveOpsDb = {
  execSync(sql: string): void;
  getFirstSync<T>(sql: string, ...params: (number | string)[]): T | null;
  runSync(sql: string, ...params: (number | string)[]): unknown;
};
export type Cached = { config: LiveConfig; etag: string; fetchedAt: number };

const TABLE_SQL = "CREATE TABLE IF NOT EXISTS liveops_cache(id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL, etag TEXT NOT NULL, fetched_at INTEGER NOT NULL)";
/** Önbellek en çok bu kadar byte (sınırlar içinde bir belge çok daha küçüktür). */
const MAX_BODY = 200_000;

/** Önbelleği okur ve yeniden doğrular (şema + katalog + uygulama sürümü). Geçersizse siler; asla fırlatmaz. */
export function loadCached(db: LiveOpsDb, appVersion: string): Cached | null {
  try {
    db.execSync(TABLE_SQL);
    const row = db.getFirstSync<{ body: string; etag: string; fetched_at: number }>("SELECT body, etag, fetched_at FROM liveops_cache WHERE id=1");
    if (!row) return null;
    try {
      if (typeof row.body !== "string" || row.body.length > MAX_BODY) throw new Error("boyut");
      const v = validateConfig(JSON.parse(row.body), gameCatalog());
      if (v.ok && compatible(v.config, appVersion)) return { config: v.config, etag: String(row.etag ?? ""), fetchedAt: Number(row.fetched_at) || 0 };
    } catch {
      // aşağıda silinir
    }
    clearCached(db);
    return null;
  } catch {
    return null;
  }
}
/** Doğrulanmış yapılandırmayı yazar; başarıyı döndürür, asla fırlatmaz. */
export function saveCached(db: LiveOpsDb, config: LiveConfig, etag: string, at: number): boolean {
  try {
    db.execSync(TABLE_SQL);
    db.runSync("INSERT INTO liveops_cache(id, body, etag, fetched_at) VALUES(1,?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body, etag=excluded.etag, fetched_at=excluded.fetched_at", JSON.stringify(config), etag, at);
    return true;
  } catch {
    return false;
  }
}
export function clearCached(db: LiveOpsDb): void {
  try {
    db.runSync("DELETE FROM liveops_cache WHERE id=1");
  } catch {
    // önemsiz
  }
}
