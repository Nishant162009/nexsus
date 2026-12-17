import { WebContentsView, session, type BrowserWindow, type Session, type WebContents } from 'electron'
import type { RawPage } from '../../../shared/aiPrompt'
import { SwipeDetector } from '../../../shared/swipe'
import type { KeyInput } from '../../../shared/shortcuts'
import type { PermissionKind, Rect } from '../../../shared/tabs'
import { isWebUrl } from '../../../shared/url'
import { EXTRACT_PAGE_SCRIPT } from '../../ai/extractScript'
import { attachContextMenu } from '../contextMenu'
import { toKeyInput } from '../shortcuts'
import type {
  BrowserEngine,
  EngineStatus,
  EngineView,
  EngineViewEvents,
  PermissionPolicy
} from './BrowserEngine'

type Verdict = { action: 'allow' } | { action: 'deny' } | { action: 'ask'; kinds: PermissionKind[] }

/**
 * Permission policy. Safe, user-invisible capabilities are allowed, a short list is
 * allowed only after the user says yes, and EVERYTHING else is denied.
 */
export function classifyPermission(permission: string, mediaTypes: string[] = []): Verdict {
  switch (permission) {
    case 'fullscreen':
    case 'clipboard-sanitized-write':
      return { action: 'allow' }
    case 'media': {
      const kinds: PermissionKind[] = []
      if (mediaTypes.includes('video')) kinds.push('camera')
      if (mediaTypes.includes('audio')) kinds.push('microphone')
      return { action: 'ask', kinds: kinds.length > 0 ? kinds : ['camera', 'microphone'] }
    }
    case 'geolocation':
      return { action: 'ask', kinds: ['location'] }
    case 'notifications':
      return { action: 'ask', kinds: ['notifications'] }
    case 'clipboard-read':
      return { action: 'ask', kinds: ['clipboard'] }
    default:
      return { action: 'deny' }
  }
}

function originOf(raw: string): string | null {
  try {
    const url = new URL(raw)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : null
  } catch {
    return null
  }
}

function mediaTypesOf(details: object): string[] {
  const value = (details as { mediaTypes?: unknown }).mediaTypes
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
}

export class ChromiumEngine implements BrowserEngine {
  readonly id = 'chromium' as const
  private readonly configuredPartitions = new Set<string>()
  /** webContents.id -> view id, so session-level handlers can find the tab. */
  private readonly viewIds = new Map<number, string>()

  constructor(
    private readonly win: BrowserWindow,
    private readonly permissions: PermissionPolicy,
    /** Called once for every new browsing session (used to attach the download manager). */
    private readonly onSessionCreated: (session: Session, partition: string) => void = () => undefined,
    private readonly blocking: { count(webContentsId: number): number; forget(webContentsId: number): void } = { count: () => 0, forget: () => undefined }
  ) {}

  async getStatus(): Promise<EngineStatus> {
    return {
      id: 'chromium',
      displayName: 'Chromium (Blink)',
      availability: 'active',
      note: `Chromium ${process.versions.chrome} bundled with Electron ${process.versions.electron}.`
    }
  }

  createView(options: { id: string; partition: string }, events: EngineViewEvents): EngineView {
    this.ensureSession(options.partition)

    const view = new WebContentsView({
      webPreferences: {
        partition: options.partition,
        // Websites are untrusted: no Node, no preload, no access to window.nexus.
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        allowRunningInsecureContent: false,
        webviewTag: false,
        safeDialogs: true,
        navigateOnDragDrop: false
      }
    })
    const wc = view.webContents
    this.viewIds.set(wc.id, options.id)

    view.setBackgroundColor('#ffffff')
    ;(view as unknown as { setBorderRadius?: (radius: number) => void }).setBorderRadius?.(10)
    view.setVisible(false)
    this.win.contentView.addChildView(view)
    this.wire(wc, events)

    return new ChromiumView(options.id, view, this.win, () => {
      this.viewIds.delete(wc.id)
      this.blocking.forget(wc.id)
    }, () => this.blocking.count(wc.id))
  }

  private wire(wc: WebContents, events: EngineViewEvents): void {
    wc.on('page-title-updated', (_e, title) => events.onTitleChanged(title))
    wc.on('page-favicon-updated', (_e, favicons) => events.onFaviconChanged(favicons[0] ?? null))
    wc.on('did-start-loading', () => events.onLoadingChanged(true))
    wc.on('did-stop-loading', () => events.onLoadingChanged(false))
    wc.on('did-navigate', (_e, url) => events.onUrlChanged(url, false))
    wc.on('did-navigate-in-page', (_e, url, isMainFrame) => {
      if (isMainFrame) events.onUrlChanged(url, true)
    })
    wc.on('did-fail-load', (_e, code, description, url, isMainFrame) => {
      // -3 = ERR_ABORTED (superseded navigation or a download) - not a real failure.
      if (isMainFrame && code !== -3) events.onLoadFailed({ code, description, url })
    })
    wc.on('render-process-gone', (_e, details) => events.onCrashed(details.reason))
    wc.on('enter-html-full-screen', () => events.onFullscreenChanged(true))
    wc.on('leave-html-full-screen', () => events.onFullscreenChanged(false))

    // Clicking inside a page makes it the focused pane in split view. 'input-event' is looked up loosely
    // so an Electron build without it simply never fires (panes can still be focused from the sidebar).
    ;(wc as unknown as { on(name: string, listener: (event: unknown, input: { type?: string }) => void): void }).on(
      'input-event',
      (_event, input) => {
        if (input?.type === 'mouseDown') events.onUserActivated()
        if (input?.type === 'mouseWheel') handleWheel(input as { deltaX?: number; deltaY?: number; hasPreciseScrollingDeltas?: boolean })
      }
    )

    // Touchpad swipe = back / forward. Windows does not send a "back" command for touchpad swipes, so we read
    // the sideways scroll ourselves. Pages that scroll sideways on their own keep their scrolling.
    const swipe = new SwipeDetector()
    const handleWheel = (wheel: { deltaX?: number; deltaY?: number; hasPreciseScrollingDeltas?: boolean }): void => {
      if (!wheel.hasPreciseScrollingDeltas) return // a mouse wheel is not a touchpad
      const direction = swipe.feed(wheel.deltaX ?? 0, wheel.deltaY ?? 0, Date.now())
      if (!direction) return
      void wc
        .executeJavaScript('(() => { const e = document.scrollingElement; return !!e && e.scrollWidth > e.clientWidth + 1 })()', true)
        .then((scrollsSideways) => {
          if (!scrollsSideways && !wc.isDestroyed()) events.onSwipe(direction)
        })
        .catch(() => undefined)
    }

    wc.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return
      const key: KeyInput = toKeyInput(input)
      if (events.onKeyDown(key)) event.preventDefault()
    })

    // Pages may only navigate to http(s). Everything else (file:, javascript:, custom protocols) is blocked.
    const blockNonWeb = (event: { url: string; preventDefault(): void }): void => {
      if (!isWebUrl(event.url)) event.preventDefault()
    }
    wc.on('will-navigate', blockNonWeb)
    wc.on('will-redirect', blockNonWeb)
    wc.on('will-attach-webview', (event) => event.preventDefault())

    // target=_blank / window.open become NEXUS tabs, never native windows.
    wc.setWindowOpenHandler(({ url }) => {
      if (isWebUrl(url)) events.onOpenUrlRequested(url)
      return { action: 'deny' }
    })

    attachContextMenu(
      wc,
      (url) => {
        if (isWebUrl(url)) events.onOpenUrlRequested(url)
      },
      () => events.onAiRequested()
    )
  }

  private ensureSession(partition: string): Session {
    const ses = session.fromPartition(partition)
    if (this.configuredPartitions.has(partition)) return ses
    this.configuredPartitions.add(partition)
    this.onSessionCreated(ses, partition)

    // Remove the "Electron/x" and app-name tokens: many sites block or degrade unknown browsers.
    ses.setUserAgent(
      ses
        .getUserAgent()
        .replace(/\s+Electron\/\S+/i, '')
        .replace(/\s+(?:nexus-browser|nexus)\/\S+/i, '')
    )

    ses.setPermissionRequestHandler((wc, permission, callback, details) => {
      const viewId = wc ? this.viewIds.get(wc.id) : undefined
      const origin = originOf(details.requestingUrl)
      const verdict = classifyPermission(permission, mediaTypesOf(details))
      if (!viewId || !origin || verdict.action === 'deny') return callback(false)
      if (verdict.action === 'allow') return callback(true)
      this.permissions.request(viewId, origin, verdict.kinds).then(callback, () => callback(false))
    })

    ses.setPermissionCheckHandler((_wc, permission, requestingOrigin, details) => {
      const origin = originOf(requestingOrigin)
      const mediaType = (details as { mediaType?: unknown }).mediaType
      const verdict = classifyPermission(permission, typeof mediaType === 'string' ? [mediaType] : [])
      if (!origin || verdict.action === 'deny') return false
      if (verdict.action === 'allow') return true
      return this.permissions.check(origin, verdict.kinds)
    })

    return ses
  }
}

class ChromiumView implements EngineView {
  constructor(
    readonly id: string,
    private readonly view: WebContentsView,
    private readonly win: BrowserWindow,
    private readonly onDestroy: () => void,
    private readonly blockedCount: () => number
  ) {}

  private get wc(): WebContents {
    return this.view.webContents
  }

  async loadUrl(url: string): Promise<void> {
    try {
      await this.wc.loadURL(url)
    } catch {
      /* failures are reported through did-fail-load */
    }
  }

  getBlockedCount(): number { return this.blockedCount() }
  goBack(): void { if (this.wc.navigationHistory.canGoBack()) this.wc.navigationHistory.goBack() }
  goForward(): void { if (this.wc.navigationHistory.canGoForward()) this.wc.navigationHistory.goForward() }
  reload(): void { this.wc.reload() }
  stop(): void { this.wc.stop() }

  getNavigationState(): { canGoBack: boolean; canGoForward: boolean } {
    if (this.wc.isDestroyed()) return { canGoBack: false, canGoForward: false }
    const history = this.wc.navigationHistory
    return { canGoBack: history.canGoBack(), canGoForward: history.canGoForward() }
  }

  setBounds(rect: Rect): void {
    this.view.setBounds({
      x: Math.round(rect.x),
      y: Math.round(rect.y),
      width: Math.max(0, Math.round(rect.width)),
      height: Math.max(0, Math.round(rect.height))
    })
  }

  setVisible(visible: boolean): void { this.view.setVisible(visible) }
  focus(): void { if (!this.wc.isDestroyed()) this.wc.focus() }

  adjustZoom(direction: -1 | 0 | 1): void {
    const level = direction === 0 ? 0 : Math.max(-3, Math.min(5, this.wc.getZoomLevel() + direction * 0.5))
    this.wc.setZoomLevel(level)
  }

  exitFullscreen(): void {
    void this.wc
      .executeJavaScript('document.fullscreenElement && document.exitFullscreen()', true)
      .catch(() => undefined)
  }

  toggleDevTools(): void { this.wc.toggleDevTools() }

  async capture(): Promise<string | null> {
    try {
      const image = await this.wc.capturePage()
      if (image.isEmpty()) return null
      const small = image.resize({ width: 360, quality: 'good' })
      return `data:image/jpeg;base64,${small.toJPEG(70).toString('base64')}`
    } catch {
      return null
    }
  }

  async extractText(): Promise<RawPage | null> {
    const wc = this.wc
    if (wc.isDestroyed() || wc.isCrashed()) return null
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      // A page that never finishes (or hangs its script thread) must not hang the assistant.
      const result: unknown = await Promise.race([
        wc.executeJavaScript(EXTRACT_PAGE_SCRIPT, false),
        new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 6000) })
      ])
      if (typeof result !== 'object' || result === null) return null
      const r = result as Record<string, unknown>
      // Every field comes from the page: accept strings only.
      const s = (v: unknown): string => (typeof v === 'string' ? v : '')
      return { title: s(r.title), url: s(r.url), text: s(r.text), selection: s(r.selection) }
    } catch {
      return null
    } finally {
      clearTimeout(timer)
    }
  }

  destroy(): void {
    this.onDestroy()
    if (!this.win.isDestroyed()) this.win.contentView.removeChildView(this.view)
    if (!this.wc.isDestroyed()) this.wc.close()
  }
}
