import { MAX_CUSTOM_BLOCKS, sanitizeRedirects, type RedirectRule } from './adblock.ts'

/**
 * Privacy settings and the small pure helpers behind them (no Electron imports, so they are unit-tested).
 */

export const COOKIE_MODES = ['allow', 'block-third-party', 'block-all'] as const
export type CookieMode = (typeof COOKIE_MODES)[number]

export const DNS_MODES = ['off', 'automatic', 'google', 'cloudflare', 'quad9', 'adguard'] as const
export type DnsMode = (typeof DNS_MODES)[number]

/** Fixed list: a DNS server is never taken from user text, so it cannot be redirected somewhere unexpected. */
export const DNS_PROVIDERS: Record<Exclude<DnsMode, 'off' | 'automatic'>, { label: string; template: string; note: string }> = {
  google: { label: 'Google', template: 'https://dns.google/dns-query', note: 'Fast. Google sees your lookups.' },
  cloudflare: { label: 'Cloudflare', template: 'https://cloudflare-dns.com/dns-query', note: 'Fast. States that it logs little.' },
  quad9: { label: 'Quad9', template: 'https://dns.quad9.net/dns-query', note: 'Blocks known malicious domains.' },
  adguard: { label: 'AdGuard', template: 'https://dns.adguard-dns.com/dns-query', note: 'Also blocks many ad and tracker domains.' }
}

export interface PrivacySettings {
  /** Delete cookies, site data, cache and history when NEXUS closes. */
  clearOnExit: boolean
  /** Sites (host names) whose cookies and data survive "clear on exit". */
  keepSites: string[]
  cookies: CookieMode
  dns: DnsMode
  /** Block requests to known ad and tracker domains. */
  adBlock: boolean
  /** Sites where the ad blocker is paused. */
  adAllow: string[]
  /** Extra domains the user wants blocked. */
  customBlock: string[]
  /** "Open this site at that site instead" rules. */
  redirects: RedirectRule[]
}

export const MAX_KEEP_SITES = 50

export function defaultPrivacy(): PrivacySettings {
  return { clearOnExit: false, keepSites: [], cookies: 'allow', dns: 'off', adBlock: true, adAllow: [], customBlock: [], redirects: [] }
}

/** "https://www.Example.com/path" or "example.com" -> "example.com" (a leading "www." is dropped). Null if unusable. */
export function normalizeHost(input: string): string | null {
  let text = input.trim().toLowerCase()
  if (!text || text.length > 253) return null
  if (!text.includes('://')) text = `https://${text}`
  try {
    const host = new URL(text).hostname.replace(/^www\./, '').replace(/\.$/, '')
    return /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(host) && host.includes('.') || host === 'localhost' ? host : null
  } catch {
    return null
  }
}

const cleanHosts = (raw: unknown, max: number): string[] => {
  const hosts = Array.isArray(raw) ? raw.flatMap((s) => (typeof s === 'string' ? [normalizeHost(s)] : [])).filter((s): s is string => s !== null) : []
  return [...new Set(hosts)].slice(0, max)
}

export function sanitizePrivacy(raw: unknown): PrivacySettings {
  const d = defaultPrivacy()
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return d
  const r = raw as Record<string, unknown>
  return {
    clearOnExit: r.clearOnExit === true,
    keepSites: cleanHosts(r.keepSites, MAX_KEEP_SITES),
    adBlock: r.adBlock !== false,
    adAllow: cleanHosts(r.adAllow, MAX_KEEP_SITES),
    customBlock: cleanHosts(r.customBlock, MAX_CUSTOM_BLOCKS),
    redirects: sanitizeRedirects(r.redirects),
    cookies: typeof r.cookies === 'string' && (COOKIE_MODES as readonly string[]).includes(r.cookies) ? (r.cookies as CookieMode) : d.cookies,
    dns: typeof r.dns === 'string' && (DNS_MODES as readonly string[]).includes(r.dns) ? (r.dns as DnsMode) : d.dns
  }
}

/** True when `host` is `pattern` or one of its subdomains. A cookie domain may start with a dot. */
export function hostMatches(host: string, pattern: string): boolean {
  const h = host.replace(/^\./, '').toLowerCase()
  const p = pattern.replace(/^\./, '').toLowerCase()
  return h === p || h.endsWith(`.${p}`)
}

export const matchesAny = (host: string, patterns: readonly string[]): boolean => patterns.some((p) => hostMatches(host, p))

// Second-level suffixes where the "site" is three labels long (example.co.uk). Not the full public-suffix list,
// so third-party detection is approximate, as promised in the interface.
const TWO_PART_SUFFIXES = new Set([
  'co.uk', 'org.uk', 'ac.uk', 'gov.uk', 'com.au', 'net.au', 'org.au', 'co.nz', 'co.jp', 'ne.jp', 'or.jp', 'co.in', 'net.in',
  'org.in', 'ac.in', 'gov.in', 'com.br', 'com.cn', 'com.hk', 'com.sg', 'com.mx', 'com.tr', 'com.tw', 'co.kr', 'co.za', 'co.id', 'com.ar'
])

/** The "site" of a host: example.com for a.b.example.com, example.co.uk for www.example.co.uk. IPs stay whole. */
export function siteOf(host: string): string {
  const h = host.replace(/\.$/, '').toLowerCase()
  if (/^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':')) return h
  const labels = h.split('.')
  if (labels.length <= 2) return h
  const last2 = labels.slice(-2).join('.')
  return labels.slice(TWO_PART_SUFFIXES.has(last2) ? -3 : -2).join('.')
}

/** Is a request to `requestUrl` third-party when the page shown is `topUrl`? Unknown pages count as first-party. */
export function isThirdParty(requestUrl: string, topUrl: string): boolean {
  try {
    const req = new URL(requestUrl)
    const top = new URL(topUrl)
    if (!/^https?:$/.test(req.protocol) || !/^https?:$/.test(top.protocol)) return false
    return siteOf(req.hostname) !== siteOf(top.hostname)
  } catch {
    return false
  }
}

/** Settings for Electron's app.configureHostResolver(). */
export function dnsConfig(mode: DnsMode): { secureDnsMode: 'off' | 'automatic' | 'secure'; secureDnsServers: string[] } {
  if (mode === 'off') return { secureDnsMode: 'off', secureDnsServers: [] }
  if (mode === 'automatic') return { secureDnsMode: 'automatic', secureDnsServers: [] }
  return { secureDnsMode: 'secure', secureDnsServers: [DNS_PROVIDERS[mode].template] }
}
