import { useState, type ReactNode } from 'react'
import { File, FolderOpen, Pause, Play, ShieldAlert, Trash2, X } from 'lucide-react'
import type { DownloadItemState } from '../../shared/library'
import { PageShell } from '@/components/Common/PageShell'
import { cn } from '@/lib/cn'
import { formatBytes, hostOf } from '@/lib/format'
import { btnDanger, btnGhost, btnPrimary, card } from '@/lib/ui'
import { useLibrary } from '@/stores/libraryStore'

function statusText(d: DownloadItemState): string {
  switch (d.state) {
    case 'progressing':
      return d.totalBytes > 0 ? `Downloading ${formatBytes(d.receivedBytes)} of ${formatBytes(d.totalBytes)}` : `Downloading ${formatBytes(d.receivedBytes)}`
    case 'paused': return `Paused at ${formatBytes(d.receivedBytes)}${d.totalBytes > 0 ? ` of ${formatBytes(d.totalBytes)}` : ''}`
    case 'completed': return `Completed · ${formatBytes(d.totalBytes || d.receivedBytes)}`
    case 'cancelled': return 'Cancelled'
    case 'interrupted': return 'Interrupted. Download it again from the website.'
  }
}

function IconBtn({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className="grid h-8 w-8 place-items-center rounded-md text-muted transition-colors hover:bg-fg/[0.08] hover:text-fg">
      {children}
    </button>
  )
}

export function DownloadsPage() {
  const downloads = useLibrary((s) => s.downloads)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [message, setMessage] = useState<{ id: string; text: string } | null>(null)
  const api = window.nexus.downloads
  const hasFinished = downloads.some((d) => d.state !== 'progressing' && d.state !== 'paused')

  const open = async (d: DownloadItemState, confirmed: boolean): Promise<void> => {
    try {
      const ok = await api.open(d.id, confirmed)
      setMessage(ok ? null : { id: d.id, text: 'The file was not found. It may have been moved or deleted.' })
    } catch {
      setMessage({ id: d.id, text: 'NEXUS could not open this file.' })
    }
    setConfirmId(null)
  }

  return (
    <PageShell
      title="Downloads"
      subtitle="Files are saved to your chosen folder. NEXUS never opens a download by itself."
      actions={hasFinished ? <button type="button" className={btnGhost} onClick={() => void api.clearFinished()}>Clear finished</button> : undefined}
    >
      {downloads.length === 0 ? (
        <p className="py-16 text-center text-muted">No downloads yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {downloads.map((d) => {
            const running = d.state === 'progressing' || d.state === 'paused'
            const pct = d.totalBytes > 0 ? Math.min(100, (d.receivedBytes / d.totalBytes) * 100) : 0
            return (
              <li key={d.id} className={cn(card, 'p-3')}>
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-fg/[0.07] text-muted">
                    {d.risky ? <ShieldAlert size={16} strokeWidth={1.75} className="text-warn" /> : <File size={16} strokeWidth={1.75} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-fg" title={d.path || d.filename}>{d.filename}</p>
                    <p className="truncate text-[12px] text-muted">{statusText(d)} · {hostOf(d.url) || 'unknown source'}</p>
                  </div>
                  <div className="flex items-center">
                    {d.state === 'progressing' && <IconBtn label="Pause" onClick={() => void api.pause(d.id)}><Pause size={14} strokeWidth={1.75} /></IconBtn>}
                    {d.state === 'paused' && <IconBtn label="Resume" onClick={() => void api.resume(d.id)}><Play size={14} strokeWidth={1.75} /></IconBtn>}
                    {running && <IconBtn label="Cancel download" onClick={() => void api.cancel(d.id)}><X size={15} strokeWidth={1.75} /></IconBtn>}
                    {d.state === 'completed' && (
                      <>
                        <button type="button" className={cn(btnGhost, 'px-2')} onClick={() => (d.risky ? setConfirmId(d.id) : void open(d, false))}>Open</button>
                        <IconBtn label="Show in folder" onClick={() => void api.showInFolder(d.id)}><FolderOpen size={14} strokeWidth={1.75} /></IconBtn>
                      </>
                    )}
                    {!running && <IconBtn label="Remove from list" onClick={() => void api.remove(d.id)}><Trash2 size={14} strokeWidth={1.75} /></IconBtn>}
                  </div>
                </div>

                {running && (
                  <div className="mt-3 h-1 overflow-hidden rounded-full bg-fg/[0.08]" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
                    <div className={cn('h-full rounded-full bg-accent', d.totalBytes === 0 && 'loading-bar w-1/3')} style={d.totalBytes > 0 ? { width: `${pct}%` } : undefined} />
                  </div>
                )}

                {confirmId === d.id && (
                  <div role="alertdialog" className="mt-3 rounded-lg bg-warn/10 p-3">
                    <p className="font-medium text-warn">This type of file can run programs on your computer.</p>
                    <p className="mt-1 text-[12px] text-muted">Only open it if you trust {hostOf(d.url) || 'the source'} and expected this file.</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" className={btnDanger} onClick={() => void open(d, true)}>Open anyway</button>
                      <button type="button" className={btnPrimary} onClick={() => { void api.showInFolder(d.id); setConfirmId(null) }}>Show in folder instead</button>
                      <button type="button" className={btnGhost} onClick={() => setConfirmId(null)}>Cancel</button>
                    </div>
                  </div>
                )}
                {message?.id === d.id && <p className="mt-2 text-[12px] text-danger">{message.text}</p>}
              </li>
            )
          })}
        </ul>
      )}
    </PageShell>
  )
}
