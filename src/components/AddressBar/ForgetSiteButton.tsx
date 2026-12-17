import { useEffect, useState } from 'react'
import { Eraser } from 'lucide-react'
import { cn } from '@/lib/cn'

function hostnameOf(url: string): string | null {
  try {
    return new URL(url).hostname || null
  } catch {
    return null
  }
}

/** Two clicks: the first asks, the second deletes the site's cookies, stored data and history. */
export function ForgetSiteButton({ url }: { url: string }) {
  const [asking, setAsking] = useState(false)
  const [done, setDone] = useState(false)
  const host = hostnameOf(url)
  const enabled = host !== null && /^https?:/.test(url)

  useEffect(() => {
    setAsking(false)
    setDone(false)
  }, [url])
  useEffect(() => {
    if (!asking) return
    const timer = setTimeout(() => setAsking(false), 4000)
    return () => clearTimeout(timer)
  }, [asking])

  const click = (): void => {
    if (!asking) return setAsking(true)
    setAsking(false)
    setDone(true)
    void window.nexus.data.forgetSite()
  }

  return (
    <button
      type="button"
      disabled={!enabled}
      aria-label={asking ? `Confirm: forget ${host}` : 'Forget this site'}
      title={asking ? `Click again to delete cookies, data and history for ${host}` : 'Forget this site: delete its cookies, stored data and history'}
      onClick={click}
      className={cn(
        'flex h-6 shrink-0 items-center gap-1 rounded-md px-1.5 transition-colors hover:bg-fg/[0.08] hover:text-fg disabled:opacity-30',
        asking && 'bg-[#c0392b] text-white hover:bg-[#c0392b] hover:text-white',
        done && !asking && 'text-accent'
      )}
    >
      <Eraser size={14} strokeWidth={1.75} />
      {asking && <span className="text-[12px]">Forget {host}?</span>}
    </button>
  )
}
