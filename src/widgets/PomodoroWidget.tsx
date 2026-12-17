import { useEffect, useRef, useState } from 'react'
import { Minus, Pause, Play, Plus, RotateCcw, SkipForward } from 'lucide-react'
import type { PomodoroData } from '../../shared/settings'
import { useSettings } from '@/stores/settingsStore'

type Mode = 'focus' | 'break'

export function PomodoroWidget({ id, data, variant }: { id: string; data: PomodoroData; variant: string }) {
  const [mode, setMode] = useState<Mode>('focus')
  const [left, setLeft] = useState(data.focusMin * 60)
  const [running, setRunning] = useState(false)
  const endsAt = useRef(0)
  const total = (mode === 'focus' ? data.focusMin : data.breakMin) * 60

  // Keep the shown time in step with the chosen length while stopped.
  useEffect(() => {
    if (!running) setLeft(total)
  }, [total, running])

  useEffect(() => {
    if (!running) return
    endsAt.current = Date.now() + left * 1000
    const timer = setInterval(() => {
      const remaining = Math.round((endsAt.current - Date.now()) / 1000)
      if (remaining > 0) return setLeft(remaining)
      const next: Mode = mode === 'focus' ? 'break' : 'focus'
      setMode(next)
      setLeft((next === 'focus' ? data.focusMin : data.breakMin) * 60)
      endsAt.current = Date.now() + (next === 'focus' ? data.focusMin : data.breakMin) * 60_000
    }, 250)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, mode])

  const skip = (): void => {
    const next: Mode = mode === 'focus' ? 'break' : 'focus'
    setRunning(false)
    setMode(next)
    setLeft((next === 'focus' ? data.focusMin : data.breakMin) * 60)
  }
  const adjust = (by: number): void => {
    const key = mode === 'focus' ? 'focusMin' : 'breakMin'
    const max = mode === 'focus' ? 120 : 60
    useSettings.getState().setWidgetData(id, { ...data, [key]: Math.min(max, Math.max(1, data[key] + by)) })
  }
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')
  const progress = total > 0 ? 1 - left / total : 0
  const ring = variant === 'ring'
  const btn = 'grid h-7 w-7 place-items-center rounded-full text-muted transition-colors hover:bg-fg/[0.1] hover:text-fg'

  return (
    <div className="flex h-full flex-col items-center justify-center gap-1.5 px-3">
      <div className="text-[12px] uppercase tracking-wider text-muted">{mode === 'focus' ? 'Focus' : 'Break'}</div>
      {ring ? (
        <div className="relative grid h-[80px] w-[80px] shrink-0 place-items-center">
          <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 -rotate-90">
            <circle cx="50" cy="50" r="44" fill="none" strokeWidth="6" className="stroke-fg/[0.12]" />
            <circle cx="50" cy="50" r="44" fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-accent transition-[stroke-dashoffset] duration-300" strokeDasharray={2 * Math.PI * 44} strokeDashoffset={2 * Math.PI * 44 * (1 - progress)} />
          </svg>
          <span className="font-display text-[20px] font-light tabular-nums">{mm}:{ss}</span>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1">
            {!running && <button type="button" aria-label="Shorter" onClick={() => adjust(-1)} className={btn}><Minus size={12} /></button>}
            <span className="font-display text-[38px] font-light leading-none tabular-nums tracking-tight">{mm}:{ss}</span>
            {!running && <button type="button" aria-label="Longer" onClick={() => adjust(1)} className={btn}><Plus size={12} /></button>}
          </div>
          <div className="h-1 w-3/4 overflow-hidden rounded-full bg-fg/[0.1]">
            <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
          </div>
        </>
      )}
      <div className="flex items-center gap-1">
        {ring && !running && <button type="button" aria-label="Shorter" onClick={() => adjust(-1)} className={btn}><Minus size={12} /></button>}
        <button type="button" aria-label="Reset" onClick={() => { setRunning(false); setLeft(total) }} className={btn}><RotateCcw size={13} /></button>
        <button
          type="button"
          aria-label={running ? 'Pause' : 'Start'}
          onClick={() => setRunning((r) => !r)}
          className="grid h-8 w-8 place-items-center rounded-full bg-accent text-accent-fg hover:opacity-90"
        >
          {running ? <Pause size={14} /> : <Play size={14} />}
        </button>
        <button type="button" aria-label="Skip" onClick={skip} className={btn}><SkipForward size={13} /></button>
        {ring && !running && <button type="button" aria-label="Longer" onClick={() => adjust(1)} className={btn}><Plus size={12} /></button>}
      </div>
    </div>
  )
}
