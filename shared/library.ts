/** Types for bookmarks, history and downloads (shared by main, preload and interface). */

export interface BookmarkFolder { id: string; name: string }
export interface Bookmark { id: string; folderId: string | null; title: string; url: string; createdAt: number }
export interface BookmarksData { folders: BookmarkFolder[]; bookmarks: Bookmark[] }
export interface BookmarkPatch { title?: string; folderId?: string | null }

export interface HistoryEntry { id: number; url: string; title: string; visitedAt: number }
export interface HistoryQuery { search: string; limit: number; offset: number }
export interface HistoryResult { entries: HistoryEntry[]; hasMore: boolean }
export type ClearRange = 'hour' | 'day' | 'week' | 'all'
export const CLEAR_RANGES: readonly ClearRange[] = ['hour', 'day', 'week', 'all']
/** A site (frequent) or a page (recent) shown on the homepage. */
export interface HistorySite { url: string; title: string; visits: number; lastVisited: number }

export type DownloadState = 'progressing' | 'paused' | 'completed' | 'cancelled' | 'interrupted'
export interface DownloadItemState {
  id: string
  url: string
  filename: string
  /** Absolute path on disk ('' until a location is chosen). */
  path: string
  totalBytes: number
  receivedBytes: number
  state: DownloadState
  /** Executable/script type: opening needs explicit confirmation. */
  risky: boolean
  startedAt: number
}
