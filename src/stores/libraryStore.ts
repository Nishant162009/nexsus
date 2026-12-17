import { create } from 'zustand'
import type { BookmarksData, DownloadItemState } from '../../shared/library'

interface LibraryState {
  /** Mirrors of data owned by the main process (SQLite). Updated by push events. */
  bookmarks: BookmarksData
  downloads: DownloadItemState[]
  setBookmarks: (data: BookmarksData) => void
  setDownloads: (items: DownloadItemState[]) => void
}

export const useLibrary = create<LibraryState>((set) => ({
  bookmarks: { folders: [], bookmarks: [] },
  downloads: [],
  setBookmarks: (bookmarks) => set({ bookmarks }),
  setDownloads: (downloads) => set({ downloads })
}))
