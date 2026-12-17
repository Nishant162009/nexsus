import type { DatabaseSync } from 'node:sqlite'

/**
 * SQLite through Node's built-in `node:sqlite` module: no native addon to compile, nothing to install.
 * It is loaded with process.getBuiltinModule so a runtime that lacks it fails with a clear message.
 */
export const MIGRATIONS: string[] = [
  // v1
  `
  CREATE TABLE workspaces (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, isolated INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL, created_at INTEGER NOT NULL
  );
  CREATE TABLE bookmark_folders (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, position INTEGER NOT NULL
  );
  CREATE TABLE bookmarks (
    id TEXT PRIMARY KEY,
    folder_id TEXT REFERENCES bookmark_folders(id) ON DELETE SET NULL,
    title TEXT NOT NULL, url TEXT NOT NULL, position INTEGER NOT NULL, created_at INTEGER NOT NULL
  );
  CREATE UNIQUE INDEX bookmarks_url ON bookmarks(url);
  CREATE TABLE history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url TEXT NOT NULL, title TEXT NOT NULL DEFAULT '', origin TEXT NOT NULL DEFAULT '', visited_at INTEGER NOT NULL
  );
  CREATE INDEX history_time ON history(visited_at DESC);
  CREATE INDEX history_url ON history(url);
  CREATE INDEX history_origin ON history(origin);
  CREATE TABLE downloads (
    id TEXT PRIMARY KEY, url TEXT NOT NULL, filename TEXT NOT NULL, path TEXT NOT NULL DEFAULT '',
    total_bytes INTEGER NOT NULL DEFAULT 0, received_bytes INTEGER NOT NULL DEFAULT 0,
    state TEXT NOT NULL, risky INTEGER NOT NULL DEFAULT 0, started_at INTEGER NOT NULL
  );
  `,
  // v2: session restore + extensions
  `
  CREATE TABLE kv (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE extensions (
    id TEXT PRIMARY KEY, path TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
    version TEXT NOT NULL, added_at INTEGER NOT NULL
  );
  `,
  // v3: editable workspaces (colour and icon)
  `
  ALTER TABLE workspaces ADD COLUMN color TEXT NOT NULL DEFAULT '';
  ALTER TABLE workspaces ADD COLUMN icon TEXT NOT NULL DEFAULT '';
  `
]

export function migrate(db: DatabaseSync): void {
  const row = db.prepare('PRAGMA user_version').get() as unknown as { user_version: number }
  for (let version = row.user_version; version < MIGRATIONS.length; version++) {
    db.exec('BEGIN')
    try {
      db.exec(MIGRATIONS[version] as string)
      db.exec(`PRAGMA user_version = ${version + 1}`)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
}

export function openDatabase(path: string): DatabaseSync {
  const sqlite = process.getBuiltinModule?.('node:sqlite')
  if (!sqlite) throw new Error('This version of Electron does not include the built-in node:sqlite module.')
  const db = new sqlite.DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA synchronous = NORMAL;')
  migrate(db)
  return db
}
