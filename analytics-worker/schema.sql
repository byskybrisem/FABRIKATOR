-- Separate database; never bind the NEXUS agent database.
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS live_install (
  id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, last_seen INTEGER NOT NULL,
  screen TEXT NOT NULL DEFAULT 'other', version TEXT NOT NULL DEFAULT 'unknown'
);
CREATE INDEX IF NOT EXISTS live_seen ON live_install(last_seen);
CREATE TABLE IF NOT EXISTS live_counter (
  install_id TEXT NOT NULL REFERENCES live_install(id) ON DELETE CASCADE,
  event TEXT NOT NULL, day INTEGER NOT NULL, variant TEXT NOT NULL,
  count INTEGER NOT NULL CHECK(count BETWEEN 1 AND 1000000),
  PRIMARY KEY(install_id,event,day,variant)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS live_counter_day ON live_counter(day,event);
