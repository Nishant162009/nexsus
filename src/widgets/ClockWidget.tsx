import type { ClockData } from '../../shared/settings'
import { useNow } from './useNow'

const pad = (n: number): string => String(n).padStart(2, '0')

function parts(now: Date, h24: boolean): { hh: string; mm: string; ss: string; suffix: string } {
  const h = now.getHours()
  const shown = h24 ? h : h % 12 || 12
  return { hh: h24 ? pad(shown) : String(shown), mm: pad(now.getMinutes()), ss: pad(now.getSeconds()), suffix: h24 ? '' : h < 12 ? 'AM' : 'PM' }
}

const dateLine = (now: Date): string => now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })

function Digital({ now, d }: { now: Date; d: ClockData }) {
  const t = parts(now, d.h24)
  return (
    <div className="flex h-full flex-col justify-center px-5">
      <div className="font-display text-[40px] font-light leading-none tabular-nums tracking-tight">
        {t.hh}:{t.mm}
        {d.seconds && <span className="ml-1 text-[20px] text-muted">{t.ss}</span>}
        {t.suffix && <span className="ml-1.5 text-[14px] text-muted">{t.suffix}</span>}
      </div>
      <div className="mt-2 text-muted">{dateLine(now)}</div>
    </div>
  )
}

function Big({ now, d }: { now: Date; d: ClockData }) {
  const t = parts(now, d.h24)
  return (
    <div className="flex h-full flex-col items-center justify-center px-3 text-center">
      <div className="font-display text-[clamp(40px,min(26cqw,60cqh),110px)] font-extralight leading-none tabular-nums tracking-tighter">
        {t.hh}:{t.mm}
      </div>
      <div className="mt-1 text-[12px] uppercase tracking-[0.2em] text-muted">
        {d.seconds ? `${t.ss} · ` : ''}{t.suffix ? `${t.suffix} · ` : ''}{now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
      </div>
    </div>
  )
}

function Minimal({ now, d }: { now: Date; d: ClockData }) {
  const t = parts(now, d.h24)
  return (
    <div className="flex h-full items-center justify-center px-4">
      <span className="font-display text-[34px] font-light tabular-nums tracking-wide">
        {t.hh}<span className="mx-0.5 text-accent">:</span>{t.mm}
        {d.seconds && <><span className="mx-0.5 text-accent">:</span><span className="text-muted">{t.ss}</span></>}
      </span>
    </div>
  )
}

function Face({ now, d, ticks }: { now: Date; d: ClockData; ticks: boolean }) {
  const s = now.getSeconds() + now.getMilliseconds() / 1000
  const m = now.getMinutes() + s / 60
  const h = (now.getHours() % 12) + m / 60
  const hand = (deg: number, len: number, width: number, cls: string) => (
    <line x1="50" y1="50" x2="50" y2={50 - len} strokeWidth={width} strokeLinecap="round" transform={`rotate(${deg} 50 50)`} className={cls} />
  )
  return (
    <div className="flex h-full items-center justify-center gap-4 p-2">
      <svg viewBox="0 0 100 100" role="img" aria-label={now.toLocaleTimeString()} className="h-full max-h-full min-h-0 w-auto max-w-[70%] shrink">
        {!ticks && <circle cx="50" cy="50" r="46" fill="none" strokeWidth="1.5" className="stroke-fg/40" />}
        {Array.from({ length: 12 }, (_, i) => (
          ticks
            ? <line key={i} x1="50" y1="6" x2="50" y2={i % 3 === 0 ? 14 : 10} strokeWidth={i % 3 === 0 ? 2.5 : 1.2} transform={`rotate(${i * 30} 50 50)`} className={i % 3 === 0 ? 'stroke-accent' : 'stroke-fg/50'} />
            : <circle key={i} cx={50 + 39 * Math.sin((i * Math.PI) / 6)} cy={50 - 39 * Math.cos((i * Math.PI) / 6)} r={i % 3 === 0 ? 2.2 : 1.2} className="fill-fg/70" />
        ))}
        {hand(h * 30, 24, ticks ? 3 : 3.5, 'stroke-fg')}
        {hand(m * 6, 36, ticks ? 2 : 2.5, 'stroke-fg')}
        {d.seconds && hand(s * 6, 40, 1, 'stroke-accent')}
        <circle cx="50" cy="50" r="2.6" className="fill-accent" />
      </svg>
      <div className="hidden min-w-0 flex-col @min-[300px]:flex">
        <span className="font-display text-[22px] font-light tabular-nums">{parts(now, d.h24).hh}:{parts(now, d.h24).mm}</span>
        <span className="text-[12px] text-muted">{now.toLocaleDateString(undefined, { weekday: 'long' })}</span>
        <span className="text-[12px] text-muted">{now.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</span>
      </div>
    </div>
  )
}

const HOUR_WORDS = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven']

export function timeInWords(h: number, m: number): string {
  const hour = (n: number): string => HOUR_WORDS[((n % 12) + 12) % 12] as string
  const rounded = Math.round(m / 5) * 5
  const nextH = rounded > 30 ? h + 1 : h
  switch (rounded) {
    case 0:
    case 60: return `${hour(rounded === 60 ? h + 1 : h)} o’clock`
    case 5: return `five past ${hour(h)}`
    case 10: return `ten past ${hour(h)}`
    case 15: return `quarter past ${hour(h)}`
    case 20: return `twenty past ${hour(h)}`
    case 25: return `twenty-five past ${hour(h)}`
    case 30: return `half past ${hour(h)}`
    case 35: return `twenty-five to ${hour(nextH)}`
    case 40: return `twenty to ${hour(nextH)}`
    case 45: return `quarter to ${hour(nextH)}`
    case 50: return `ten to ${hour(nextH)}`
    default: return `five to ${hour(nextH)}`
  }
}

function Words({ now }: { now: Date }) {
  return (
    <div className="flex h-full flex-col justify-center px-5">
      <div className="text-[12px] uppercase tracking-[0.18em] text-muted">It’s</div>
      <div className="font-display text-[26px] font-light capitalize leading-tight">{timeInWords(now.getHours(), now.getMinutes())}</div>
      <div className="mt-1.5 text-muted">{dateLine(now)}</div>
    </div>
  )
}

function FlipCard({ value, small }: { value: string; small: boolean }) {
  return (
    <span className={`relative grid place-items-center rounded-lg bg-fg/[0.10] font-display font-medium tabular-nums shadow-inner ${small ? 'h-[44px] w-[28px] text-[26px]' : 'h-[58px] w-[42px] text-[36px]'}`}>
      {value}
      <span aria-hidden className="absolute inset-x-0 top-1/2 h-px bg-bg0/60" />
    </span>
  )
}

function Flip({ now, d }: { now: Date; d: ClockData }) {
  const t = parts(now, d.h24)
  const hh = pad(Number(t.hh))
  const groups = [hh, t.mm, ...(d.seconds ? [t.ss] : [])]
  return (
    <div className="flex h-full flex-col items-center justify-center gap-1.5">
      <div className="flex items-center gap-2">
        {groups.map((g, gi) => (
          <div key={gi} className="flex gap-1">{g.split('').map((c, i) => <FlipCard key={i} value={c} small={d.seconds} />)}</div>
        ))}
      </div>
      {t.suffix && <span className="text-[11px] tracking-widest text-muted">{t.suffix}</span>}
    </div>
  )
}

function Binary({ now, d }: { now: Date; d: ClockData }) {
  const h = d.h24 ? now.getHours() : now.getHours() % 12 || 12
  const digits = [...pad(h), ...pad(now.getMinutes()), ...(d.seconds ? pad(now.getSeconds()) : '')].map(Number)
  return (
    <div className="flex h-full items-center justify-center gap-1.5 px-3">
      {digits.map((n, col) => (
        <div key={col} className={`flex flex-col gap-1.5 ${col % 2 === 0 && col > 0 ? 'ml-2' : ''}`} aria-hidden>
          {[8, 4, 2, 1].map((bit) => (
            <span key={bit} className={`h-3.5 w-3.5 rounded-full ${n & bit ? 'bg-accent shadow-[0_0_8px_var(--color-accent)]' : 'bg-fg/15'}`} />
          ))}
        </div>
      ))}
      <span className="sr-only">{now.toLocaleTimeString()}</span>
    </div>
  )
}

export function ClockWidget({ variant, data }: { variant: string; data: ClockData }) {
  const smooth = (variant === 'analog' || variant === 'ticks') && data.seconds
  const now = useNow(smooth ? 100 : 1000)
  return (
    <div className="h-full @container" style={{ containerType: 'size' }}>
      {variant === 'big' ? <Big now={now} d={data} />
        : variant === 'minimal' ? <Minimal now={now} d={data} />
        : variant === 'analog' ? <Face now={now} d={data} ticks={false} />
        : variant === 'ticks' ? <Face now={now} d={data} ticks />
        : variant === 'words' ? <Words now={now} />
        : variant === 'flip' ? <Flip now={now} d={data} />
        : variant === 'binary' ? <Binary now={now} d={data} />
        : <Digital now={now} d={data} />}
    </div>
  )
}
