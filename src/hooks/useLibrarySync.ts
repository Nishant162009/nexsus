import { useEffect } from 'react'
import { useLibrary } from '@/stores/libraryStore'

/** Keeps bookmarks and downloads in sync with the main process. */
export function useLibrarySync(): void {
  useEffect(() => {
    const api = window.nexus
    const { setBookmarks, setDownloads } = useLibrary.getState()
    const offBookmarks = api.bookmarks.onChanged(setBookmarks)
    const offDownloads = api.downloads.onChanged(setDownloads)
    void api.bookmarks.get().then(setBookmarks)
    void api.downloads.get().then(setDownloads)
    return () => {
      offBookmarks()
      offDownloads()
    }
  }, [])
}
