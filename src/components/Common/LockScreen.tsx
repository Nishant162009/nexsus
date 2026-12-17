import { useEffect, useRef, useState } from 'react'
import { Fingerprint } from 'lucide-react'
import { useLock } from '@/hooks/useLock'
import { NexusMark } from './NexusMark'
import { WindowControls } from './WindowControls'

/** Covers the whole window while locked. The pages themselves are hidden by the main process, not just covered. */
export function LockScreen() {
  const lock = useLock()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const asked = useRef(false)

  const unlock = async (): Promise<void> => {
    if (busy) return
    setBusy(true)
    setNote(null)
    const next = await window.nexus.lock.unlock()
    setBusy(false)
    if (next?.locked) setNote('Not unlocked. Try again.')
  }

  // Ask automatically each time the lock appears; the button is there if the prompt is dismissed.
  useEffect(() => {
    if (!lock.locked) {
      asked.current = false
      return
    }
    if (!asked.current) {
      asked.current = true
      void unlock()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lock.locked])

  if (!lock.locked) return null
  return (
    <div role="dialog" aria-modal="true" aria-label="NEXUS is locked" style={{ zIndex: 2147483000 }} className="app-drag fixed inset-0 grid place-items-center bg-bg0">
      <div className="app-no-drag absolute right-0 top-0"><WindowControls bare /></div>
      <div className="app-no-drag flex flex-col items-center gap-4 text-center">
        <NexusMark size={44} />
        <h1 className="font-display text-[24px] font-light">NEXUS is locked</h1>
        <button
          type="button"
          disabled={busy}
          onClick={() => void unlock()}
          className="flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 font-medium text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          <Fingerprint size={18} /> {busy ? 'Waiting for Windows Hello…' : 'Unlock with Windows Hello'}
        </button>
        <p className="min-h-5 text-[12px] text-muted">{note ?? 'Use your fingerprint, face or PIN.'}</p>
      </div>
    </div>
  )
}
