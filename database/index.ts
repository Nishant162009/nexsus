import type { DatabaseSync } from 'node:sqlite'
import { createBookmarkRepo } from './bookmarks.ts'
import { createDownloadRepo } from './downloads.ts'
import { createExtensionRepo } from './extensions.ts'
import { createHistoryRepo } from './history.ts'
import { createKvRepo } from './kv.ts'
import { createWorkspaceRepo } from './workspaces.ts'

export { openDatabase } from './connection.ts'
export type { BookmarkRepo } from './bookmarks.ts'
export type { DownloadRepo } from './downloads.ts'
export type { ExtensionRepo, ExtensionRow } from './extensions.ts'
export type { HistoryRepo } from './history.ts'
export type { KvRepo } from './kv.ts'
export type { WorkspaceRepo } from './workspaces.ts'

export function createRepos(db: DatabaseSync) {
  return {
    workspaces: createWorkspaceRepo(db),
    bookmarks: createBookmarkRepo(db),
    history: createHistoryRepo(db),
    downloads: createDownloadRepo(db),
    kv: createKvRepo(db),
    extensions: createExtensionRepo(db)
  }
}
export type Repos = ReturnType<typeof createRepos>
