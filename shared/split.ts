import type { Rect } from './tabs.ts'

/** Space between the two panes (the draggable divider lives here). */
export const SPLIT_GAP = 8
/** Strip above each pane where the interface draws the "active pane" marker. */
export const SPLIT_MARKER = 4
export const MIN_RATIO = 0.2
export const MAX_RATIO = 0.8

export const clampRatio = (ratio: number): number =>
  Number.isFinite(ratio) ? Math.min(MAX_RATIO, Math.max(MIN_RATIO, ratio)) : 0.5

/**
 * Where the two panes go inside `area`. Used by BOTH the main process (to place the native page views)
 * and the interface (to draw error pages, markers and the divider), so they always line up exactly.
 */
export function splitRects(area: Rect, ratio: number): { left: Rect; right: Rect } {
  const usable = Math.max(0, area.width - SPLIT_GAP)
  const leftWidth = Math.round(usable * clampRatio(ratio))
  const rightWidth = usable - leftWidth
  const y = area.y + SPLIT_MARKER
  const height = Math.max(0, area.height - SPLIT_MARKER)
  return {
    left: { x: area.x, y, width: leftWidth, height },
    right: { x: area.x + leftWidth + SPLIT_GAP, y, width: rightWidth, height }
  }
}
