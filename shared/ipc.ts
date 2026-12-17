import type { AiEvent, AiMessage, AiSendRequest, AiStatus } from './ai'
import type { ExtensionInfo, ExtensionPickResult } from './extensions'
import type {
  BookmarkPatch, BookmarksData, ClearRange, DownloadItemState, HistoryQuery, HistoryResult, HistorySite
} from './library'
import type { NexusSettings } from './settings'
import type { ExternalBrowser } from './externalBrowsers'
import type { LockState } from './lock'
import type { UpdateState } from './updates'
import type { WallpaperInfo } from './wallpaper'
import type { BrowserSnapshot, Rect, UiCommand } from './tabs'

/**
 * Single source of truth for the IPC surface between the NEXUS interface
 * (renderer) and the privileged main process. Shared by main, preload and renderer.
 * Rule: every new capability gets a named channel here AND a typed method on NexusApi.
 */
export const IPC = {
  app: { getInfo: 'app:get-info' },
  settings: { get: 'settings:get', set: 'settings:set' },
  wallpaper: { get: 'wallpaper:get', pick: 'wallpaper:pick', clear: 'wallpaper:clear' },
  windowControls: { minimize: 'window:minimize', toggleMaximize: 'window:toggle-maximize', close: 'window:close', isMaximized: 'window:is-maximized', maximizedChanged: 'window:maximized-changed' },
  lock: { getState: 'lock:get-state', unlock: 'lock:unlock', lockNow: 'lock:now', changed: 'lock:changed' },
  network: { getState: 'network:get-state', changed: 'network:changed' },
  updates: { getState: 'updates:get-state', check: 'updates:check', download: 'updates:download', install: 'updates:install', changed: 'updates:changed' },
  externalBrowsers: { list: 'external:list', open: 'external:open' },
  appearance: { setChromeColors: 'appearance:set-chrome-colors', setThemeSource: 'appearance:set-theme-source' },
  browser: {
    getState: 'browser:get-state',
    newTab: 'browser:new-tab',
    closeTab: 'browser:close-tab',
    activateTab: 'browser:activate-tab',
    navigate: 'browser:navigate',
    openUrl: 'browser:open-url',
    back: 'browser:back',
    forward: 'browser:forward',
    reload: 'browser:reload',
    stop: 'browser:stop',
    setBounds: 'browser:set-bounds',
    resolvePermission: 'browser:resolve-permission',
    createWorkspace: 'browser:create-workspace',
    openPrivateWorkspace: 'browser:open-private-workspace',
    renameWorkspace: 'browser:rename-workspace',
    updateWorkspace: 'browser:update-workspace',
    moveWorkspace: 'browser:move-workspace',
    removeWorkspace: 'browser:remove-workspace',
    selectWorkspace: 'browser:select-workspace',
    showTabMenu: 'browser:show-tab-menu',
    showGroupMenu: 'browser:show-group-menu',
    renameGroup: 'browser:rename-group',
    toggleGroup: 'browser:toggle-group',
    startSplit: 'browser:start-split',
    closeSplit: 'browser:close-split',
    setSplitRatio: 'browser:set-split-ratio',
    setSplitDragging: 'browser:set-split-dragging',
    getTabPreview: 'browser:get-tab-preview',
    /** main -> interface (payload: group id) */
    groupRenameRequested: 'browser:group-rename-requested',
    /** main -> interface */
    stateChanged: 'browser:state-changed',
    /** main -> interface */
    command: 'browser:command'
  },
  bookmarks: {
    get: 'bookmarks:get',
    toggleCurrent: 'bookmarks:toggle-current',
    remove: 'bookmarks:remove',
    update: 'bookmarks:update',
    createFolder: 'bookmarks:create-folder',
    renameFolder: 'bookmarks:rename-folder',
    removeFolder: 'bookmarks:remove-folder',
    /** main -> interface */
    changed: 'bookmarks:changed'
  },
  history: {
    query: 'history:query',
    remove: 'history:remove',
    clear: 'history:clear',
    top: 'history:top',
    recent: 'history:recent'
  },
  downloads: {
    get: 'downloads:get',
    pause: 'downloads:pause',
    resume: 'downloads:resume',
    cancel: 'downloads:cancel',
    open: 'downloads:open',
    showInFolder: 'downloads:show-in-folder',
    remove: 'downloads:remove',
    clearFinished: 'downloads:clear-finished',
    chooseFolder: 'downloads:choose-folder',
    /** main -> interface */
    changed: 'downloads:changed'
  },
  data: { clearSiteData: 'data:clear-site-data', forgetSite: 'data:forget-site' },
  extensions: { list: 'extensions:list', pick: 'extensions:pick', add: 'extensions:add', remove: 'extensions:remove' },
  ai: {
    getStatus: 'ai:get-status',
    send: 'ai:send',
    cancel: 'ai:cancel',
    getHistory: 'ai:get-history',
    clearHistory: 'ai:clear-history',
    /** main -> interface: streamed answer (start, token, done, cancelled, error) */
    event: 'ai:event'
  }
} as const

export interface AppInfo {
  name: string
  version: string
  electron: string
  chromium: string
  node: string
  platform: string
  arch: string
}

/** What the interface can call. Exposed as `window.nexus` by the preload script. */
export interface NexusApi {
  /** Our own minimise / maximise / close buttons (the window has no native caption). */
  windowControls: {
    minimize(): Promise<void>
    toggleMaximize(): Promise<void>
    close(): Promise<void>
    isMaximized(): Promise<boolean>
    onMaximizedChanged(callback: (maximized: boolean) => void): () => void
  }
  /** App lock with Windows Hello. Only the main process can unlock; the interface just asks. */
  lock: {
    getState(): Promise<LockState>
    /** Shows the Windows Hello prompt. Resolves with the new state (still locked if it was cancelled or failed). */
    unlock(): Promise<LockState>
    lockNow(): Promise<void>
    onChanged(callback: (state: LockState) => void): () => void
  }
  /** Whether this computer is online. The main process watches; the interface shows it. */
  network: {
    isOnline(): Promise<boolean>
    onChanged(callback: (online: boolean) => void): () => void
  }
  /** Self-update from GitHub Releases. The main process decides; the interface only asks and shows. */
  updates: {
    getState(): Promise<UpdateState>
    check(): Promise<void>
    /** Only does something when an update is on offer. */
    download(): Promise<void>
    /** Only does something once the update is downloaded. Restarts NEXUS. */
    install(): Promise<void>
    onChanged(callback: (state: UpdateState) => void): () => void
  }
  /** Other browsers installed on this computer. NEXUS itself can only run Chromium. */
  externalBrowsers: {
    list(): Promise<ExternalBrowser[]>
    /** Opens the active tab's page in that browser. */
    open(id: string): Promise<void>
  }
  app: {
    getInfo(): Promise<AppInfo>
  }
  settings: {
    get(): Promise<NexusSettings>
    /** Full replace. The main process sanitizes everything before saving. */
    set(settings: NexusSettings): Promise<void>
  }
  wallpaper: {
    /** The current wallpaper (still, animated or video), or null if none is set. */
    get(): Promise<WallpaperInfo | null>
    /** Opens a file picker. Resolves null if cancelled. Rejects if the file is not a usable wallpaper. */
    pick(): Promise<WallpaperInfo | null>
    clear(): Promise<void>
  }
  appearance: {
    /** Recolour the native window controls and window background to match the theme. */
    setChromeColors(background: string, symbol: string): Promise<void>
    /** Makes websites that support dark/light mode follow NEXUS's theme. */
    setThemeSource(mode: 'dark' | 'light' | 'system'): Promise<void>
  }
  browser: {
    getState(): Promise<BrowserSnapshot>
    newTab(): Promise<void>
    closeTab(tabId: string): Promise<void>
    activateTab(tabId: string): Promise<void>
    /** Raw address-bar text. The main process decides whether it is a URL or a search. */
    navigate(input: string): Promise<void>
    /** Open a page: in the current tab if it is blank, otherwise in a new tab. */
    openUrl(url: string): Promise<void>
    back(): Promise<void>
    forward(): Promise<void>
    reload(): Promise<void>
    stop(): Promise<void>
    /** Where the page should be drawn (CSS px). null = hide pages. */
    setBounds(rect: Rect | null): Promise<void>
    resolvePermission(promptId: string, allow: boolean): Promise<void>
    createWorkspace(name: string, isolated: boolean): Promise<void>
    /** Opens (or switches to) the in-memory private workspace. */
    openPrivateWorkspace(): Promise<void>
    renameWorkspace(id: string, name: string): Promise<void>
    /** Colour (from WORKSPACE_COLORS or '') and icon (up to 2 characters or '') of a workspace. */
    updateWorkspace(id: string, patch: { color?: string; icon?: string }): Promise<void>
    moveWorkspace(id: string, direction: -1 | 1): Promise<void>
    removeWorkspace(id: string): Promise<void>
    selectWorkspace(id: string): Promise<void>
    /** Native right-click menus (they can open above the page views). */
    showTabMenu(tabId: string): Promise<void>
    showGroupMenu(groupId: string): Promise<void>
    renameGroup(groupId: string, name: string): Promise<void>
    toggleGroup(groupId: string): Promise<void>
    /** Current tab on the left, a new blank tab on the right. */
    startSplit(): Promise<void>
    closeSplit(): Promise<void>
    setSplitRatio(ratio: number): Promise<void>
    /** While true, pages are hidden so the divider can be dragged smoothly. */
    setSplitDragging(dragging: boolean): Promise<void>
    /** Small snapshot of a tab's page as a data URL, or null. */
    getTabPreview(tabId: string): Promise<string | null>
    onGroupRenameRequested(callback: (groupId: string) => void): () => void
    onStateChanged(callback: (snapshot: BrowserSnapshot) => void): () => void
    onCommand(callback: (command: UiCommand) => void): () => void
  }
  bookmarks: {
    get(): Promise<BookmarksData>
    /** Bookmark (or un-bookmark) the active tab's page. */
    toggleCurrent(): Promise<void>
    remove(id: string): Promise<void>
    update(id: string, patch: BookmarkPatch): Promise<void>
    createFolder(name: string): Promise<void>
    renameFolder(id: string, name: string): Promise<void>
    removeFolder(id: string): Promise<void>
    onChanged(callback: (data: BookmarksData) => void): () => void
  }
  history: {
    query(query: HistoryQuery): Promise<HistoryResult>
    remove(id: number): Promise<void>
    clear(range: ClearRange): Promise<void>
    /** Most visited sites. */
    top(limit: number): Promise<HistorySite[]>
    /** Most recently visited pages. */
    recent(limit: number): Promise<HistorySite[]>
  }
  downloads: {
    get(): Promise<DownloadItemState[]>
    pause(id: string): Promise<void>
    resume(id: string): Promise<void>
    cancel(id: string): Promise<void>
    /** Resolves false if the file is gone. Risky file types need confirmedRisky = true. */
    open(id: string, confirmedRisky: boolean): Promise<boolean>
    showInFolder(id: string): Promise<void>
    /** Removes it from the list only; the file stays on disk. */
    remove(id: string): Promise<void>
    clearFinished(): Promise<void>
    chooseFolder(): Promise<string | null>
    onChanged(callback: (items: DownloadItemState[]) => void): () => void
  }
  data: {
    /** Cookies and cache of every workspace session. */
    clearSiteData(): Promise<void>
    /** Deletes the active tab's site: cookies, stored data and history. Also empties the (shared) cache. */
    forgetSite(): Promise<void>
  }
  extensions: {
    list(): Promise<ExtensionInfo[]>
    /** Opens a folder picker and reads the extension's manifest. Nothing is installed yet. */
    pick(): Promise<ExtensionPickResult>
    /** Installs a folder previously returned by pick(). */
    add(token: string): Promise<ExtensionInfo[]>
    remove(id: string): Promise<ExtensionInfo[]>
  }
  ai: {
    /** Is the assistant on, and is the local model server reachable? Never throws. */
    getStatus(): Promise<AiStatus>
    /**
     * Ask a question. Resolves when the request has been accepted; the answer arrives as events.
     * The interface never sends page text: the main process reads the page itself.
     */
    send(request: AiSendRequest): Promise<void>
    /** Stop the answer being written (the partial answer is kept). */
    cancel(requestId: string): Promise<void>
    getHistory(): Promise<AiMessage[]>
    clearHistory(): Promise<void>
    onEvent(callback: (event: AiEvent) => void): () => void
  }
}
