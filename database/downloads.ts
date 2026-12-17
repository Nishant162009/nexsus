import type { DatabaseSync } from 'node:sqlite'
import type { DownloadItemState, DownloadState } from '../shared/library.ts'

type Row = {
  id: string; url: string; filename: string; path: string; total_bytes: number; received_bytes: number
  state: string; risky: number; started_at: number
}

const toState = (r: Row): DownloadItemState => ({
  id: r.id, url: r.url, filename: r.filename, path: r.path, totalBytes: r.total_bytes,
  receivedBytes: r.received_bytes, state: r.state as DownloadState, risky: r.risky === 1, startedAt: r.started_at
})

export function createDownloadRepo(db: DatabaseSync) {
  return {
    upsert(d: DownloadItemState): void {
      db.prepare(
        `INSERT INTO downloads (id, url, filename, path, total_bytes, received_bytes, state, risky, started_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET filename = excluded.filename, path = excluded.path,
           total_bytes = excluded.total_bytes, received_bytes = excluded.received_bytes,
           state = excluded.state, risky = excluded.risky`
      ).run(d.id, d.url.slice(0, 2048), d.filename, d.path, d.totalBytes, d.receivedBytes, d.state, d.risky ? 1 : 0, d.startedAt)
    },

    list(limit = 100): DownloadItemState[] {
      return (db.prepare('SELECT * FROM downloads ORDER BY started_at DESC LIMIT ?').all(limit) as unknown as Row[]).map(toState)
    },

    remove(id: string): void {
      db.prepare('DELETE FROM downloads WHERE id = ?').run(id)
    },

    clearFinished(): void {
      db.prepare("DELETE FROM downloads WHERE state IN ('completed', 'cancelled', 'interrupted')").run()
    },

    /** Downloads that were running when NEXUS closed can no longer continue. */
    markInterrupted(): void {
      db.prepare("UPDATE downloads SET state = 'interrupted' WHERE state IN ('progressing', 'paused')").run()
    }
  }
}
export type DownloadRepo = ReturnType<typeof createDownloadRepo>
