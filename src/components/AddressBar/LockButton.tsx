import { Lock } from 'lucide-react'
import { IconButton } from '@/components/Common/IconButton'
import { useLock } from '@/hooks/useLock'

/** Lock NEXUS now. Only shown when the app lock is switched on. */
export function LockButton() {
  const lock = useLock()
  if (!lock.enabled || lock.available === false) return null
  return <IconButton icon={Lock} label="Lock NEXUS" onClick={() => void window.nexus.lock.lockNow()} />
}
