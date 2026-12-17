import { useCallback, useRef, useState } from 'react'
import { hostOf } from '@/lib/format'
import type { TabState } from '../../../shared/tabs'

export interface PreviewState {
  tab: TabState
  /** Distance from the top of the sidebar. */
  top: number
  image: string | null
}

export interface PreviewHandlers {
  show: (tab: TabState, element: HTMLElement) => void
  hide: () => void
}

/** Hover preview of a tab (a snapshot of its page), shown after a short delay. */
export function useTabPreview(navRef: { current: HTMLElement | null }, enabled: boolean): PreviewHandlers & { state: PreviewState | null } {
  const [state, setState] = useState<PreviewState | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const token = useRef(0)

  const hide = useCallback((): void => {
    token.current++ // any request still in flight is now stale
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setState(null)
  }, [])

  const show = useCallback(
    (tab: TabState, element: HTMLElement): void => {
      if (!enabled) return
      hide()
      const mine = token.current
      timer.current = setTimeout(() => {
        void (async () => {
          const image = tab.url !== '' ? await window.nexus.browser.getTabPreview(tab.id) : null
          const nav = navRef.current
          if (mine !== token.current || !nav || !element.isConnected) return
          const top = element.getBoundingClientRect().bottom - nav.getBoundingClientRect().top + 6
          setState({ tab, top, image })
        })()
      }, 450)
    },
    [enabled, hide, navRef]
  )

  return { state, show, hide }
}

export function TabPreviewCard({ preview }: { preview: PreviewState | null }) {
  if (!preview) return null
  const { tab } = preview
  return (
    <div
      role="tooltip"
      style={{ top: preview.top }}
      className="pointer-events-none absolute left-2 right-2 z-50 overflow-hidden rounded-lg border border-glass-line bg-glass shadow-xl shadow-black/30 backdrop-blur-xl"
    >
      {preview.image && <img src={preview.image} alt="" className="h-[104px] w-full object-cover object-top" />}
      <div className="px-3 py-2">
        <p className="truncate font-medium text-fg">{tab.title || 'New tab'}</p>
        {tab.url && <p className="truncate text-[11px] text-muted">{hostOf(tab.url)}</p>}
      </div>
    </div>
  )
}
