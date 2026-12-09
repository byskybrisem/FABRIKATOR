-- FABRİKATÖR LIVE CONTROL CENTER · 0002 · LiveOps, ayarlar, denetim, OTA, AdMob.

-- Yapılandırma sürümleri. `version` sunucu tarafından atanır (artan); taslaklarda NULL.
-- status: draft | invalid | validated | scheduled | published | superseded | rolled_back | failed | cancelled
CREATE TABLE IF NOT EXISTS config_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  version INTEGER UNIQUE,
  status TEXT NOT NULL,
  config TEXT NOT NULL,
  etag TEXT,
  note TEXT NOT NULL DEFAULT '',
  validation TEXT,
  diff TEXT,
  sim TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  approved_at INTEGER,
  scheduled_for INTEGER,
  published_at INTEGER,
  rollback_of INTEGER
);
CREATE INDEX IF NOT EXISTS idx_cv_status ON config_versions(status, scheduled_for);

-- Tek satır: şu an etkin yapılandırma (/v1/config bunu okur, tek D1 satırı).
CREATE TABLE IF NOT EXISTS config_active (
  slot INTEGER PRIMARY KEY CHECK (slot = 1),
  version_row INTEGER NOT NULL,
  version INTEGER NOT NULL,
  etag TEXT NOT NULL,
  config TEXT NOT NULL,
  published_at INTEGER NOT NULL,
  previous_row INTEGER
);

CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS audit_log (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, role TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL DEFAULT '', detail TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_audit_at ON audit_log(at DESC);

CREATE TABLE IF NOT EXISTS publish_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, version INTEGER, result TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_publish_runs_at ON publish_runs(at DESC);

CREATE TABLE IF NOT EXISTS ota_releases (id INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, channel TEXT NOT NULL, grp TEXT NOT NULL DEFAULT '', runtime TEXT NOT NULL, platform TEXT NOT NULL, message TEXT NOT NULL DEFAULT '', rollout INTEGER NOT NULL DEFAULT 100, commit_sha TEXT NOT NULL DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_ota_at ON ota_releases(at DESC);

-- AdMob Reporting API'den gelen dünkü özet (yalnız bağlantı kurulursa dolar).
CREATE TABLE IF NOT EXISTS admob_daily (day TEXT PRIMARY KEY, earnings_micros INTEGER NOT NULL DEFAULT 0, impressions INTEGER NOT NULL DEFAULT 0, requests INTEGER NOT NULL DEFAULT 0, matched INTEGER NOT NULL DEFAULT 0, fetched_at INTEGER NOT NULL) WITHOUT ROWID;

-- Küçük sistem durumu: lastCron, lastAdmob, lastCleanup, sonraki sürüm numarası.
CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL) WITHOUT ROWID;
