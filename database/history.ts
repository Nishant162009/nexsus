import type { DatabaseSync } from 'node:sqlite'
import type { ClearRange, HistoryEntry, HistoryQuery, HistoryResult, HistorySite } from '../shared/library.ts'

const HOUR = 3_600_000
const RANGE_MS: Record<Exclude<ClearRange, 'all'>, number> = { hour: HOUR, day: 24 * HOUR, week: 7 * 24 * HOUR }
const likePattern = (s: string): string => `%${s.replace(/[\\%_]/g, '\\$&')}%`
const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.floor(v)))

function originOf(url: string): string {
  try {
    return new URL(url).origin
  } catch {
    return ''
  }
}

function hostOf(origin: string): string {
  try {
    return new URL(origin).hostname.replace(/^www\./, '')
  } catch {
    return origin
  }
}

type Row = { id: number; url: string; title: string; visited_at: number }

export function createHistoryRepo(db: DatabaseSync) {
  return {
    record(url: string, title: string, now: number = Date.now()): number {
      const result = db.prepare('INSERT INTO history (url, title, origin, visited_at) VALUES (?, ?, ?, ?)').run(url.slice(0, 2048), title.slice(0, 300), originOf(url), now)
      return Number(result.lastInsertRowid)
    },

    /**
     * Fills in a page's title. Row ids can be reused after rows are deleted, so when the url is given the row
     * must still be that page: a late title from an old tab must never rename someone else's entry.
     */
    updateTitle(id: number, title: string, url?: string): void {
      if (url === undefined) db.prepare('UPDATE history SET title = ? WHERE id = ?').run(title.slice(0, 300), id)
      else db.prepare('UPDATE history SET title = ? WHERE id = ? AND url = ?').run(title.slice(0, 300), id, url.slice(0, 2048))
    },

    query({ search, limit, offset }: HistoryQuery): HistoryResult {
      const lim = clamp(limit, 1, 500)
      const off = clamp(offset, 0, 1_000_000)
      const term = search.trim().slice(0, 200)
      const rows = (term
        ? db.prepare("SELECT id, url, title, visited_at FROM history WHERE url LIKE ? ESCAPE '\\' OR title LIKE ? ESCAPE '\\' ORDER BY visited_at DESC, id DESC LIMIT ? OFFSET ?").all(likePattern(term), likePattern(term), lim + 1, off)
        : db.prepare('SELECT id, url, title, visited_at FROM history ORDER BY visited_at DESC, id DESC LIMIT ? OFFSET ?').all(lim + 1, off)) as unknown as Row[]
      const entries: HistoryEntry[] = rows.slice(0, lim).map((r) => ({ id: r.id, url: r.url, title: r.title, visitedAt: r.visited_at }))
      return { entries, hasMore: rows.length > lim }
    },

    remove(id: number): void {
      db.prepare('DELETE FROM history WHERE id = ?').run(id)
    },

    clear(range: ClearRange, now: number = Date.now()): void {
      const cutoff = range === 'all' ? 0 : now - RANGE_MS[range]
      db.prepare('DELETE FROM history WHERE visited_at >= ?').run(cutoff)
    },

    /** Most visited sites (grouped by origin). */
    top(limit: number): HistorySite[] {
      const rows = db.prepare("SELECT origin, COUNT(*) AS visits, MAX(visited_at) AS last FROM history WHERE origin != '' GROUP BY origin ORDER BY visits DESC, last DESC LIMIT ?").all(clamp(limit, 1, 50)) as unknown as Array<{ origin: string; visits: number; last: number }>
      return rows.map((r) => ({ url: `${r.origin}/`, title: hostOf(r.origin), visits: r.visits, lastVisited: r.last }))
    },

    /** Most recently visited pages (each URL once). */
    recent(limit: number): HistorySite[] {
      const rows = db.prepare('SELECT url, title, visited_at FROM history WHERE id IN (SELECT MAX(id) FROM history GROUP BY url) ORDER BY id DESC LIMIT ?').all(clamp(limit, 1, 50)) as unknown as Array<{ url: string; title: string; visited_at: number }>
      return rows.map((r) => ({ url: r.url, title: r.title || r.url, visits: 1, lastVisited: r.visited_at }))
    },

    /** Delete every visit to a host and its subdomains. */
    removeHost(host: string): void {
      const h = host.toLowerCase().replace(/^\./, '')
      const origins = db.prepare("SELECT DISTINCT origin FROM history WHERE origin != ''").all() as unknown as Array<{ origin: string }>
      for (const { origin } of origins) {
        let name = ''
        try { name = new URL(origin).hostname.toLowerCase() } catch { continue }
        if (name === h || name.endsWith(`.${h}`)) db.prepare('DELETE FROM history WHERE origin = ?').run(origin)
      }
    },

    /** Distinct sites that appear in history. */
    origins(): string[] {
      return (db.prepare("SELECT DISTINCT origin FROM history WHERE origin != '' LIMIT 2000").all() as unknown as Array<{ origin: string }>).map((r) => r.origin)
    },

    /** Delete visits older than the given timestamp. */
    prune(olderThan: number): void {
      db.prepare('DELETE FROM history WHERE visited_at < ?').run(olderThan)
    }
  }
}
export type HistoryRepo = ReturnType<typeof createHistoryRepo>
