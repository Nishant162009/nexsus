import { useNow } from './useNow'
import type { CountdownData } from '../../shared/settings'
import { useSettings } from '@/stores/settingsStore'

function daysUntil(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return null
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target.getTime() - today.getTime()) / 86_400_000)
}

function parts(date: string, now: Date): { d: number; h: number; m: number; s: number; past: boolean } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  if (!m) return null
  const diff = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() - now.getTime()
  const abs = Math.abs(diff) / 1000
  return { d: Math.floor(abs / 86400), h: Math.floor((abs % 86400) / 3600), m: Math.floor((abs % 3600) / 60), s: Math.floor(abs % 60), past: diff < 0 }
}

export function CountdownWidget({ id, data, variant }: { id: string; data: CountdownData; variant: string }) {
  const now = useNow(variant === 'live' ? 1000 : 60_000)
  const set = (patch: Partial<CountdownData>): void => useSettings.getState().setWidgetData(id, { ...data, ...patch })
  const days = daysUntil(data.date)
  const label = days === null ? 'Pick a date' : days === 0 ? 'Today!' : days > 0 ? (days === 1 ? 'day to go' : 'days to go') : days === -1 ? 'day ago' : 'days ago'

  return (
    <div className="flex h-full flex-col justify-center gap-1 px-4">
      <input
        aria-label="Countdown title"
        type="text"
        spellCheck={false}
        maxLength={60}
        value={data.title}
        onChange={(e) => set({ title: e.target.value })}
        className="w-full select-text bg-transparent text-muted outline-none focus:text-fg"
      />
      {variant === 'live' && <Live t={parts(data.date, now)} />}
      {variant === 'ring' && <RingBody days={days} label={label} />}
      {variant !== 'live' && variant !== 'ring' && <div className="flex items-baseline gap-2">
        {days !== null && days !== 0 && <span className="font-display text-[40px] font-light leading-none tabular-nums">{Math.abs(days)}</span>}
        <span className={days === 0 || days === null ? 'font-display text-[24px] font-light' : 'text-muted'}>{label}</span>
      </div>}
      <input
        aria-label="Target date"
        type="date"
        value={data.date}
        onChange={(e) => set({ date: e.target.value })}
        className="w-fit rounded-md bg-fg/[0.06] px-2 py-0.5 text-[12px] text-fg outline-none [color-scheme:dark] focus:ring-1 focus:ring-accent/60 [:root[data-mode='light']_&]:[color-scheme:light]"
      />
    </div>
  )
}

function Live({ t }: { t: ReturnType<typeof parts> }) {
  if (!t) return <span className="font-display text-[24px] font-light">Pick a date</span>
  const cell = (v: number, l: string) => (
    <div className="flex min-w-[40px] flex-col items-center rounded-lg bg-fg/[0.08] px-1.5 py-1">
      <span className="font-display text-[22px] font-light leading-none tabular-nums">{String(v).padStart(2, '0')}</span>
      <span className="mt-0.5 text-[10px] uppercase tracking-wider text-muted">{l}</span>
    </div>
  )
  return (
    <div className="flex items-center gap-1.5">
      {cell(t.d, 'days')}{cell(t.h, 'hrs')}{cell(t.m, 'min')}{cell(t.s, 'sec')}
      {t.past && <span className="ml-1 text-[11px] text-muted">ago</span>}
    </div>
  )
}

/** Ring fills as the date approaches: full at 30 days or more away is empty, today is full. */
function RingBody({ days, label }: { days: number | null; label: string }) {
  const fill = days === null ? 0 : days <= 0 ? 1 : Math.max(0, 1 - days / 30)
  const c = 2 * Math.PI * 30
  return (
    <div className="flex items-center gap-3">
      <div className="relative grid h-[70px] w-[70px] shrink-0 place-items-center">
        <svg viewBox="0 0 70 70" aria-hidden className="absolute inset-0 -rotate-90">
          <circle cx="35" cy="35" r="30" fill="none" strokeWidth="5" className="stroke-fg/[0.12]" />
          <circle cx="35" cy="35" r="30" fill="none" strokeWidth="5" strokeLinecap="round" className="stroke-accent" strokeDasharray={c} strokeDashoffset={c * (1 - fill)} />
        </svg>
        <span className="font-display text-[22px] font-light tabular-nums">{days === null ? '–' : Math.abs(days)}</span>
      </div>
      <span className="text-muted">{label}</span>
    </div>
  )
}
