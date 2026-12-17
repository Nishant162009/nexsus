import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { resolveInput } from '../../shared/url'
import type { QuickLink, QuickLinksData } from '../../shared/settings'
import { newId } from '@/lib/theme'
import { useSettings } from '@/stores/settingsStore'

export function QuickLinksWidget({ id, data }: { id: string; data: QuickLinksData }) {
  const [adding, setAdding] = useState(false)
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const save = (links: QuickLink[]): void => useSettings.getState().setWidgetData(id, { links })

  const add = (): void => {
    const resolved = resolveInput(value)
    if (!resolved || resolved.kind !== 'url') {
      setError('Enter a web address, like example.com')
      return
    }
    const host = new URL(resolved.url).hostname.replace(/^www\./, '')
    save([...data.links, { id: newId(), title: host, url: resolved.url }])
    setValue('')
    setError('')
    setAdding(false)
  }

  return (
    <div className="flex h-full flex-col p-2.5">
      <div className="grid flex-1 content-start gap-0.5 overflow-y-auto" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))' }}>
        {data.links.map((link) => (
          <div key={link.id} className="group relative">
            <button
              type="button"
              title={link.url}
              onClick={() => void window.nexus.browser.navigate(link.url)}
              className="flex w-full flex-col items-center gap-1.5 rounded-lg px-1 py-2 transition-colors hover:bg-fg/[0.07]"
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent/20 font-display text-[15px] font-semibold text-accent">
                {link.title.charAt(0).toUpperCase()}
              </span>
              <span className="w-full truncate text-center text-[12px]">{link.title}</span>
            </button>
            <button
              type="button"
              aria-label={`Remove ${link.title}`}
              onClick={() => save(data.links.filter((l) => l.id !== link.id))}
              className="absolute right-0.5 top-0.5 grid h-5 w-5 place-items-center rounded-md bg-black/40 text-muted opacity-0 transition-opacity hover:text-fg focus-visible:opacity-100 group-hover:opacity-100"
            >
              <X size={11} strokeWidth={2} />
            </button>
          </div>
        ))}
        <button
          type="button"
          title="Add a link"
          onClick={() => setAdding((a) => !a)}
          className="flex w-full flex-col items-center gap-1.5 rounded-lg px-1 py-2 text-muted transition-colors hover:bg-fg/[0.07] hover:text-fg"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg border border-dashed border-glass-line">
            <Plus size={15} strokeWidth={1.75} />
          </span>
          <span className="text-[12px]">Add</span>
        </button>
      </div>
      {adding && (
        <div className="mt-2">
          <input
            autoFocus
            type="text"
            spellCheck={false}
            placeholder="Address, then press Enter"
            value={value}
            onChange={(e) => { setValue(e.target.value); setError('') }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') add()
              else if (e.key === 'Escape') setAdding(false)
            }}
            className="h-8 w-full select-text rounded-md bg-fg/[0.06] px-2.5 text-fg outline-none placeholder:text-muted focus:ring-1 focus:ring-accent/60"
          />
          {error && <p className="mt-1 text-[12px] text-danger">{error}</p>}
        </div>
      )}
    </div>
  )
}
