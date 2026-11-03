import { q, pool } from './db.js';

const SQL = `
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'editor',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS content_types (
  uid TEXT PRIMARY KEY,
  singular TEXT UNIQUE NOT NULL,
  plural TEXT UNIQUE NOT NULL,
  kind TEXT NOT NULL DEFAULT 'collection',
  draft_publish BOOLEAN NOT NULL DEFAULT true,
  fields JSONB NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS entries (
  id SERIAL PRIMARY KEY,
  content_type TEXT NOT NULL REFERENCES content_types(uid) ON DELETE CASCADE,
  data JSONB NOT NULL DEFAULT '{}',
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS entries_type_idx ON entries (content_type, created_at DESC);
CREATE INDEX IF NOT EXISTS entries_data_idx ON entries USING GIN (data jsonb_path_ops);
CREATE TABLE IF NOT EXISTS api_tokens (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  token_hash TEXT UNIQUE NOT NULL,
  type TEXT NOT NULL DEFAULT 'read-only',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

export async function migrate() {
  await q(SQL);
}

if (process.argv[1]?.endsWith('migrate.js')) {
  await migrate();
  console.log('Migration complete');
  await pool.end();
}
