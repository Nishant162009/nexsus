import { useEffect, useMemo, useRef, useState } from 'react'
import { Check, SlidersHorizontal } from 'lucide-react'
import { useSettings } from '@/stores/settingsStore'
import { useUiStore } from '@/stores/uiStore'
import { CustomizePanel } from './CustomizePanel'
import { WidgetBody } from './WidgetBody'
import { needsReflow, reflow } from '../../../shared/homeReflow'
import { WidgetFrame } from './WidgetFrame'

/** The new-tab homepage: a free-form canvas of widgets over the wallpaper. */
export function HomePage() {
  const widgets = useSettings((s) => s.settings.home.widgets)
  const editing = useUiStore((s) => s.homeEditing)
  const setEditing = useUiStore((s) => s.setHomeEditing)
  const canvasRef = useRef<HTMLDivElement>(null)
  const [canvas, setCanvas] = useState({ w: 0, h: 0 })

  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const observer = new ResizeObserver(() => setCanvas({ w: el.clientWidth, h: el.clientHeight }))
    observer.observe(el)
    setCanvas({ w: el.clientWidth, h: el.clientHeight })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!editing) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setEditing(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editing, setEditing])

  // Leaving the homepage (opening a site, switching tab) always ends edit mode.
  useEffect(() => () => setEditing(false), [setEditing])

  // Narrow window: lay the widgets out again in reading order (saved positions stay as they are).
  const compact = useMemo(() => {
    if (!needsReflow(widgets, canvas.w)) return null
    return reflow(widgets, canvas.w)
  }, [widgets, canvas.w])

  return (
    <div ref={canvasRef} className={compact ? 'relative h-full w-full overflow-y-auto overflow-x-hidden' : 'relative h-full w-full overflow-hidden'}>
      {compact && <div aria-hidden className="pointer-events-none absolute left-0 top-0 w-px" style={{ height: compact.height }} />}
      {widgets.map((widget) => (
        <WidgetFrame key={widget.id} widget={widget} canvas={canvas} editing={editing && !compact} frame={compact?.frames.get(widget.id)}>
          <WidgetBody widget={widget} />
        </WidgetFrame>
      ))}

      {compact && editing && (
        <p className="absolute inset-x-0 bottom-3 z-50 mx-auto w-fit rounded-full bg-black/60 px-4 py-1.5 text-[12px] text-fg">
          The window is narrow, so widgets are stacked. Make it wider to move or resize them.
        </p>
      )}

      {widgets.length === 0 && !editing && (
        <p className="absolute inset-0 grid place-items-center text-muted">Your homepage is empty. Choose Customise to add widgets.</p>
      )}

      <button
        type="button"
        onClick={() => setEditing(!editing)}
        className="glass absolute right-3 top-3 z-[100001] flex items-center gap-2 rounded-lg px-3 py-1.5 text-fg transition-colors hover:text-accent"
      >
        {editing ? <Check size={14} strokeWidth={2} className="text-accent" /> : <SlidersHorizontal size={14} strokeWidth={1.75} />}
        {editing ? 'Done' : 'Customise'}
      </button>

      {editing && <CustomizePanel />}
    </div>
  )
}
