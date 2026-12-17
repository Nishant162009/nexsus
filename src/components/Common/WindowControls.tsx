import { useEffect, useState } from 'react'
import { Copy, Minus, Square, X } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Minimise / maximise / close, drawn by NEXUS so they follow the theme. */
export function WindowControls({ bare = false }: { bare?: boolean }) {
  const [maximized, setMaximized] = useState(false)
  const controls = window.nexus.windowControls

  useEffect(() => {
    let alive = true
    void controls.isMaximized().then((m) => alive && setMaximized(m))
    const off = controls.onMaximizedChanged(setMaximized)
    return () => {
      alive = false
      off()
    }
  }, [controls])

  const base = 'app-no-drag grid h-10 w-[46px] place-items-center text-muted transition-colors'
  return (
    <div className={cn('flex shrink-0', !bare && '-mr-2 ml-1')} role="group" aria-label="Window controls">
      <button type="button" aria-label="Minimise" title="Minimise" onClick={() => void controls.minimize()} className={cn(base, 'hover:bg-fg/[0.09] hover:text-fg')}>
        <Minus size={15} strokeWidth={1.5} />
      </button>
      <button type="button" aria-label={maximized ? 'Restore' : 'Maximise'} title={maximized ? 'Restore' : 'Maximise'} onClick={() => void controls.toggleMaximize()} className={cn(base, 'hover:bg-fg/[0.09] hover:text-fg')}>
        {maximized ? <Copy size={12} strokeWidth={1.5} className="-scale-x-100" /> : <Square size={12} strokeWidth={1.5} />}
      </button>
      <button type="button" aria-label="Close" title="Close" onClick={() => void controls.close()} className={cn(base, 'hover:bg-[#c42b1c] hover:text-white')}>
        <X size={16} strokeWidth={1.5} />
      </button>
    </div>
  )
}
