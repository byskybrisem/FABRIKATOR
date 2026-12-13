-- Yalnız özetler. Eski özetlerin NULL kaynağı bilinmeyen grupta kalır.
ALTER TABLE rollup_day ADD COLUMN segments TEXT;
ALTER TABLE rollup_hour ADD COLUMN segments TEXT;

-- 30 kapalı günün D30 oranı için yalnız günlük toplu sayılar, en fazla 60 gün.
CREATE TABLE IF NOT EXISTS cohort_totals (
  day INTEGER PRIMARY KEY, enrolled INTEGER NOT NULL,
  d1 INTEGER NOT NULL, d3 INTEGER NOT NULL, d7 INTEGER NOT NULL, d30 INTEGER NOT NULL
);

-- Kaynak seçildiğinde son olaylar için tüm geçmişi tarama.
CREATE INDEX IF NOT EXISTS idx_events_source_at ON events(COALESCE(source,'unknown'),at DESC);
