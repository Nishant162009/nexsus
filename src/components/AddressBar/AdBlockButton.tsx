import { Shield, ShieldOff } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useSettings } from '@/stores/settingsStore'
import { matchesAny } from '../../../shared/privacy'

function hostOf(url: string): string | null {
  try {
    const u = new URL(url)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.hostname : null
  } catch {
    return null
  }
}

/** Shield with the number of blocked ads and trackers. One click pauses or resumes blocking for this site. */
export function AdBlockButton({ url, blocked }: { url: string; blocked: number }) {
  const enabled = useSettings((s) => s.settings.browser.privacy.adBlock)
  const allow = useSettings((s) => s.settings.browser.privacy.adAllow)
  const updateBrowser = useSettings((s) => s.updateBrowser)
  const host = hostOf(url)
  if (host === null) return null

  const paused = matchesAny(host, allow)
  const active = enabled && !paused
  const bare = host.replace(/^www\./, '')

  const toggle = (): void => {
    updateBrowser((b) => ({
      ...b,
      privacy: { ...b.privacy, adAllow: paused ? b.privacy.adAllow.filter((h) => !matchesAny(host, [h])) : [...b.privacy.adAllow, bare] }
    }))
    // Reload so the page loads again with the new rule (the settings are saved about 0.3 s after a change).
    setTimeout(() => void window.nexus.browser.reload(), 500)
  }

  const label = !enabled
    ? 'Ad blocker is off (turn it on in Settings)'
    : paused
      ? `Ad blocker paused on ${bare}. Click to turn it back on`
      : `${blocked} ad${blocked === 1 ? '' : 's'} and trackers blocked here. Click to pause on ${bare}`

  return (
    <button
      type="button"
      disabled={!enabled}
      aria-label={label}
      title={label}
      onClick={toggle}
      className={cn(
        'relative grid h-6 w-6 shrink-0 place-items-center rounded-md transition-colors hover:bg-fg/[0.08] hover:text-fg disabled:opacity-30',
        active && 'text-accent'
      )}
    >
      {active ? <Shield size={14} strokeWidth={1.75} /> : <ShieldOff size={14} strokeWidth={1.75} />}
      {active && blocked > 0 && (
        <span className="absolute -right-1 -top-1 min-w-[14px] rounded-full bg-accent px-1 text-center text-[9px] font-semibold leading-[14px] text-accent-fg">
          {blocked > 99 ? '99+' : blocked}
        </span>
      )}
    </button>
  )
}
