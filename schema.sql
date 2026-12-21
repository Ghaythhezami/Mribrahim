-- Created automatically by api/_lib.js on first request. Kept here for reference.
CREATE TABLE IF NOT EXISTS items (
  id TEXT PRIMARY KEY,
  grade INT NOT NULL,            -- 4, 5, 6 or 8
  sem INT NOT NULL,              -- 1 or 2
  cat TEXT NOT NULL,             -- 'exams' | 'revisions' | 'lessons'
  title TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  files JSONB NOT NULL DEFAULT '[]'::jsonb,  -- [{url, name, type}]
  created_at BIGINT NOT NULL     -- milliseconds since 1970
);
CREATE INDEX IF NOT EXISTS items_place ON items (grade, sem, cat);
