import { WifiOff } from 'lucide-react'
import { useOnline } from '@/hooks/useOnline'

/** Shown in the toolbar only while the computer has no internet. */
export function OfflineBadge() {
  const online = useOnline()
  if (online) return null
  return (
    <span role="status" className="app-no-drag flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-warn/15 px-3 text-[12px] font-medium text-warn">
      <WifiOff size={13} /> Offline
    </span>
  )
}
