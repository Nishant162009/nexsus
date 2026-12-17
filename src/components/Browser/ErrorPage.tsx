import { TriangleAlert } from 'lucide-react'
import { describeLoadError } from '@/lib/errors'
import { useOnline } from '@/hooks/useOnline'
import { useSettings } from '@/stores/settingsStore'
import { isDnsFailureCode, isNetworkErrorCode } from '../../../shared/network'
import { DNS_PROVIDERS } from '../../../shared/privacy'
import type { LoadError } from '../../../shared/tabs'

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}

export function ErrorPage({ error }: { error: LoadError }) {
  const online = useOnline()
  const dns = useSettings((s) => s.settings.browser.privacy.dns)
  const updateBrowser = useSettings((s) => s.updateBrowser)
  const base = describeLoadError(error.description)
  // No internet at all is a clearer explanation than whichever error Chromium happened to report.
  const copy = !online && isNetworkErrorCode(error.code) ? { title: "You're offline", hint: 'Check your Wi-Fi or cable. NEXUS will reload this page by itself when the connection is back.' } : base
  // A fixed secure-DNS provider can be blocked by a network (school, office, some routers).
  const dnsProvider = online && isDnsFailureCode(error.code) && dns !== 'off' && dns !== 'automatic' ? DNS_PROVIDERS[dns].label : null

  return (
    <div className="mx-auto flex h-full max-w-md flex-col justify-center px-6">
      <TriangleAlert size={22} strokeWidth={1.75} className="text-warn" />
      <h2 className="mt-4 font-display text-[22px] font-semibold tracking-tight">{copy.title}</h2>
      <p className="mt-2 leading-relaxed text-muted">{copy.hint}</p>
      <p className="mt-4 truncate select-text text-fg">{hostOf(error.url)}</p>
      {dnsProvider && (
        <div className="mt-4 rounded-lg bg-fg/[0.06] p-3 text-[13px] leading-relaxed text-muted">
          Your secure DNS is set to <span className="text-fg">{dnsProvider}</span>. Some networks block it, which looks just like a missing site.
          <button
            type="button"
            onClick={() => { updateBrowser((b) => ({ ...b, privacy: { ...b.privacy, dns: 'automatic' } })); window.setTimeout(() => void window.nexus.browser.reload(), 600) }}
            className="mt-2 block rounded-md bg-accent px-3 py-1 font-medium text-accent-fg hover:opacity-90"
          >
            Switch to Automatic and retry
          </button>
        </div>
      )}
      <div className="mt-6">
        <button
          type="button"
          onClick={() => void window.nexus.browser.reload()}
          className="rounded-md bg-accent px-4 py-1.5 font-medium text-accent-fg transition-opacity hover:opacity-90"
        >
          Try again
        </button>
      </div>
      <p className="mt-8 select-text text-[12px] text-muted">{error.description}</p>
    </div>
  )
}
