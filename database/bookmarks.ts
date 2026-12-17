import { randomUUID } from 'node:crypto'
import type { DatabaseSync } from 'node:sqlite'
import type { Bookmark, BookmarkFolder, BookmarkPatch, BookmarksData } from '../shared/library.ts'
import { isWebUrl } from '../shared/url.ts'

type BookmarkRow = { id: string; folder_id: string | null; title: string; url: string; created_at: number }
const toBookmark = (r: BookmarkRow): Bookmark => ({ id: r.id, folderId: r.folder_id, title: r.title, url: r.url, createdAt: r.created_at })
const cleanTitle = (t: string): string => t.replace(/\s+/g, ' ').trim().slice(0, 200)
const cleanFolder = (t: string): string => t.replace(/\s+/g, ' ').trim().slice(0, 60)

export function createBookmarkRepo(db: DatabaseSync) {
  const nextPosition = (table: 'bookmarks' | 'bookmark_folders'): number =>
    (db.prepare(`SELECT COALESCE(MAX(position), -1) + 1 AS p FROM ${table}`).get() as unknown as { p: number }).p

  const findByUrl = (url: string): Bookmark | null => {
    const row = db.prepare('SELECT id, folder_id, title, url, created_at FROM bookmarks WHERE url = ?').get(url) as unknown as BookmarkRow | undefined
    return row ? toBookmark(row) : null
  }

  return {
    findByUrl,

    list(): BookmarksData {
      const folders = (db.prepare('SELECT id, name FROM bookmark_folders ORDER BY position').all() as unknown as BookmarkFolder[]).map((f) => ({ id: f.id, name: f.name }))
      const bookmarks = (db.prepare('SELECT id, folder_id, title, url, created_at FROM bookmarks ORDER BY position DESC').all() as unknown as BookmarkRow[]).map(toBookmark)
      return { folders, bookmarks }
    },

    /** Returns null for anything that is not an http(s) page. Adding the same URL twice returns the first. */
    add(url: string, title: string, folderId: string | null = null): Bookmark | null {
      if (!isWebUrl(url) || url.length > 2048) return null
      const existing = findByUrl(url)
      if (existing) return existing
      const id = randomUUID()
      const finalTitle = cleanTitle(title) || new URL(url).hostname
      db.prepare('INSERT INTO bookmarks (id, folder_id, title, url, position, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(id, folderId, finalTitle, url, nextPosition('bookmarks'), Date.now())
      return findByUrl(url)
    },

    remove(id: string): void {
      db.prepare('DELETE FROM bookmarks WHERE id = ?').run(id)
    },

    update(id: string, patch: BookmarkPatch): void {
      if (patch.title !== undefined) {
        const title = cleanTitle(patch.title)
        if (title) db.prepare('UPDATE bookmarks SET title = ? WHERE id = ?').run(title, id)
      }
      if (patch.folderId !== undefined) {
        const folderOk = patch.folderId === null || db.prepare('SELECT 1 AS ok FROM bookmark_folders WHERE id = ?').get(patch.folderId) !== undefined
        db.prepare('UPDATE bookmarks SET folder_id = ? WHERE id = ?').run(folderOk ? patch.folderId : null, id)
      }
    },

    createFolder(name: string): BookmarkFolder {
      const id = randomUUID()
      const finalName = cleanFolder(name) || 'New folder'
      db.prepare('INSERT INTO bookmark_folders (id, name, position) VALUES (?, ?, ?)').run(id, finalName, nextPosition('bookmark_folders'))
      return { id, name: finalName }
    },

    renameFolder(id: string, name: string): void {
      const finalName = cleanFolder(name)
      if (finalName) db.prepare('UPDATE bookmark_folders SET name = ? WHERE id = ?').run(finalName, id)
    },

    /** Bookmarks inside the folder are kept and become unfiled. */
    removeFolder(id: string): void {
      db.prepare('DELETE FROM bookmark_folders WHERE id = ?').run(id)
    }
  }
}
export type BookmarkRepo = ReturnType<typeof createBookmarkRepo>
