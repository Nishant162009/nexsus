import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'

export interface ExtensionRow { id: string; path: string; name: string; version: string }

export function createExtensionRepo(db: DatabaseSync) {
  const list = (): ExtensionRow[] =>
    db.prepare('SELECT id, path, name, version FROM extensions ORDER BY added_at').all() as unknown as ExtensionRow[]

  return {
    list: (): ExtensionRow[] => list().map((r) => ({ id: r.id, path: r.path, name: r.name, version: r.version })),

    findByPath(path: string): ExtensionRow | null {
      return list().find((r) => r.path === path) ?? null
    },

    /** Returns the existing row if this folder was already added. */
    add(path: string, name: string, version: string): ExtensionRow {
      const existing = list().find((r) => r.path === path)
      if (existing) return existing
      const id = randomUUID()
      db.prepare('INSERT INTO extensions (id, path, name, version, added_at) VALUES (?, ?, ?, ?, ?)').run(id, path, name.slice(0, 100), version.slice(0, 40), Date.now())
      return { id, path, name, version }
    },

    remove(id: string): void {
      db.prepare('DELETE FROM extensions WHERE id = ?').run(id)
    }
  }
}
export type ExtensionRepo = ReturnType<typeof createExtensionRepo>
