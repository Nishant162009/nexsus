import { useState } from 'react'
import { Search } from 'lucide-react'
import { useAppInfo } from '@/hooks/useAppInfo'

/** Temporary start page. The full NEXUS homepage (shortcuts, bookmarks, wallpaper) is built in Phase 3. */
export function NewTabPage() {
  const { info, latencyMs } = useAppInfo()
  const [query, setQuery] = useState('')

  return (
    <div className="mx-auto flex h-full max-w-xl flex-col justify-center px-6">
      <h1 className="font-display text-[34px] font-semibold tracking-tight">NEXUS</h1>

      <div className="mt-6 flex h-10 items-center gap-2 rounded-lg bg-bg2 px-3 text-muted focus-within:ring-1 focus-within:ring-accent/60">
        <Search size={15} strokeWidth={1.75} className="shrink-0" />
        <input
          type="text"
          spellCheck={false}
          aria-label="Search or enter address"
          placeholder="Search or enter address"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && query.trim()) void window.nexus.browser.navigate(query)
          }}
          className="min-w-0 flex-1 select-text bg-transparent text-fg outline-none placeholder:text-muted"
        />
      </div>

      {info && (
        <p className="mt-8 text-muted">
          Chromium {info.chromium} · Electron {info.electron} · Node {info.node} · IPC {latencyMs?.toFixed(1)} ms
        </p>
      )}
    </div>
  )
}
