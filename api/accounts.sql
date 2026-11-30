-- Accounts, progress, community questions. Idempotent (IF NOT EXISTS) and kept apart from schema.sql,
-- whose seed drops and refills the content tables: run `npm run db:accounts -- --remote` once and on change.

-- data is the packed progress document (PackedProgress in src/lib/cloud.ts); the leaderboards read it.
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  name TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '🙂',
  data TEXT,
  created_at INTEGER NOT NULL
);

-- token is the SHA-256 of the bearer token the app holds.
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_account ON sessions (account_id);

CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lang TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  options TEXT NOT NULL,
  correct INTEGER NOT NULL,
  explanation TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS questions_lang ON questions (lang, id DESC);

-- The first answer of an account to a question; fixed = answered wrong, then redone right.
CREATE TABLE IF NOT EXISTS answers (
  question_id INTEGER NOT NULL REFERENCES questions (id) ON DELETE CASCADE,
  account_id TEXT NOT NULL REFERENCES accounts (id) ON DELETE CASCADE,
  choice INTEGER NOT NULL,
  fixed INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (question_id, account_id)
);
