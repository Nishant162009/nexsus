import { Check, Pencil } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useSettings } from '@/stores/settingsStore'
import { SEARCH_ENGINES } from '../../../shared/search'
import { BrandIcon } from './BrandIcon'

export function useSearchEngine(): { engineId: string; hasCustom: boolean; choose: (id: string) => void } {
  const search = useSettings((s) => s.settings.browser.search)
  const updateBrowser = useSettings((s) => s.updateBrowser)
  return {
    engineId: search.engineId,
    hasCustom: !!search.customTemplate,
    choose: (id) => updateBrowser((b) => ({ ...b, search: { ...b.search, engineId: id } }))
  }
}

/** Search engines as logo cards. Used in Settings. */
export function SearchEngineCards() {
  const { engineId, hasCustom, choose } = useSearchEngine()
  return (
    <div role="radiogroup" aria-label="Search engine" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {SEARCH_ENGINES.map((e) => (
        <button
          key={e.id}
          type="button"
          role="radio"
          aria-checked={engineId === e.id}
          onClick={() => choose(e.id)}
          className={cn('relative flex items-center gap-3 rounded-xl border-2 p-2.5 text-left transition-transform hover:scale-[1.02]', engineId === e.id ? 'border-accent bg-accent/10' : 'border-glass-line bg-fg/[0.03]')}
        >
          <BrandIcon id={e.id} />
          <span className="min-w-0 flex-1 truncate">{e.name}</span>
          {engineId === e.id && <Check size={14} className="shrink-0 text-accent" />}
        </button>
      ))}
      <button
        type="button"
        role="radio"
        aria-checked={engineId === 'custom'}
        disabled={!hasCustom}
        title={hasCustom ? undefined : 'Type a custom address below first'}
        onClick={() => choose('custom')}
        className={cn('flex items-center gap-3 rounded-xl border-2 p-2.5 text-left transition-transform enabled:hover:scale-[1.02] disabled:opacity-50', engineId === 'custom' ? 'border-accent bg-accent/10' : 'border-glass-line bg-fg/[0.03]')}
      >
        <span aria-hidden className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-lg bg-fg/[0.12] text-muted"><Pencil size={15} /></span>
        <span className="flex-1">Custom</span>
        {engineId === 'custom' && <Check size={14} className="shrink-0 text-accent" />}
      </button>
    </div>
  )
}
