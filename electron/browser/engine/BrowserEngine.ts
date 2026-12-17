/**
 * Engine abstraction. The interface and TabManager depend ONLY on these types.
 *
 * Implemented today: ChromiumEngine (Electron WebContentsView).
 * Gecko / WebKit are intentionally NOT registered: Electron embeds only Chromium, and an
 * engine is never shown as available unless a real implementation exists.
 */
import type { RawPage } from '../../../shared/aiPrompt'
import type { KeyInput } from '../../../shared/shortcuts'
import type { LoadError, PermissionKind, Rect } from '../../../shared/tabs'

export type EngineId = 'chromium' | 'gecko' | 'webkit'
export type EngineAvailability = 'active' | 'installed' | 'unavailable'

export interface EngineStatus {
  id: EngineId
  displayName: string
  availability: EngineAvailability
  /** Plain-language explanation for the future Engine Selector. */
  note: string
}

/** Decides what happens when a website asks for a capability (camera, location, ...). */
export interface PermissionPolicy {
  /** Synchronous "is this already allowed?" check. */
  check(origin: string, kinds: PermissionKind[]): boolean
  /** Ask (possibly prompting the user). Resolves true if allowed. */
  request(viewId: string, origin: string, kinds: PermissionKind[]): Promise<boolean>
}

export interface EngineViewEvents {
  onTitleChanged(title: string): void
  onFaviconChanged(url: string | null): void
  onUrlChanged(url: string, isInPage: boolean): void
  onLoadingChanged(isLoading: boolean): void
  onLoadFailed(error: LoadError): void
  onCrashed(reason: string): void
  /** A page asked for a new window (target=_blank, window.open, "open link in new tab"). */
  onOpenUrlRequested(url: string): void
  onFullscreenChanged(isFullscreen: boolean): void
  /** Return true if NEXUS handled the key (it is then hidden from the page). */
  onKeyDown(input: KeyInput): boolean
  /** Two-finger sideways swipe on a touchpad: 'start' = the way a back-swipe moves, 'end' = forward. */
  onSwipe(direction: 'start' | 'end'): void
  /** The user clicked inside this page (used to focus a pane in split view). */
  onUserActivated(): void
  /** The user chose "Explain with NEXUS AI" in this page's right-click menu. */
  onAiRequested(): void
}

/** One rendered page surface (one tab). */
export interface EngineView {
  readonly id: string
  loadUrl(url: string): Promise<void>
  goBack(): void
  goForward(): void
  reload(): void
  stop(): void
  getNavigationState(): { canGoBack: boolean; canGoForward: boolean }
  /** Ads and trackers blocked on the page shown now. */
  getBlockedCount(): number
  setBounds(rect: Rect): void
  setVisible(visible: boolean): void
  focus(): void
  adjustZoom(direction: -1 | 0 | 1): void
  exitFullscreen(): void
  toggleDevTools(): void
  /** Small JPEG snapshot of the page as a data URL (tab previews), or null if unavailable. */
  capture(): Promise<string | null>
  /**
   * Readable text and current selection of the page, for the AI assistant. The result comes from a hostile
   * page: callers must clean it (shared/aiPrompt.ts). null = nothing readable (blank, crashed, timed out).
   */
  extractText(): Promise<RawPage | null>
  destroy(): void
}

export interface BrowserEngine {
  readonly id: EngineId
  getStatus(): Promise<EngineStatus>
  createView(options: { id: string; partition: string }, events: EngineViewEvents): EngineView
}
