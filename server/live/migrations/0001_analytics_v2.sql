-- FABRİKATÖR LIVE CONTROL CENTER · 0001 · analitik v2.
-- Canlı veritabanında `daily_activity` PR #57 ile zaten vardır: IF NOT EXISTS onu bozmaz, ALTER yalnız sütun ekler.
-- Kimlik (id) her gün yenilenen rastgele değerdir; IP, cihaz modeli, reklam kimliği saklanmaz.
CREATE TABLE IF NOT EXISTS daily_activity (day INTEGER NOT NULL, id TEXT NOT NULL, last_seen INTEGER NOT NULL, production_started INTEGER NOT NULL DEFAULT 0, sale_completed INTEGER NOT NULL DEFAULT 0, session_start INTEGER NOT NULL DEFAULT 0, first_production INTEGER NOT NULL DEFAULT 0, first_sale INTEGER NOT NULL DEFAULT 0, tutorial_complete INTEGER NOT NULL DEFAULT 0, store_visit INTEGER NOT NULL DEFAULT 0, purchase_start INTEGER NOT NULL DEFAULT 0, purchase_complete INTEGER NOT NULL DEFAULT 0, purchase_fail INTEGER NOT NULL DEFAULT 0, ad_offer_view INTEGER NOT NULL DEFAULT 0, ad_offer_start INTEGER NOT NULL DEFAULT 0, ad_offer_complete INTEGER NOT NULL DEFAULT 0, ad_offer_fail INTEGER NOT NULL DEFAULT 0, played_seconds INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,id)) WITHOUT ROWID;

-- v2 sayaçları (günlük kümülatif, MAX ile birleşir).
ALTER TABLE daily_activity ADD COLUMN ad_load INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_activity ADD COLUMN ad_load_fail INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_activity ADD COLUMN ad_show INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_activity ADD COLUMN ad_reward INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_activity ADD COLUMN error_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_activity ADD COLUMN config_applied INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_activity ADD COLUMN config_rejected INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_activity ADD COLUMN ota_downloaded INTEGER NOT NULL DEFAULT 0;
ALTER TABLE daily_activity ADD COLUMN ota_error INTEGER NOT NULL DEFAULT 0;
-- v2 bağlamı (ctx): v1 gövdelerinde NULL kalır. Kimlik içermez.
ALTER TABLE daily_activity ADD COLUMN app TEXT;
ALTER TABLE daily_activity ADD COLUMN build TEXT;
ALTER TABLE daily_activity ADD COLUMN platform TEXT;
ALTER TABLE daily_activity ADD COLUMN channel TEXT;
ALTER TABLE daily_activity ADD COLUMN runtime TEXT;
ALTER TABLE daily_activity ADD COLUMN upd TEXT;
ALTER TABLE daily_activity ADD COLUMN embedded INTEGER;
ALTER TABLE daily_activity ADD COLUMN config_v INTEGER;
ALTER TABLE daily_activity ADD COLUMN level INTEGER;
ALTER TABLE daily_activity ADD COLUMN cash INTEGER;

-- Günlük kümülatif boyutlar (üretim/satış/makine/kazanç/harcama/hata). Aynı (gün,kimlik,tür,anahtar) MAX ile birleşir.
CREATE TABLE IF NOT EXISTS daily_dims (day INTEGER NOT NULL, id TEXT NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, value INTEGER NOT NULL, PRIMARY KEY(day,id,kind,key)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_daily_dims_kind ON daily_dims(day,kind);

-- Saat başına en az bir sinyal gönderen kimlikler (UTC saat).
CREATE TABLE IF NOT EXISTS hourly_presence (day INTEGER NOT NULL, hour INTEGER NOT NULL, id TEXT NOT NULL, PRIMARY KEY(day,hour,id)) WITHOUT ROWID;

-- Olay akışı (kimlik panele dönmez; yalnız tekrar engeli için tutulur).
CREATE TABLE IF NOT EXISTS events (day INTEGER NOT NULL, id TEXT NOT NULL, seq INTEGER NOT NULL, at INTEGER NOT NULL, type TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', app TEXT, platform TEXT, PRIMARY KEY(day,id,seq)) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS idx_events_at ON events(at DESC);
