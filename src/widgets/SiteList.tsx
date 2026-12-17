import { hostOf } from '@/lib/format'

export interface SiteItem { key: string; url: string; title: string }

/** Compact clickable list used by the bookmark / frequent / recent widgets. */
export function SiteList({ items, empty }: { items: SiteItem[]; empty: string }) {
  if (items.length === 0) return <p className="grid h-full place-items-center px-4 text-center text-muted">{empty}</p>
  return (
    <ul className="h-full overflow-y-auto p-2">
      {items.map((item) => (
        <li key={item.key}>
          <button
            type="button"
            title={item.url}
            onClick={() => void window.nexus.browser.navigate(item.url)}
            className="flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors hover:bg-fg/[0.07]"
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-accent/20 font-display text-[12px] font-semibold text-accent">
              {(hostOf(item.url).charAt(0) || '?').toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate">{item.title}</span>
              <span className="block truncate text-[11px] text-muted">{hostOf(item.url)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
