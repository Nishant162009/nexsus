import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { isTimeZone, type WorldClockData } from '../../shared/settings'
import { useSettings } from '@/stores/settingsStore'

const cityOf = (zone: string): string => (zone.split('/').pop() ?? zone).replace(/_/g, ' ')

function Dial({ now, zone, onRemove }: { now: Date; zone: string; onRemove: () => void }) {
  const t = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZone: zone }).formatToParts(now)
  const h = Number(t.find((p) => p.type === 'hour')?.value ?? 0)
  const m = Number(t.find((p) => p.type === 'minute')?.value ?? 0)
  const night = h < 6 || h >= 19
  return (
    <div className="group relative flex w-[68px] flex-col items-center gap-0.5">
      <button type="button" aria-label={`Remove ${cityOf(zone)}`} onClick={onRemove} className="absolute right-0 top-0 text-muted opacity-0 hover:text-fg focus:opacity-100 group-hover:opacity-100"><X size={11} /></button>
      <svg viewBox="0 0 100 100" aria-hidden className="h-12 w-12">
        <circle cx="50" cy="50" r="46" strokeWidth="4" className={night ? 'fill-fg/[0.12] stroke-fg/30' : 'fill-accent/20 stroke-accent'} />
        <line x1="50" y1="50" x2="50" y2="28" strokeWidth="6" strokeLinecap="round" transform={`rotate(${(h % 12) * 30 + m / 2} 50 50)`} className="stroke-fg" />
        <line x1="50" y1="50" x2="50" y2="14" strokeWidth="4" strokeLinecap="round" transform={`rotate(${m * 6} 50 50)`} className="stroke-fg" />
      </svg>
      <span className="w-full truncate text-center text-[11px]">{cityOf(zone)}</span>
      <span className="text-[11px] tabular-nums text-muted">{now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', timeZone: zone })}</span>
    </div>
  )
}

export function WorldClockWidget({ id, data, variant }: { id: string; data: WorldClockData; variant: string }) {
  const [now, setNow] = useState(() => new Date())
  const [text, setText] = useState('')
  const [bad, setBad] = useState(false)
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 10_000)
    return () => clearInterval(timer)
  }, [])
  const save = (zones: string[]): void => useSettings.getState().setWidgetData(id, { zones })

  const add = (): void => {
    const name = text.trim().replace(/\s+/g, '_')
    // accept "tokyo"-style input by matching the city part of a few known zones, otherwise require a full IANA name
    const zone = isTimeZone(name) ? name : (Intl.supportedValuesOf?.('timeZone') ?? []).find((z) => cityOf(z).toLowerCase() === name.replace(/_/g, ' ').toLowerCase())
    if (!zone || data.zones.includes(zone) || data.zones.length >= 8) return setBad(true)
    save([...data.zones, zone])
    setText('')
    setBad(false)
  }

  return (
    <div className="flex h-full flex-col p-3">
      {variant === 'dials' ? (
        <div className="flex flex-1 flex-wrap content-start justify-center gap-x-1 gap-y-2 overflow-y-auto">
          {data.zones.map((zone) => <Dial key={zone} now={now} zone={zone} onRemove={() => save(data.zones.filter((z) => z !== zone))} />)}
        </div>
      ) : (
      <ul className="flex-1 overflow-y-auto">
        {data.zones.map((zone) => (
          <li key={zone} className="group flex items-center gap-2 py-1">
            <span className="min-w-0 flex-1 truncate">{cityOf(zone)}</span>
            <span className="tabular-nums text-muted">{now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', timeZone: zone })}</span>
            <button type="button" aria-label={`Remove ${cityOf(zone)}`} onClick={() => save(data.zones.filter((z) => z !== zone))} className="text-muted opacity-0 transition-opacity hover:text-fg group-hover:opacity-100 focus:opacity-100">
              <X size={12} />
            </button>
          </li>
        ))}
      </ul>
      )}
      <input
        aria-label="Add a city"
        type="text"
        spellCheck={false}
        maxLength={64}
        placeholder="Add a city (e.g. Paris)"
        value={text}
        onChange={(e) => { setText(e.target.value); setBad(false) }}
        onKeyDown={(e) => e.key === 'Enter' && add()}
        className={`mt-1 h-7 shrink-0 select-text rounded-md bg-fg/[0.06] px-2.5 text-[12px] text-fg outline-none placeholder:text-muted focus:ring-1 ${bad ? 'ring-1 ring-danger' : 'focus:ring-accent/60'}`}
      />
    </div>
  )
}
