import { useState } from 'react'
import { Search } from 'lucide-react'

export function SearchWidget() {
  const [query, setQuery] = useState('')
  return (
    <div className="flex h-full items-center px-4">
      <div className="flex h-10 w-full items-center gap-2.5 rounded-lg bg-fg/[0.06] px-3 text-muted focus-within:ring-1 focus-within:ring-accent/60">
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
          className="min-w-0 flex-1 select-text bg-transparent text-[14px] text-fg outline-none placeholder:text-muted"
        />
      </div>
    </div>
  )
}
