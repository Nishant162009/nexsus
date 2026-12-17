import { useLibrary } from '@/stores/libraryStore'
import { SiteList } from './SiteList'

export function BookmarksWidget() {
  const bookmarks = useLibrary((s) => s.bookmarks.bookmarks)
  return (
    <SiteList
      items={bookmarks.slice(0, 30).map((b) => ({ key: b.id, url: b.url, title: b.title }))}
      empty="Press Ctrl+D on any page to bookmark it."
    />
  )
}
