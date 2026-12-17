import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import { cleanWorkspaceColor, cleanWorkspaceIcon, type Workspace } from '../shared/tabs.ts'

const clean = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, 40)

export function createWorkspaceRepo(db: DatabaseSync) {
  const list = (): Workspace[] =>
    (db.prepare('SELECT id, name, isolated, color, icon FROM workspaces ORDER BY position, created_at').all() as unknown as Array<{
      id: string; name: string; isolated: number; color: string; icon: string
    }>).map((r) => ({ id: r.id, name: r.name, isolated: r.isolated === 1, private: false, color: r.color, icon: r.icon }))

  return {
    list,

    ensureDefault(): void {
      if (list().length === 0) {
        db.prepare('INSERT INTO workspaces (id, name, isolated, position, created_at) VALUES (?, ?, 0, 0, ?)').run('personal', 'Personal', Date.now())
      }
    },

    create(name: string, isolated: boolean): Workspace {
      const id = randomUUID()
      const finalName = clean(name) || 'Workspace'
      const next = db.prepare('SELECT COALESCE(MAX(position), -1) + 1 AS p FROM workspaces').get() as unknown as { p: number }
      db.prepare('INSERT INTO workspaces (id, name, isolated, position, created_at) VALUES (?, ?, ?, ?, ?)').run(id, finalName, isolated ? 1 : 0, next.p, Date.now())
      return { id, name: finalName, isolated, private: false, color: '', icon: '' }
    },

    rename(id: string, name: string): void {
      const finalName = clean(name)
      if (finalName) db.prepare('UPDATE workspaces SET name = ? WHERE id = ?').run(finalName, id)
    },

    /** Changes only the fields that are given. Invalid colours or icons become "default". */
    update(id: string, patch: { name?: string; color?: string; icon?: string }): void {
      if (patch.name !== undefined) this.rename(id, patch.name)
      if (patch.color !== undefined) db.prepare('UPDATE workspaces SET color = ? WHERE id = ?').run(cleanWorkspaceColor(patch.color), id)
      if (patch.icon !== undefined) db.prepare('UPDATE workspaces SET icon = ? WHERE id = ?').run(cleanWorkspaceIcon(patch.icon), id)
    },

    /** Moves a workspace one place up (-1) or down (+1) in the list. */
    move(id: string, direction: -1 | 1): void {
      const ids = list().map((w) => w.id)
      const from = ids.indexOf(id)
      const to = from + direction
      if (from < 0 || to < 0 || to >= ids.length) return
      ids.splice(to, 0, ids.splice(from, 1)[0] as string)
      const set = db.prepare('UPDATE workspaces SET position = ? WHERE id = ?')
      ids.forEach((wid, position) => set.run(position, wid))
    },

    /** The last workspace can never be removed. */
    remove(id: string): boolean {
      if (list().length <= 1) return false
      return Number(db.prepare('DELETE FROM workspaces WHERE id = ?').run(id).changes) > 0
    }
  }
}
export type WorkspaceRepo = ReturnType<typeof createWorkspaceRepo>
