import { useRef, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { WIDGET_LIMITS, type WidgetInstance } from '../../../shared/settings'
import { cn } from '@/lib/cn'
import { useSettings } from '@/stores/settingsStore'
import { useUiStore } from '@/stores/uiStore'
import { WIDGET_META } from '@/widgets/meta'

const GRID = 8
const snap = (v: number): number => Math.round(v / GRID) * GRID
const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))

interface DragState {
  mode: 'move' | 'resize'
  startX: number
  startY: number
  ox: number
  oy: number
  ow: number
  oh: number
}

export function WidgetFrame({
  widget, canvas, editing, frame, children
}: {
  widget: WidgetInstance
  canvas: { w: number; h: number }
  editing: boolean
  /** Set when the window is too narrow for the saved arrangement: where to draw this widget instead. */
  frame?: { x: number; y: number; w: number; h: number }
  children: ReactNode
}) {
  const moveWidget = useSettings((s) => s.moveWidget)
  const resizeWidget = useSettings((s) => s.resizeWidget)
  const bringToFront = useSettings((s) => s.bringToFront)
  const removeWidget = useSettings((s) => s.removeWidget)
  const selectWidget = useUiStore((s) => s.selectWidget)
  const selected = useUiStore((s) => s.selectedWidgetId === widget.id)
  const drag = useRef<DragState | null>(null)
  const st = widget.style
  const lim = WIDGET_LIMITS[widget.type]
  const meta = WIDGET_META[widget.type]

  // Always keep widgets reachable, even if the window is smaller than when they were placed.
  const measured = canvas.w > 0 && canvas.h > 0
  const w = frame ? frame.w : measured ? Math.min(widget.w, canvas.w) : widget.w
  const h = frame ? frame.h : measured ? Math.min(widget.h, canvas.h) : widget.h
  const x = frame ? frame.x : measured ? clamp(widget.x, 0, Math.max(0, canvas.w - w)) : widget.x
  const y = frame ? frame.y : measured ? clamp(widget.y, 0, Math.max(0, canvas.h - h)) : widget.y

  const begin = (mode: DragState['mode']) => (e: ReactPointerEvent<HTMLElement>) => {
    e.preventDefault()
    e.stopPropagation()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { mode, startX: e.clientX, startY: e.clientY, ox: x, oy: y, ow: w, oh: h }
    bringToFront(widget.id)
    selectWidget(widget.id)
  }

  const onMove = (e: ReactPointerEvent<HTMLElement>): void => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (d.mode === 'move') {
      moveWidget(
        widget.id,
        snap(clamp(d.ox + dx, 0, Math.max(0, canvas.w - d.ow))),
        snap(clamp(d.oy + dy, 0, Math.max(0, canvas.h - d.oh)))
      )
    } else {
      resizeWidget(
        widget.id,
        snap(clamp(d.ow + dx, lim.minW, Math.max(lim.minW, canvas.w - d.ox))),
        snap(clamp(d.oh + dy, lim.minH, Math.max(lim.minH, canvas.h - d.oy)))
      )
    }
  }

  const end = (e: ReactPointerEvent<HTMLElement>): void => {
    drag.current = null
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
  }

  return (
    <section
      aria-label={meta.title}
      style={{
        left: x, top: y, width: w, height: h, zIndex: widget.z,
        borderRadius: st.radius,
        ...(st.blur !== null && { '--glass-blur': `${st.blur}px` }),
        ...(st.opacity !== null && { '--glass-alpha': `${st.opacity}%` }),
        ...(st.tint && { '--glass-tint': st.tint }),
        ...(!st.border && { borderColor: 'transparent' })
      } as React.CSSProperties}
      className={cn(
        'absolute overflow-hidden glass',
        editing && (selected ? 'outline outline-2 outline-offset-0 outline-accent' : 'outline outline-1 outline-offset-0 outline-accent/40')
      )}
    >
      {children}

      {editing && (
        <>
          <div
            onPointerDown={begin('move')}
            onPointerMove={onMove}
            onPointerUp={end}
            onPointerCancel={end}
            className="absolute inset-0 cursor-move bg-black/20"
          >
            <span className="pointer-events-none absolute left-2.5 top-2 flex items-center gap-1.5 rounded-md bg-black/50 px-2 py-0.5 text-[12px] text-fg">
              <meta.icon size={12} strokeWidth={1.75} />
              {meta.title}
            </span>
          </div>
          <button
            type="button"
            aria-label={`Remove ${meta.title}`}
            title="Remove widget"
            onClick={() => removeWidget(widget.id)}
            className="absolute right-2 top-2 grid h-6 w-6 place-items-center rounded-md bg-black/60 text-fg transition-colors hover:bg-[#c0392b]"
          >
            <X size={13} strokeWidth={2} />
          </button>
          <div
            role="presentation"
            title="Drag to resize"
            onPointerDown={begin('resize')}
            onPointerMove={onMove}
            onPointerUp={end}
            onPointerCancel={end}
            className="absolute bottom-0 right-0 h-5 w-5 cursor-nwse-resize"
          >
            <span className="absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-sm border-b-2 border-r-2 border-accent" />
          </div>
        </>
      )}
    </section>
  )
}
