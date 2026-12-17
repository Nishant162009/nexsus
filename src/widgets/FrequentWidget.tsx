import { useEffect, useState } from 'react'
import type { HistorySite } from '../../shared/library'
import { SiteList } from './SiteList'

export function FrequentWidget() {
  const [sites, setSites] = useState<HistorySite[]>([])
  useEffect(() => {
    void window.nexus.history.top(12).then(setSites)
  }, [])
  return <SiteList items={sites.map((s) => ({ key: s.url, url: s.url, title: s.title }))} empty="Sites you visit often will show up here." />
}
