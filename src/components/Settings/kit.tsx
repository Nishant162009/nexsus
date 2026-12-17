import { createContext, useContext, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Each settings category has its own colour and icon, so the page reads at a glance. */
export interface Tone { color: string; icon: LucideIcon }
const ToneContext = createContext<Tone | null>(null)
export const ToneProvider = ToneContext.Provider

export function IconChip({ icon: Icon, color, size = 34 }: { icon: LucideIcon; color: string; size?: number }) {
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-xl text-white shadow-[0_6px_18px_-6px_var(--chip)]"
      style={{ width: size, height: size, background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 55%, #000))`, ['--chip' as string]: color }}
    >
      <Icon size={Math.round(size * 0.5)} strokeWidth={1.9} />
    </span>
  )
}

/** The banner at the top of a category. */
export function Hero({ title, text }: { title: string; text: string }) {
  const tone = useContext(ToneContext)
  const color = tone?.color ?? 'var(--color-accent)'
  const Icon = tone?.icon
  return (
    <div
      className="relative mb-5 overflow-hidden rounded-3xl border border-glass-line p-6"
      style={{ background: `radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, ${color} 34%, transparent), transparent 62%), var(--glass-fill, color-mix(in srgb, var(--color-bg1) 55%, transparent))` }}
    >
      {Icon && <Icon aria-hidden size={120} strokeWidth={1} className="pointer-events-none absolute -right-4 -top-3 rotate-12 opacity-[0.12]" style={{ color }} />}
      <div className="relative flex items-center gap-4">
        {Icon && <IconChip icon={Icon} color={color} size={52} />}
        <div className="min-w-0">
          <h1 className="font-display text-[26px] font-semibold leading-tight tracking-tight">{title}</h1>
          <p className="mt-0.5 text-muted">{text}</p>
        </div>
      </div>
    </div>
  )
}

export function Section({ title, description, icon, children }: { title: string; description?: string; icon?: LucideIcon; children: ReactNode }) {
  const tone = useContext(ToneContext)
  const Icon = icon ?? tone?.icon
  return (
    <section className="glass-soft mb-4 rounded-2xl p-5">
      <header className="mb-3 flex items-start gap-3">
        {Icon && <IconChip icon={Icon} color={tone?.color ?? 'var(--color-accent)'} size={30} />}
        <div className="min-w-0 pt-px">
          <h2 className="text-[14px] font-semibold text-fg">{title}</h2>
          {description && <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{description}</p>}
        </div>
      </header>
      <div className="divide-y divide-fg/[0.07]">{children}</div>
    </section>
  )
}

export function Row({ label, hint, children }: { label: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p>{label}</p>
        {hint && <p className="mt-0.5 text-[12px] leading-relaxed text-muted">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

/** A block inside a section (a picker, a list) that is not a label-and-control row. */
export function Block({ label, children, className }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('py-3 first:pt-0 last:pb-0', className)}>
      {label && <p className="mb-2">{label}</p>}
      {children}
    </div>
  )
}
