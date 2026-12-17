import { cn } from '@/lib/cn'
import { useSettings } from '@/stores/settingsStore'
import type { AppLayout, AppLook } from '../../../shared/settings'

const LAYOUTS: Array<{ id: AppLayout; name: string; hint: string }> = [
  { id: 'classic', name: 'Classic', hint: 'Full-width top bar and a sidebar.' },
  { id: 'floating', name: 'Floating', hint: 'The top bar floats as a rounded pill.' },
  { id: 'zen', name: 'Zen', hint: 'Bars hide. Touch the top or side edge to bring them back.' }
]

/** A tiny wireframe of the window so the choice is visible before it is made. */
function Wire({ id }: { id: AppLayout }) {
  const bar = 'bg-fg/30'
  return (
    <span aria-hidden className="relative block h-[58px] w-full overflow-hidden rounded-md bg-bg0">
      {id === 'classic' && (
        <>
          <span className={cn('absolute inset-x-0 top-0 h-2', bar)} />
          <span className={cn('absolute bottom-1 left-1 top-3 w-3 rounded-[3px]', bar)} />
        </>
      )}
      {id === 'floating' && (
        <>
          <span className={cn('absolute left-4 right-4 top-1 h-2.5 rounded-full', bar)} />
          <span className={cn('absolute bottom-1 left-1 top-5 w-3 rounded-[3px]', bar)} />
        </>
      )}
      {id === 'zen' && (
        <>
          <span className="absolute inset-x-8 top-0 h-[3px] rounded-b-full bg-accent/70" />
          <span className="absolute bottom-6 left-0 top-6 w-[3px] rounded-r-full bg-accent/70" />
        </>
      )}
      <span className="absolute bottom-1 right-1 top-3 rounded-[4px] border border-glass-line bg-fg/[0.06]" style={{ left: id === 'zen' ? 6 : 20, top: id === 'floating' ? 20 : id === 'zen' ? 7 : 12 }} />
    </span>
  )
}

export function LayoutPicker() {
  const layout = useSettings((s) => s.settings.appearance.layout)
  const setLayout = useSettings((s) => s.setLayout)
  return (
    <div role="radiogroup" aria-label="Window layout" className="grid grid-cols-3 gap-2">
      {LAYOUTS.map((l) => (
        <button
          key={l.id}
          type="button"
          role="radio"
          aria-checked={layout === l.id}
          title={l.hint}
          onClick={() => setLayout(l.id)}
          className={cn('flex flex-col gap-1.5 rounded-xl border-2 p-1.5 text-left transition-transform hover:scale-[1.02]', layout === l.id ? 'border-fg' : 'border-glass-line')}
        >
          <Wire id={l.id} />
          <span className="px-0.5 text-[12px]">{l.name}</span>
        </button>
      ))}
    </div>
  )
}

const LOOKS: Array<{ id: AppLook; name: string; radius: string; glow?: boolean }> = [
  { id: 'soft', name: 'Soft', radius: '12px' },
  { id: 'bold', name: 'Bold', radius: '22px' },
  { id: 'sharp', name: 'Sharp', radius: '2px' },
  { id: 'aurora', name: 'Aurora', radius: '12px', glow: true }
]

export function LookPicker() {
  const look = useSettings((s) => s.settings.appearance.look)
  const setLook = useSettings((s) => s.setLook)
  return (
    <div role="radiogroup" aria-label="Look" className="grid grid-cols-4 gap-2">
      {LOOKS.map((l) => (
        <button
          key={l.id}
          type="button"
          role="radio"
          aria-checked={look === l.id}
          onClick={() => setLook(l.id)}
          className={cn('flex flex-col items-center gap-1.5 rounded-xl border-2 p-1.5 transition-transform hover:scale-[1.03]', look === l.id ? 'border-fg' : 'border-glass-line')}
        >
          <span
            aria-hidden
            className="block h-9 w-full border border-glass-line bg-fg/[0.08]"
            style={{ borderRadius: l.radius, ...(l.glow ? { borderColor: 'var(--color-accent)', boxShadow: '0 0 12px var(--color-accent)' } : null) }}
          />
          <span className="text-[12px]">{l.name}</span>
        </button>
      ))}
    </div>
  )
}
