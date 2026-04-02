-- Migration 0004: Add content_lang to share_snapshots
-- Purpose: Store the actual content language of each fanfic snapshot
--          (separate from featured_lang which is the "recommended display language")
-- Date: 2026-02-11

-- UP
ALTER TABLE share_snapshots
  ADD COLUMN IF NOT EXISTS content_lang VARCHAR(2) NOT NULL DEFAULT 'en';

CREATE INDEX IF NOT EXISTS share_snapshots_content_lang_public_idx
  ON share_snapshots (is_public, content_lang, created_at DESC);

-- ROLLBACK (manual)
-- DROP INDEX IF EXISTS share_snapshots_content_lang_public_idx;
-- ALTER TABLE share_snapshots DROP COLUMN IF EXISTS content_lang;
