/**
 * Address-bar input resolution. Pure functions (no Electron/Node imports) so they can be unit-tested.
 * Rules: anything that is not clearly an http(s) address becomes a search. Dangerous schemes
 * (javascript:, file:, data:, ...) are never navigated to - they are searched as plain text.
 */

export const DEFAULT_SEARCH_TEMPLATE = 'https://duckduckgo.com/?q=%s'

export interface ResolvedInput {
  kind: 'url' | 'search'
  url: string
}

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/
const IPV6_BRACKETED = /^\[[0-9a-f:.]+\]$/i
const DOMAIN = /^(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,}$/u

function tryParse(raw: string): URL | null {
  try {
    return new URL(raw)
  } catch {
    return null
  }
}

export function isWebUrl(raw: string): boolean {
  const url = tryParse(raw)
  return url !== null && (url.protocol === 'http:' || url.protocol === 'https:')
}

function hostnameOfInput(input: string): string {
  const host = input.split(/[/?#]/, 1)[0] ?? ''
  if (host.startsWith('[')) return host.slice(0, host.indexOf(']') + 1)
  return host.replace(/:\d{1,5}$/, '')
}

function isHostLike(hostname: string): boolean {
  return hostname.toLowerCase() === 'localhost' || IPV4.test(hostname) || IPV6_BRACKETED.test(hostname) || DOMAIN.test(hostname)
}

function isLocalHost(hostname: string): boolean {
  const h = hostname.toLowerCase()
  return h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || IPV4.test(h) || IPV6_BRACKETED.test(h)
}

export function resolveInput(raw: string, searchTemplate: string = DEFAULT_SEARCH_TEMPLATE): ResolvedInput | null {
  const input = raw.trim()
  if (!input || input.length > 4096) return null

  if (!/\s/.test(input)) {
    const hostname = hostnameOfInput(input)
    if (isHostLike(hostname)) {
      const scheme = isLocalHost(hostname) ? 'http' : 'https'
      const url = tryParse(`${scheme}://${input}`)
      if (url) return { kind: 'url', url: url.href }
    } else if (HAS_SCHEME.test(input)) {
      const url = tryParse(input)
      if (url && (url.protocol === 'http:' || url.protocol === 'https:')) return { kind: 'url', url: url.href }
    }
  }

  return { kind: 'search', url: searchTemplate.replace('%s', encodeURIComponent(input)) }
}
