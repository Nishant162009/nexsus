import { Info } from 'lucide-react'
import type { PermissionKind, PermissionPrompt } from '../../../shared/tabs'

const ACTIONS: Record<PermissionKind, string> = {
  camera: 'use your camera',
  microphone: 'use your microphone',
  location: 'know your location',
  notifications: 'show notifications',
  clipboard: 'read what you copied'
}

function describeOrigin(origin: string): string {
  try {
    const url = new URL(origin)
    return url.protocol === 'http:' ? `http://${url.host}` : url.host
  } catch {
    return origin
  }
}

function joinActions(kinds: PermissionKind[]): string {
  const parts = kinds.map((k) => ACTIONS[k])
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : (parts[0] ?? '')
}

/** Sits in the layout above the page (not over it), so the native page view never covers it. */
export function PermissionBar({ prompt }: { prompt: PermissionPrompt }) {
  const answer = (allow: boolean): void => void window.nexus.browser.resolvePermission(prompt.id, allow)

  return (
    <div role="alertdialog" aria-label="Site permission request" className="flex shrink-0 items-center gap-3 border-b border-line bg-bg2 px-4 py-2.5">
      <Info size={16} strokeWidth={1.75} className="shrink-0 text-accent" />
      <p className="min-w-0 flex-1 truncate">
        <span className="font-medium text-fg">{describeOrigin(prompt.origin)}</span>
        <span className="text-muted"> wants to {joinActions(prompt.kinds)}</span>
      </p>
      <button type="button" onClick={() => answer(false)} className="rounded-md px-3 py-1 text-muted transition-colors hover:bg-fg/[0.06] hover:text-fg">
        Block
      </button>
      <button type="button" onClick={() => answer(true)} className="rounded-md bg-accent px-3 py-1 font-medium text-accent-fg transition-opacity hover:opacity-90">
        Allow
      </button>
    </div>
  )
}
