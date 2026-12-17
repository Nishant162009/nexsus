import { useEffect, useState } from 'react'
import { TriangleAlert, Puzzle, Trash2 } from 'lucide-react'
import { PageShell } from '@/components/Common/PageShell'
import { cn } from '@/lib/cn'
import { btnDanger, btnGhost, btnPrimary, card } from '@/lib/ui'
import { describePermission, type ExtensionInfo, type ExtensionPickResult } from '../../shared/extensions'

type Candidate = Extract<ExtensionPickResult, { kind: 'preview' }>

const STATUS_LABEL: Record<ExtensionInfo['status'], string> = {
  loaded: 'Running',
  pending: 'Loads when a page opens',
  failed: 'Could not load'
}

export function ExtensionsPage() {
  const [list, setList] = useState<ExtensionInfo[]>([])
  const [candidate, setCandidate] = useState<Candidate | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const api = window.nexus.extensions

  useEffect(() => {
    void api.list().then(setList)
  }, [api])

  // Extensions load the first time a page opens; keep the status fresh until they have.
  const hasPending = list.some((e) => e.status === 'pending')
  useEffect(() => {
    if (!hasPending) return
    const timer = setInterval(() => void api.list().then(setList), 1500)
    return () => clearInterval(timer)
  }, [api, hasPending])

  const pick = async (): Promise<void> => {
    setMessage('')
    const result = await api.pick()
    if (result.kind === 'error') setMessage(result.message)
    else if (result.kind === 'preview') setCandidate(result)
  }

  const install = async (): Promise<void> => {
    if (!candidate) return
    setBusy(true)
    try {
      setList(await api.add(candidate.token))
      setCandidate(null)
    } catch {
      setMessage('That request expired. Choose the folder again.')
      setCandidate(null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageShell
      title="Extensions"
      subtitle="Experimental. Load unpacked Chrome extensions from a folder on your computer."
      actions={<button type="button" className={btnPrimary} onClick={() => void pick()}>Add extension…</button>}
    >
      <section className={cn(card, 'mb-4 p-4')}>
        <h2 className="font-medium">What works</h2>
        <p className="mt-1 text-muted">
          NEXUS runs on Electron, which implements only part of Chrome&apos;s extension system. Extensions that change web pages
          (content scripts) or work in the background often run. Toolbar buttons and popups, options pages and the Chrome Web Store are
          not available. An extension can see the pages it is allowed to access, so only add ones you trust.
        </p>
      </section>

      {message && <p role="alert" className="mb-4 rounded-lg bg-warn/10 px-3 py-2 text-warn">{message}</p>}

      {candidate && (
        <section role="alertdialog" aria-label="Review extension permissions" className={cn(card, 'mb-4 border-accent/40 p-4')}>
          <h2 className="font-medium">
            Add {candidate.preview.name} <span className="text-muted">v{candidate.preview.version}</span>?
          </h2>
          {candidate.preview.description && <p className="mt-1 text-muted">{candidate.preview.description}</p>}
          <p className="mt-1 truncate text-[12px] text-muted" title={candidate.folder}>{candidate.folder}</p>

          {candidate.preview.broadAccess && (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-warn/10 px-3 py-2 text-warn">
              <TriangleAlert size={15} strokeWidth={1.75} className="mt-0.5 shrink-0" />
              <span>It can read and change what you see on every website, including pages where you are signed in.</span>
            </p>
          )}

          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="mb-1 text-[12px] font-medium text-muted">It asks to</h3>
              {candidate.preview.apis.length === 0 ? (
                <p className="text-muted">Nothing beyond the websites listed.</p>
              ) : (
                <ul className="list-disc pl-4">
                  {candidate.preview.apis.map((p) => <li key={p}>{describePermission(p)}</li>)}
                </ul>
              )}
            </div>
            <div>
              <h3 className="mb-1 text-[12px] font-medium text-muted">Websites</h3>
              {candidate.preview.hosts.length === 0 ? (
                <p className="text-muted">None listed.</p>
              ) : (
                <ul className="max-h-32 list-disc overflow-y-auto pl-4">
                  {candidate.preview.hosts.map((h) => <li key={h} className="break-all">{h === '<all_urls>' ? 'All websites' : h}</li>)}
                </ul>
              )}
            </div>
          </div>

          <div className="mt-4 flex gap-2">
            <button type="button" disabled={busy} className={btnPrimary} onClick={() => void install()}>{busy ? 'Adding…' : 'Add extension'}</button>
            <button type="button" className={btnGhost} onClick={() => setCandidate(null)}>Cancel</button>
          </div>
        </section>
      )}

      {list.length === 0 ? (
        <p className="py-14 text-center text-muted">No extensions added yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((e) => (
            <li key={e.id} className={cn(card, 'flex items-center gap-3 p-3')}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-fg/[0.08] text-muted">
                <Puzzle size={16} strokeWidth={1.75} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{e.name} <span className="font-normal text-muted">v{e.version}</span></p>
                <p className={cn('truncate text-[12px]', e.status === 'failed' ? 'text-danger' : 'text-muted')} title={e.error ?? e.path}>
                  {e.status === 'failed' ? `${STATUS_LABEL.failed}: ${e.error ?? 'unknown error'}` : STATUS_LABEL[e.status]}
                </p>
              </div>
              {confirmId === e.id ? (
                <div className="flex items-center gap-1">
                  <button type="button" className={btnDanger} onClick={() => { void api.remove(e.id).then(setList); setConfirmId(null) }}>Remove</button>
                  <button type="button" className={btnGhost} onClick={() => setConfirmId(null)}>Cancel</button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={`Remove ${e.name}`}
                  title="Remove extension (the folder is not deleted)"
                  onClick={() => setConfirmId(e.id)}
                  className="grid h-8 w-8 place-items-center rounded-md text-muted transition-colors hover:bg-fg/[0.08] hover:text-fg"
                >
                  <Trash2 size={14} strokeWidth={1.75} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </PageShell>
  )
}
