-- VpngoPlay content in D1 (SQLite). Filled from public/ by scripts/seed.mjs; the API serves it back
-- in the same JSON shapes the web app reads from the static files.

DROP TABLE IF EXISTS decks;
DROP TABLE IF EXISTS words;
DROP TABLE IF EXISTS sentences;
DROP TABLE IF EXISTS word_info;
DROP TABLE IF EXISTS docs;
DROP TABLE IF EXISTS meta;
DROP TABLE IF EXISTS hashes;

-- Topic decks and course lessons: the deck without its words and sentences (JSON), plus columns to
-- filter on. catalog_pos is the deck's place in the catalog (topic decks only; null for lessons).
CREATE TABLE decks (
  id TEXT PRIMARY KEY,
  lang TEXT NOT NULL,
  course TEXT,
  catalog_pos INTEGER,
  word_count INTEGER NOT NULL,
  sentence_count INTEGER NOT NULL,
  summary TEXT NOT NULL
);
CREATE INDEX decks_catalog ON decks (catalog_pos) WHERE catalog_pos IS NOT NULL;

-- One row per word of a deck, in deck order; body is the word as the app reads it (JSON).
CREATE TABLE words (
  deck_id TEXT NOT NULL,
  pos INTEGER NOT NULL,
  lang TEXT NOT NULL,
  term TEXT NOT NULL,
  meaning TEXT NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (deck_id, pos)
) WITHOUT ROWID;
CREATE INDEX words_term ON words (lang, term);

CREATE TABLE sentences (
  deck_id TEXT NOT NULL,
  pos INTEGER NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (deck_id, pos)
) WITHOUT ROWID;

-- Part of speech and forms of a word (public/words/<lang>.json, one row per term).
CREATE TABLE word_info (
  lang TEXT NOT NULL,
  term TEXT NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (lang, term)
) WITHOUT ROWID;

-- Everything else, read whole: courses, grammar, sentence packs, conversations, videos, word-info
-- files. A document is stored in parts so no SQL statement exceeds D1's 100 KB limit.
CREATE TABLE docs (
  key TEXT NOT NULL,
  part INTEGER NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (key, part)
) WITHOUT ROWID;

-- version: when the content was seeded (part of the cache key, so a new seed is served at once)
CREATE TABLE meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Content hash per unit (deck, doc, word_info bucket), so scripts/sync.mjs rewrites only what changed.
-- Keep in step with HASHES_DDL in scripts/sync.mjs.
CREATE TABLE hashes (
  key TEXT PRIMARY KEY,
  hash TEXT NOT NULL
);
