-- Migration: Add language separation for featured content + sample stories
-- Date: 2026-02-11

-- 1) Add featured_lang column to share_snapshots
ALTER TABLE "share_snapshots" ADD COLUMN IF NOT EXISTS "featured_lang" varchar(2) NOT NULL DEFAULT 'en';

-- 2) Add composite index for language-based featured queries
CREATE INDEX IF NOT EXISTS "share_snapshots_featured_lang_order_idx"
  ON "share_snapshots" ("featured_lang", "featured_order");

-- 3) Create sample_stories table
CREATE TABLE IF NOT EXISTS "sample_stories" (
  "id" serial PRIMARY KEY NOT NULL,
  "lang" varchar(2) NOT NULL DEFAULT 'en',
  "title" text NOT NULL,
  "body" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "sample_stories_lang_unique_idx"
  ON "sample_stories" ("lang");

-- 4) Seed en/ko sample stories
INSERT INTO "sample_stories" ("lang", "title", "body") VALUES
('en', 'The Art Room After School', 'The art room door creaked open. {{CHAR_1}} felt {{CHAR_1}}''s palms sweat as {{CHAR_1}} held a magazine. {{CHAR_1}} was waiting for {{CHAR_2}}. "Hey, {{CHAR_1}}! What are you doing here?" {{CHAR_2}} looked surprised. Behind {{CHAR_1}} stood {{CHAR_3}} and {{CHAR_4}}. "Oh, nothing... just dropped by." "The art room? You''ve never been interested in art." {{CHAR_2}} looked puzzled.'),
('ko', '방과 후 미술실', '미술실 문이 삐걱거리는 소리를 내며 열렸다. {{CHAR_1}}는 손에 땀이 찬 것을 느꼈다. 쪽지 한 장을 든 채, {{CHAR_1}}는 {{CHAR_2}}를 기다리고 있었다. "야, {{CHAR_1}}! 여기서 뭐 하나?" 갑작스러운 등장에 {{CHAR_2}}는 화들짝 놀라 뒤를 돌아봤다. {{CHAR_1}}의 뒤에는 {{CHAR_3}}와 {{CHAR_4}}도 함께였다. "아, 아무것도 아니야. 그냥... 잠깐 들렀어." "미술실에? 네가 그림에 관심이 있었어?" {{CHAR_2}}는 당황한 기색이 역력했다.')
ON CONFLICT (lang) DO NOTHING;

-- Rollback (if needed):
-- DROP INDEX IF EXISTS "share_snapshots_featured_lang_order_idx";
-- ALTER TABLE "share_snapshots" DROP COLUMN IF EXISTS "featured_lang";
-- DROP TABLE IF EXISTS "sample_stories";
