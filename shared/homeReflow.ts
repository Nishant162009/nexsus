/**
 * When the window is narrower than the space the widgets were arranged in, they would overlap or run off the
 * edge. Instead of squashing them, lay them out again in reading order (top to bottom, left to right), wrapping
 * onto new rows. The saved positions are never touched: widening the window brings the arrangement back.
 */
export interface Box { id: string; x: number; y: number; w: number; h: number }

const GAP = 8

export function needsReflow(boxes: readonly Box[], canvasWidth: number): boolean {
  return canvasWidth > 0 && boxes.some((b) => b.x + b.w > canvasWidth + 1)
}

export function reflow(boxes: readonly Box[], canvasWidth: number): { frames: Map<string, Box>; height: number } {
  const maxW = Math.max(120, canvasWidth - GAP * 2)
  const ordered = [...boxes].sort((a, b) => a.y - b.y || a.x - b.x)
  const frames = new Map<string, Box>()
  let x = GAP
  let y = GAP
  let rowH = 0
  for (const b of ordered) {
    const w = Math.min(b.w, maxW)
    if (x > GAP && x + w > canvasWidth - GAP) {
      x = GAP
      y += rowH + GAP
      rowH = 0
    }
    frames.set(b.id, { id: b.id, x, y, w, h: b.h })
    x += w + GAP
    rowH = Math.max(rowH, b.h)
  }
  return { frames, height: y + rowH + GAP }
}
