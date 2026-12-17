import { useEffect, useState } from 'react'
import { Check, ChevronDown, ExternalLink } from 'lucide-react'
import { BrandIcon } from '@/components/Common/BrandIcon'
import { useSearchEngine } from '@/components/Common/SearchEnginePicker'
import { SEARCH_ENGINES } from '../../../shared/search'
import { NexusMark } from '@/components/Common/NexusMark'
import { cn } from '@/lib/cn'
import { useUiStore } from '@/stores/uiStore'
import type { ExternalBrowser } from '../../../shared/externalBrowsers'

/** The NEXUS logo. Click it to see the browsers on this computer and open the current page in one of them. */
export function BrowserMenu() {
  const expanded = useUiStore((s) => s.sidebarExpanded)
  const [open, setOpen] = useState(false)
  const [others, setOthers] = useState(false)
  const { engineId, choose } = useSearchEngine()
  const [browsers, setBrowsers] = useState<ExternalBrowser[] | null>(null)
  const show = open && expanded

  useEffect(() => {
    if (!open || !others) return
    let alive = true
    void window.nexus.externalBrowsers.list().then((list) => alive && setBrowsers(list)).catch(() => alive && setBrowsers([]))
    return () => {
      alive = false
    }
  }, [open, others])

  useEffect(() => {
    if (!expanded) setOpen(false)
  }, [expanded])

  return (
    <div className="mb-2 shrink-0">
      <button
        type="button"
        aria-expanded={show}
        title="Choose your search engine"
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 w-full items-center gap-3 overflow-hidden rounded-lg px-[13px] transition-colors hover:bg-fg/[0.06]"
      >
        <NexusMark />
        <span className={cn('whitespace-nowrap font-display text-[15px] font-semibold tracking-[0.18em]', !expanded && 'sr-only')}>NEXUS</span>
        {expanded && <ChevronDown size={14} className={cn('ml-auto text-muted transition-transform', show && 'rotate-180')} />}
      </button>

      {show && (
        <div className="mt-1 rounded-lg bg-fg/[0.05] p-1.5">
          <p className="px-2.5 pb-1 pt-1 text-[11px] uppercase tracking-wider text-muted">Search with</p>
          {SEARCH_ENGINES.map((e) => (
            <button
              key={e.id}
              type="button"
              aria-pressed={engineId === e.id}
              onClick={() => { choose(e.id); setOpen(false) }}
              className={cn('flex w-full items-center gap-2.5 rounded-md px-2 py-1 text-left transition-colors hover:bg-fg/[0.08]', engineId === e.id ? 'text-fg' : 'text-muted hover:text-fg')}
            >
              <BrandIcon id={e.id} size={14} />
              <span className="flex-1 truncate">{e.name}</span>
              {engineId === e.id && <Check size={13} className="text-accent" />}
            </button>
          ))}
          <button
            type="button"
            aria-expanded={others}
            onClick={() => setOthers((o) => !o)}
            className="mt-1 flex w-full items-center gap-2 rounded-md border-t border-line px-2.5 pb-1 pt-2 text-left text-[11px] uppercase tracking-wider text-muted hover:text-fg"
          >
            <span className="flex-1">Open this page in…</span>
            <ChevronDown size={12} className={cn('transition-transform', others && 'rotate-180')} />
          </button>
          {others && (browsers === null ? (
            <p className="px-2.5 py-1 text-muted">Looking…</p>
          ) : browsers.length === 0 ? (
            <p className="px-2.5 py-1 text-[12px] text-muted">No other browsers found.</p>
          ) : (
            browsers.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => { void window.nexus.externalBrowsers.open(b.id); setOpen(false) }}
                className="flex w-full items-center gap-2.5 rounded-md px-2 py-1 text-left text-muted transition-colors hover:bg-fg/[0.08] hover:text-fg"
              >
                <BrandIcon id={b.id} size={14} />
                <span className="flex-1 truncate">{b.name}</span>
                <ExternalLink size={12} strokeWidth={1.75} />
              </button>
            ))
          ))}
        </div>
      )}
    </div>
  )
}
