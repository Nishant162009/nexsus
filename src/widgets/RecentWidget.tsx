import { useEffect, useState } from 'react'
import type { HistorySite } from '../../shared/library'
import { SiteList } from './SiteList'

export function RecentWidget() {
  const [pages, setPages] = useState<HistorySite[]>([])
  useEffect(() => {
    void window.nexus.history.recent(12).then(setPages)
  }, [])
  return <SiteList items={pages.map((p) => ({ key: p.url, url: p.url, title: p.title }))} empty="Pages you visit will show up here." />
}
