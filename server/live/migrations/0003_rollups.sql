-- FABRİKATÖR LIVE CONTROL CENTER · 0003 · kapanmış günlerin özet tabloları (D1 okuma maliyeti).
-- /api/stats kapanmış günleri bu tablolardan okur (satır sayısı oyuncu sayısından bağımsız); bugün canlı tablolardan hesaplanır.
-- Cron günü kapandıktan 10 dk sonra bir kez yazar (INSERT OR REPLACE, idempotent). Kimlik içermez; 30 gün saklama temizliği bunları da siler.
-- players = o gün en az bir sinyal gönderen kurulum sayısı; players = 0 satırı "bu gün özetlendi, veri yok" işaretidir.
CREATE TABLE IF NOT EXISTS rollup_day (day INTEGER PRIMARY KEY, players INTEGER NOT NULL DEFAULT 0, production_started INTEGER NOT NULL DEFAULT 0, sale_completed INTEGER NOT NULL DEFAULT 0, session_start INTEGER NOT NULL DEFAULT 0, first_production INTEGER NOT NULL DEFAULT 0, first_sale INTEGER NOT NULL DEFAULT 0, tutorial_complete INTEGER NOT NULL DEFAULT 0, store_visit INTEGER NOT NULL DEFAULT 0, purchase_start INTEGER NOT NULL DEFAULT 0, purchase_complete INTEGER NOT NULL DEFAULT 0, purchase_fail INTEGER NOT NULL DEFAULT 0, ad_offer_view INTEGER NOT NULL DEFAULT 0, ad_offer_start INTEGER NOT NULL DEFAULT 0, ad_offer_complete INTEGER NOT NULL DEFAULT 0, ad_offer_fail INTEGER NOT NULL DEFAULT 0, played_seconds INTEGER NOT NULL DEFAULT 0, ad_load INTEGER NOT NULL DEFAULT 0, ad_load_fail INTEGER NOT NULL DEFAULT 0, ad_show INTEGER NOT NULL DEFAULT 0, ad_reward INTEGER NOT NULL DEFAULT 0, error_count INTEGER NOT NULL DEFAULT 0, config_applied INTEGER NOT NULL DEFAULT 0, config_rejected INTEGER NOT NULL DEFAULT 0, ota_downloaded INTEGER NOT NULL DEFAULT 0, ota_error INTEGER NOT NULL DEFAULT 0);

-- kind: dims türleri (produce/sell/machine/earn/spend/err; value = günlük toplam) ve bağlam dağılımları
-- ctx_version/ctx_channel/ctx_update/ctx_config/ctx_level/ctx_cash (value = kişi sayısı). key: stats'ın kullandığı ham/JSON kodlu anahtar.
CREATE TABLE IF NOT EXISTS rollup_dim (day INTEGER NOT NULL, kind TEXT NOT NULL, key TEXT NOT NULL, value INTEGER NOT NULL, PRIMARY KEY(day,kind,key)) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS rollup_hour (day INTEGER NOT NULL, hour INTEGER NOT NULL, players INTEGER NOT NULL, PRIMARY KEY(day,hour)) WITHOUT ROWID;
