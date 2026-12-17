import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useNow } from './useNow'

const WEEKDAYS = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'narrow' }))

function WeekStrip() {
  const today = new Date()
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - today.getDay())
  const days = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i))
  return (
    <div className="flex h-full flex-col justify-center gap-2 px-3">
      <div className="text-[12px] uppercase tracking-[0.15em] text-muted">{today.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</div>
      <div className="flex justify-between gap-1">
        {days.map((d) => {
          const now = d.getTime() === new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()
          return (
            <div key={d.getTime()} className={cn('flex flex-1 flex-col items-center gap-1 rounded-xl py-2', now ? 'bg-accent text-accent-fg' : 'bg-fg/[0.06]')}>
              <span className={cn('text-[10px] uppercase', !now && 'text-muted')}>{d.toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 3)}</span>
              <span className="font-display text-[18px] leading-none tabular-nums">{d.getDate()}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function DayCard() {
  const now = useNow(60_000)
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <div className="text-[12px] font-semibold uppercase tracking-[0.2em] text-accent">{now.toLocaleDateString(undefined, { month: 'long' })}</div>
      <div className="font-display text-[clamp(44px,min(30cqw,60cqh),96px)] font-extralight leading-none tabular-nums">{now.getDate()}</div>
      <div className="text-muted">{now.toLocaleDateString(undefined, { weekday: 'long' })} · {now.getFullYear()}</div>
    </div>
  )
}

export function CalendarWidget({ variant }: { variant: string }) {
  if (variant === 'week') return <WeekStrip />
  if (variant === 'day') return <div className="h-full" style={{ containerType: 'size' }}><DayCard /></div>
  return <MonthGrid />
}

function MonthGrid() {
  const today = new Date()
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const year = cursor.getFullYear()
  const month = cursor.getMonth()
  const lead = new Date(year, month, 1).getDay()
  const days = new Date(year, month + 1, 0).getDate()
  const cells: Array<number | null> = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  const isToday = (d: number): boolean => d === today.getDate() && month === today.getMonth() && year === today.getFullYear()
  const step = (by: number): void => setCursor(new Date(year, month + by, 1))

  return (
    <div className="flex h-full flex-col p-3">
      <div className="mb-1.5 flex items-center justify-between">
        <button type="button" aria-label="Previous month" onClick={() => step(-1)} className="grid h-6 w-6 place-items-center rounded-md text-muted hover:bg-fg/[0.08] hover:text-fg">
          <ChevronLeft size={14} />
        </button>
        <button type="button" title="Back to today" onClick={() => setCursor(new Date(today.getFullYear(), today.getMonth(), 1))} className="font-medium hover:text-accent">
          {cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
        </button>
        <button type="button" aria-label="Next month" onClick={() => step(1)} className="grid h-6 w-6 place-items-center rounded-md text-muted hover:bg-fg/[0.08] hover:text-fg">
          <ChevronRight size={14} />
        </button>
      </div>
      <div className="grid flex-1 grid-cols-7 content-between gap-y-0.5 text-center text-[12px]">
        {WEEKDAYS.map((d, i) => <span key={i} className="text-muted">{d}</span>)}
        {cells.map((d, i) => (
          <span
            key={i}
            className={cn('mx-auto grid h-6 w-6 place-items-center rounded-full tabular-nums', d !== null && isToday(d) && 'bg-accent font-medium text-accent-fg')}
          >
            {d ?? ''}
          </span>
        ))}
      </div>
    </div>
  )
}
