-- Nullable metadata. Never copy the last heartbeat's build into older events.
ALTER TABLE events ADD COLUMN build TEXT;
ALTER TABLE events ADD COLUMN source TEXT;

-- Daily aggregates only. No persistent player ID or date of installation.
-- NULL denotes an unmeasured value, not zero. Source conflicts become 'mixed'.
ALTER TABLE daily_activity ADD COLUMN source TEXT;
ALTER TABLE daily_activity ADD COLUMN purchase_cancel INTEGER;
ALTER TABLE daily_activity ADD COLUMN purchase_technical INTEGER;
ALTER TABLE daily_activity ADD COLUMN cohort_age INTEGER;
ALTER TABLE daily_activity ADD COLUMN first_production_seconds INTEGER;
ALTER TABLE daily_activity ADD COLUMN first_sale_seconds INTEGER;
ALTER TABLE daily_activity ADD COLUMN tutorial_first_step INTEGER;
ALTER TABLE daily_activity ADD COLUMN tutorial_step INTEGER;
ALTER TABLE daily_activity ADD COLUMN tutorial_skip INTEGER;
ALTER TABLE daily_activity ADD COLUMN background_level INTEGER;
