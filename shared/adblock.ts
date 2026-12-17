/**
 * Ad blocking and site redirects: the pure rules (no Electron), so they are unit-tested.
 */
import { normalizeHost } from './privacy.ts'

export interface RedirectRule {
  /** Host to leave, e.g. "reddit.com". Matches that host and its "www." form, not other subdomains. */
  from: string
  /** Host to go to instead, e.g. "old.reddit.com". */
  to: string
}

export const MAX_REDIRECTS = 30
export const MAX_CUSTOM_BLOCKS = 200

export function sanitizeRedirects(raw: unknown): RedirectRule[] {
  if (!Array.isArray(raw)) return []
  const rules: RedirectRule[] = []
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue
    const from = typeof item.from === 'string' ? normalizeHost(item.from) : null
    const to = typeof item.to === 'string' ? normalizeHost(item.to) : null
    if (!from || !to || from === to || rules.some((r) => r.from === from)) continue
    rules.push({ from, to })
  }
  // No chains and no loops: a target that is itself redirected away would bounce forever.
  const froms = new Set(rules.map((r) => r.from))
  return rules.filter((r) => !froms.has(r.to)).slice(0, MAX_REDIRECTS)
}

/** Where should a navigation to `url` go instead? null = nowhere (leave it alone). Path, query and hash are kept. */
export function redirectFor(url: string, rules: readonly RedirectRule[]): string | null {
  if (rules.length === 0) return null
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
  const rule = rules.find((r) => r.from === host)
  if (!rule) return null
  parsed.protocol = 'https:'
  parsed.hostname = rule.to
  parsed.port = ''
  return parsed.toString()
}

/** Host-name list from text: one host per line, "#" comments allowed. */
export function parseHostList(text: string): Set<string> {
  const out = new Set<string>()
  for (const line of text.split('\n')) {
    const host = line.trim().toLowerCase()
    if (host && !host.startsWith('#')) out.add(host)
  }
  return out
}

/** True when the host, or any parent domain of it, is in the set (ads.example.com is blocked by "example.com"). */
export function isBlockedHost(host: string, blocked: ReadonlySet<string>): boolean {
  let h = host.toLowerCase().replace(/\.$/, '')
  while (h.includes('.')) { // a bare TLD is never matched
    if (blocked.has(h)) return true
    h = h.slice(h.indexOf('.') + 1)
  }
  return false
}
