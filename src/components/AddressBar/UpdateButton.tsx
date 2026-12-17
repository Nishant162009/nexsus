import { Download, Loader2, RefreshCw } from 'lucide-react'
import { useUpdates } from '@/hooks/useUpdates'

/** Appears in the toolbar only when there is something to do about an update. One click = the next step. */
export function UpdateButton() {
  const u = useUpdates()
  const updates = window.nexus.updates
  const base = 'app-no-drag flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition-opacity hover:opacity-90'

  if (u.status === 'available') {
    return (
      <button type="button" onClick={() => void updates.download()} title={`NEXUS ${u.version} is available. Click to download it.`} className={`${base} bg-accent text-accent-fg`}>
        <Download size={13} /> Update {u.version}
      </button>
    )
  }
  if (u.status === 'downloading') {
    return (
      <span className={`${base} cursor-default bg-fg/[0.08] text-fg`} role="status">
        <Loader2 size={13} className="animate-spin" /> Downloading {u.percent}%
      </span>
    )
  }
  if (u.status === 'ready') {
    return (
      <button type="button" onClick={() => void updates.install()} title="Restart NEXUS to finish updating" className={`${base} bg-accent text-accent-fg`}>
        <RefreshCw size={13} /> Restart to update
      </button>
    )
  }
  return null
}
