import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useElementSize } from '@/hooks/useElementSize'
import { cn } from '@/lib/cn'
import { useBrowserStore, useTabs } from '@/stores/browserStore'
import { clampRatio, splitRects, SPLIT_GAP, SPLIT_MARKER } from '../../../shared/split'
import type { Rect, SplitState, TabState } from '../../../shared/tabs'
import { ErrorPage } from './ErrorPage'

/**
 * Draws everything split view needs that the native page views cannot: the divider, the active-pane
 * marker, and error / blank / placeholder content for panes that currently have no page showing.
 * Geometry comes from the same function the main process uses, so the two always line up.
 */
export function SplitLayer({ split, surfaceRef }: { split: SplitState; surfaceRef: { current: HTMLElement | null } }) {
  const size = useElementSize(surfaceRef)
  const tabs = useTabs()
  const activeId = useBrowserStore((s) => s.snapshot?.activeTabId ?? null)
  const [dragRatio, setDragRatio] = useState<number | null>(null)
  const latest = useRef<number | null>(null)
  const api = window.nexus.browser

  const ratio = dragRatio ?? split.ratio
  const rects = splitRects({ x: 0, y: 0, width: size.width, height: size.height }, ratio)
  const left = tabs.find((t) => t.id === split.leftTabId)
  const right = tabs.find((t) => t.id === split.rightTabId)
  const dragging = dragRatio !== null

  const onDown = (e: ReactPointerEvent<HTMLElement>): void => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    latest.current = split.ratio
    setDragRatio(split.ratio)
    void api.setSplitDragging(true)
  }

  const onMove = (e: ReactPointerEvent<HTMLElement>): void => {
    const surface = surfaceRef.current
    if (latest.current === null || !surface) return
    const box = surface.getBoundingClientRect()
    const next = clampRatio((e.clientX - box.left - SPLIT_GAP / 2) / Math.max(1, box.width - SPLIT_GAP))
    latest.current = next
    setDragRatio(next)
  }

  const onUp = (): void => {
    const final = latest.current
    latest.current = null
    if (final === null) return
    void api
      .setSplitRatio(final)
      .then(() => api.setSplitDragging(false))
      .then(() => setDragRatio(null))
  }

  const pane = (tab: TabState | undefined, rect: Rect) => {
    if (!tab) return null
    const content = dragging ? (
      <div className="grid h-full place-items-center px-4 text-center text-muted">
        <span className="truncate">{tab.title || 'New tab'}</span>
      </div>
    ) : tab.error ? (
      <ErrorPage error={tab.error} />
    ) : tab.url === '' ? (
      <div className="grid h-full place-items-center px-4 text-center text-muted">
        Type an address or a search in the address bar to open a page here.
      </div>
    ) : null
    if (!content) return null
    return (
      <div
        key={tab.id}
        onPointerDown={() => void api.activateTab(tab.id)}
        style={{ left: rect.x, top: rect.y, width: rect.width, height: rect.height }}
        className="absolute overflow-auto rounded-md bg-bg1"
      >
        {content}
      </div>
    )
  }

  const marker = (tabId: string, rect: Rect) => (
    <div
      aria-hidden
      key={`marker-${tabId}`}
      style={{ left: rect.x, width: rect.width, top: 0, height: SPLIT_MARKER - 1 }}
      className={cn('absolute rounded-full transition-colors', tabId === activeId ? 'bg-accent' : 'bg-fg/[0.12]')}
    />
  )

  return (
    <div className="absolute inset-0">
      {marker(split.leftTabId, rects.left)}
      {marker(split.rightTabId, rects.right)}
      {pane(left, rects.left)}
      {pane(right, rects.right)}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize split view"
        aria-valuemin={20}
        aria-valuemax={80}
        aria-valuenow={Math.round(ratio * 100)}
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') void api.setSplitRatio(split.ratio - 0.02)
          if (e.key === 'ArrowRight') void api.setSplitRatio(split.ratio + 0.02)
        }}
        title="Drag to resize. Double-click to reset."
        onDoubleClick={() => void api.setSplitRatio(0.5)}
        style={{ left: rects.left.width, width: SPLIT_GAP, top: SPLIT_MARKER, height: rects.left.height }}
        className="group absolute cursor-col-resize touch-none"
      >
        <div className="mx-auto h-full w-[2px] rounded-full bg-fg/[0.14] transition-colors group-hover:bg-accent group-focus-visible:bg-accent" />
      </div>
    </div>
  )
}
