-- FABRİKATÖR LIVE CONTROL CENTER · 0004 · ölçüm sonrası indeks düzeni (server/live/dev/measure.mjs).
-- 1) idx_daily_dims_kind yalnız /api/stats sorgusuna "hizmet ediyordu" (her satır için 1 indeks + 1 tablo okuması) ve her YENİ dims satırında
--    fazladan bir D1 satır yazımı harcıyordu (günlük oyuncu başına ~20 yazma). Sorgular birincil anahtardan (day,id,kind,key) okunur;
--    forget/cleanup zaten anahtar önekidir.
-- 2) `ORDER BY at DESC, id DESC LIMIT n` sorguları (panel her yenilemede /api/health ile publish_runs'ı, sekmeler audit/OTA'yı okur):
--    eski (at DESC) indeksi id sırasını sağlamadığı için tüm tabloyu tarayıp sıralıyordu; bileşik indeksle yalnız LIMIT kadar satır okunur.
DROP INDEX IF EXISTS idx_daily_dims_kind;
DROP INDEX IF EXISTS idx_publish_runs_at;
DROP INDEX IF EXISTS idx_audit_at;
DROP INDEX IF EXISTS idx_ota_at;
CREATE INDEX IF NOT EXISTS idx_publish_runs_at_id ON publish_runs(at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_audit_at_id ON audit_log(at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_ota_at_id ON ota_releases(at DESC, id DESC);
