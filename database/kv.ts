import type { DatabaseSync } from 'node:sqlite'

/** Tiny key/value store (used for the saved session). */
export function createKvRepo(db: DatabaseSync) {
  return {
    get(key: string): string | null {
      const row = db.prepare('SELECT value FROM kv WHERE key = ?').get(key) as unknown as { value: string } | undefined
      return row ? row.value : null
    },
    set(key: string, value: string): void {
      db.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value)
    },
    delete(key: string): void {
      db.prepare('DELETE FROM kv WHERE key = ?').run(key)
    }
  }
}
export type KvRepo = ReturnType<typeof createKvRepo>
