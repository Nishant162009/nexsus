import { useState } from 'react'
import { Globe } from 'lucide-react'

/** Site icon with a safe fallback. Re-mount with `key={url}` when the URL changes. */
export function Favicon({ url }: { url: string | null }) {
  const [failed, setFailed] = useState(false)
  if (!url || failed) return <Globe size={15} strokeWidth={1.75} />
  return (
    <img
      src={url}
      alt=""
      width={16}
      height={16}
      referrerPolicy="no-referrer"
      draggable={false}
      onError={() => setFailed(true)}
      className="h-4 w-4 rounded-[3px] object-contain"
    />
  )
}
