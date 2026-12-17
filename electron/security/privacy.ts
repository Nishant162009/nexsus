import { app, session, type Session } from 'electron'
import type { Repos } from '../../database'
import { isBlockedHost, parseHostList, redirectFor } from '../../shared/adblock'
import { AD_HOSTS } from './adHosts'
import { dnsConfig, hostMatches, isThirdParty, matchesAny, type PrivacySettings } from '../../shared/privacy'
import type { SettingsStore } from '../services/settingsStore'

const cookieUrl = (c: Electron.Cookie): string => `${c.secure ? 'https' : 'http'}://${c.domain?.replace(/^\./, '') ?? ''}${c.path ?? '/'}`

const stripHeader = (headers: Record<string, string | string[]>, name: string): void => {
  for (const key of Object.keys(headers)) if (key.toLowerCase() === name) delete headers[key]
}

/**
 * Everything about what NEXUS keeps on disk and what it lets sites store: cookie rules, "forget this site",
 * "clear everything on exit", and secure DNS. Only website sessions are touched, never the NEXUS interface.
 */
export class PrivacyManager {
  private readonly sessions = new Set<Session>()
  private readonly listening = new WeakSet<Session>()
  private readonly builtinAds = parseHostList(AD_HOSTS)
  private customAds = new Set<string>()
  /** webContents id -> requests blocked on the page it shows now. */
  private readonly blocked = new Map<number, number>()
  /** Called (often) while ads are being blocked; the owner should throttle. */
  onBlocked: (() => void) | null = null

  constructor(
    private readonly settings: SettingsStore,
    private readonly repos: Repos,
    private readonly clearDownloadList: () => void
  ) {}

  private get cfg(): PrivacySettings {
    return this.settings.get().browser.privacy
  }

  /** Called for every website session when it is created. */
  attach(ses: Session): void {
    this.sessions.add(ses)
    this.customAds = parseHostList(this.cfg.customBlock.join('\n'))
    this.applyCookieRules(ses)
    this.applyRequestRules(ses)
  }

  blockedCount(webContentsId: number): number {
    return this.blocked.get(webContentsId) ?? 0
  }

  forgetPage(webContentsId: number): void {
    this.blocked.delete(webContentsId)
  }

  private appliedRules = ''
  private appliedDns: string | null = null

  /**
   * Re-apply after the settings changed. This runs on every settings save (a moved widget, a typed note), so it
   * only acts when a privacy value really changed; above all it must not drop open connections for nothing.
   */
  refresh(): void {
    const cfg = this.cfg
    const rules = JSON.stringify([cfg.cookies, cfg.adBlock, cfg.adAllow, cfg.customBlock, cfg.redirects])
    if (rules !== this.appliedRules) {
      this.appliedRules = rules
      this.customAds = parseHostList(cfg.customBlock.join('\n'))
      for (const ses of this.sessions) {
        this.applyCookieRules(ses)
        this.applyRequestRules(ses)
      }
    }
    if (cfg.dns !== this.appliedDns) {
      const first = this.appliedDns === null
      this.appliedDns = cfg.dns
      this.applyDns(!first)
    }
  }

  // ---------- ad blocking and site redirects ----------

  private applyRequestRules(ses: Session): void {
    const { adBlock, customBlock, redirects } = this.cfg
    if (!adBlock && customBlock.length === 0 && redirects.length === 0) {
      ses.webRequest.onBeforeRequest(null)
      return
    }
    ses.webRequest.onBeforeRequest((details, callback) => {
      const cfg = this.cfg
      let url: URL
      try {
        url = new URL(details.url)
      } catch {
        return callback({})
      }
      if (url.protocol !== 'http:' && url.protocol !== 'https:' && url.protocol !== 'ws:' && url.protocol !== 'wss:') return callback({})
      const wcId = details.webContents?.id

      if (details.resourceType === 'mainFrame') {
        if (wcId !== undefined) this.blocked.delete(wcId) // a new page starts at zero
        const target = redirectFor(details.url, cfg.redirects)
        return callback(target ? { redirectURL: target } : {})
      }

      // Pause for sites the user excluded (judged by the page that is open, not by the ad's own host).
      let pageHost = ''
      try {
        pageHost = new URL(details.webContents?.getURL() ?? '').hostname
      } catch {
        /* no page yet */
      }
      if (pageHost && matchesAny(pageHost, cfg.adAllow)) return callback({})

      const host = url.hostname
      if ((cfg.adBlock && isBlockedHost(host, this.builtinAds)) || isBlockedHost(host, this.customAds)) {
        if (wcId !== undefined) {
          this.blocked.set(wcId, (this.blocked.get(wcId) ?? 0) + 1)
          this.onBlocked?.()
        }
        return callback({ cancel: true })
      }
      callback({})
    })
  }

  // ---------- cookie rules ----------

  private applyCookieRules(ses: Session): void {
    const mode = this.cfg.cookies
    if (mode === 'allow') {
      ses.webRequest.onBeforeSendHeaders(null)
      ses.webRequest.onHeadersReceived(null)
      return
    }
    // Third-party: the request's own site differs from the site of the page that made it. Approximate by design.
    const blocked = (url: string, resourceType: string, topUrl: string | undefined): boolean =>
      mode === 'block-all' || (resourceType !== 'mainFrame' && !!topUrl && isThirdParty(url, topUrl))

    ses.webRequest.onBeforeSendHeaders((details, callback) => {
      const headers = { ...details.requestHeaders }
      if (blocked(details.url, details.resourceType, details.webContents?.getURL())) stripHeader(headers, 'cookie')
      callback({ requestHeaders: headers })
    })
    ses.webRequest.onHeadersReceived((details, callback) => {
      const headers = { ...(details.responseHeaders ?? {}) }
      if (blocked(details.url, details.resourceType, details.webContents?.getURL())) stripHeader(headers, 'set-cookie')
      callback({ responseHeaders: headers })
    })

    // Cookies a page sets from JavaScript do not pass through headers: remove them as they appear.
    if (!this.listening.has(ses)) {
      this.listening.add(ses)
      ses.cookies.on('changed', (_event, cookie, _cause, removed) => {
        if (removed || this.cfg.cookies !== 'block-all') return
        void ses.cookies.remove(cookieUrl(cookie), cookie.name).catch(() => undefined)
      })
    }
  }

  // ---------- DNS ----------

  applyDns(closeConnections = false): void {
    const { secureDnsMode, secureDnsServers } = dnsConfig(this.cfg.dns)
    try {
      app.configureHostResolver({ enableBuiltInResolver: secureDnsMode !== 'off', secureDnsMode, secureDnsServers })
      // Connections that are already open keep using the old lookups until they are closed.
      if (closeConnections) for (const ses of this.sessions) void ses.closeAllConnections().catch(() => undefined)
    } catch (error) {
      console.error('Could not change DNS settings:', error)
    }
  }

  // ---------- forget one site ----------

  /** Deletes the site's cookies, stored data and history. The HTTP cache cannot be cleared per site, so it is emptied for all sites. */
  async forgetSite(ses: Session, pageUrl: string): Promise<void> {
    let host: string
    try {
      const url = new URL(pageUrl)
      if (!/^https?:$/.test(url.protocol)) return
      host = url.hostname
    } catch {
      return
    }
    const related = (domain: string): boolean => hostMatches(domain, host) || hostMatches(host, domain.replace(/^\./, ''))
    const cookies = await ses.cookies.get({})
    const domains = new Set<string>([host])
    for (const cookie of cookies) {
      if (cookie.domain && related(cookie.domain)) {
        domains.add(cookie.domain.replace(/^\./, ''))
        await ses.cookies.remove(cookieUrl(cookie), cookie.name).catch(() => undefined)
      }
    }
    for (const d of domains) {
      for (const scheme of ['https', 'http']) await ses.clearStorageData({ origin: `${scheme}://${d}` }).catch(() => undefined)
    }
    await ses.clearCache()
    this.repos.history.removeHost(host)
  }

  // ---------- clear everything on exit ----------

  async clearAll(partitions: string[]): Promise<void> {
    const keep = this.cfg.keepSites
    for (const partition of partitions) {
      if (!partition.startsWith('persist:')) continue // private sessions never touch the disk
      const ses = session.fromPartition(partition)
      try {
        if (keep.length === 0) {
          await ses.clearStorageData()
        } else {
          const cookies = await ses.cookies.get({})
          const hosts = new Set(cookies.map((c) => (c.domain ?? '').replace(/^\./, '')).filter(Boolean))
          for (const origin of this.repos.history.origins()) {
            try { hosts.add(new URL(origin).hostname) } catch { /* ignore */ }
          }
          for (const cookie of cookies) {
            if (cookie.domain && !matchesAny(cookie.domain, keep)) await ses.cookies.remove(cookieUrl(cookie), cookie.name).catch(() => undefined)
          }
          for (const host of hosts) {
            if (matchesAny(host, keep)) continue
            for (const scheme of ['https', 'http']) await ses.clearStorageData({ origin: `${scheme}://${host}` }).catch(() => undefined)
          }
        }
        await ses.clearCache()
      } catch (error) {
        console.error('Could not clear a session:', error)
      }
    }
    try {
      this.repos.history.clear('all')
      this.repos.kv.set('session', '') // no saved tabs either
      this.repos.kv.delete('ai-history') // nor the AI chat
      this.clearDownloadList()
    } catch (error) {
      console.error('Could not clear history:', error)
    }
  }
}
