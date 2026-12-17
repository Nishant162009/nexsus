import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Search, X } from 'lucide-react'
import { CLEAR_RANGES, type ClearRange, type HistoryEntry, type HistoryResult } from '../../shared/library'
import { PageShell } from '@/components/Common/PageShell'
import { dayLabel, hostOf, timeLabel } from '@/lib/format'
import { openUrl } from '@/lib/open'
import { btnDanger, btnGhost, inputCls } from '@/lib/ui'
import { cn } from '@/lib/cn'
import { useSettings } from '@/stores/settingsStore'

const RANGE_LABEL: Record<ClearRange, string> = { hour: 'Last hour', day: 'Last 24 hours', week: 'Last 7 days', all: 'All time' }
const PAGE = 200

export function HistoryPage() {
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [result, setResult] = useState<HistoryResult>({ entries: [], hasMore: false })
  const [range, setRange] = useState<ClearRange>('day')
  const [confirming, setConfirming] = useState(false)
  const saveHistory = useSettings((s) => s.settings.browser.saveHistory)
  const api = window.nexus.history

  const latest = useRef(0)
  const load = useCallback(async (): Promise<void> => {
    // Slow answers to old searches must not overwrite the newest one.
    const ticket = ++latest.current
    const next = await api.query({ search, limit, offset: 0 })
    if (ticket === latest.current) setResult(next)
  }, [api, search, limit])

  useEffect(() => {
    const timer = setTimeout(() => void load(), 150)
    return () => clearTimeout(timer)
  }, [load])

  const groups = useMemo(() => {
    const out: Array<{ label: string; entries: HistoryEntry[] }> = []
    for (const entry of result.entries) {
      const label = dayLabel(entry.visitedAt)
      const last = out[out.length - 1]
      if (last && last.label === label) last.entries.push(entry)
      else out.push({ label, entries: [entry] })
    }
    return out
  }, [result.entries])

  return (
    <PageShell title="History" subtitle="Pages you have visited. Stored only on this computer.">
      {!saveHistory && (
        <p className="mb-4 rounded-lg bg-fg/[0.06] px-3 py-2 text-muted">History is turned off, so new visits are not being saved. You can change this in Settings.</p>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[14rem] flex-1">
          <Search size={14} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            placeholder="Search history"
            aria-label="Search history"
            onChange={(e) => { setSearch(e.target.value); setLimit(PAGE) }}
            className={cn(inputCls, 'pl-9')}
          />
        </div>
        {confirming ? (
          <>
            <span className="text-[12px] text-muted">Delete {RANGE_LABEL[range].toLowerCase()}?</span>
            <button type="button" className={btnDanger} onClick={() => { void api.clear(range).then(load); setConfirming(false) }}>Delete</button>
            <button type="button" className={btnGhost} onClick={() => setConfirming(false)}>Cancel</button>
          </>
        ) : (
          <>
            <select
              aria-label="Time range to clear"
              value={range}
              onChange={(e) => setRange(e.target.value as ClearRange)}
              className="h-9 rounded-md bg-fg/[0.06] px-2 text-muted outline-none focus:ring-1 focus:ring-accent/60"
            >
              {CLEAR_RANGES.map((r) => <option key={r} value={r}>{RANGE_LABEL[r]}</option>)}
            </select>
            <button type="button" className={btnGhost} onClick={() => setConfirming(true)}>Clear history…</button>
          </>
        )}
      </div>

      {groups.length === 0 ? (
        <p className="py-12 text-center text-muted">{search ? 'Nothing matches.' : 'No history yet.'}</p>
      ) : (
        groups.map((g) => (
          <section key={g.label} className="mb-5">
            <h2 className="mb-1 px-2 text-[12px] font-medium text-muted">{g.label}</h2>
            <ul>
              {g.entries.map((e) => (
                <li key={e.id} className="group flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-fg/[0.05]">
                  <span className="w-12 shrink-0 text-[12px] tabular-nums text-muted">{timeLabel(e.visitedAt)}</span>
                  <button type="button" title={e.url} onClick={() => openUrl(e.url)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-fg">{e.title || e.url}</span>
                    <span className="block truncate text-[12px] text-muted">{hostOf(e.url)}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Remove from history"
                    title="Remove from history"
                    onClick={() => void api.remove(e.id).then(load)}
                    className="grid h-7 w-7 place-items-center rounded-md text-muted opacity-0 hover:bg-fg/[0.08] hover:text-fg focus-visible:opacity-100 group-hover:opacity-100"
                  >
                    <X size={14} strokeWidth={1.75} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {result.hasMore && (
        <div className="py-2 text-center">
          <button type="button" className={btnGhost} onClick={() => setLimit((l) => l + PAGE)}>Show more</button>
        </div>
      )}
    </PageShell>
  )
}
