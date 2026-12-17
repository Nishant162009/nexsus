import { randomUUID } from 'node:crypto'
import { app, type BrowserWindow } from 'electron'
import type { WorkspaceRepo } from '../../database'
import type { SavedSession, SavedTab } from '../../shared/session'
import type { RawPage } from '../../shared/aiPrompt'
import { resolveShortcut, type KeyInput, type ShortcutAction } from '../../shared/shortcuts'
import { clampRatio, splitRects } from '../../shared/split'
import {
  GROUP_COLORS,
  type BrowserSnapshot, type GroupColor, type LoadError, type Rect, type SplitState,
  type TabGroup, type TabState, type UiCommand, type Workspace
} from '../../shared/tabs'
import { isNetworkErrorCode } from '../../shared/network'
import { isWebUrl, resolveInput } from '../../shared/url'
import type { BrowserEngine, EngineView, EngineViewEvents } from './engine/BrowserEngine'
import type { PermissionManager } from './PermissionManager'

interface TabRecord {
  state: TabState
  /** Created lazily (first navigation, or first time a restored tab is shown). */
  view: EngineView | null
  /** History row of the current page (so the title can be filled in later). */
  visitId: number | null
  lastVisit: { url: string; at: number } | null
  /** The next page load is not written to history (set after "Forget this site"). */
  skipNextVisit?: boolean
}

interface ClosedTab { url: string; title: string; workspaceId: string }

export interface CreateTabOptions {
  /** Default true. */
  activate?: boolean
  /** Insert right after this tab (and join its group). */
  afterId?: string
  groupId?: string | null
}

export interface TabManagerDeps {
  win: BrowserWindow
  engine: BrowserEngine
  permissions: PermissionManager
  workspaces: WorkspaceRepo
  partitionFor: (workspace: Workspace) => string
  getSearchTemplate: () => string
  history: {
    shouldRecord: () => boolean
    /** Returns the history row id, or -1 if it could not be saved. */
    record: (url: string, title: string) => number
    updateTitle: (id: number, title: string, url?: string) => void
  }
  bookmarks: { toggle: (url: string, title: string) => void }
  session: { load: () => SavedSession | null; save: (session: SavedSession) => void }
  startupMode: () => 'restore' | 'home'
  swipe: () => { enabled: boolean; reverse: boolean }
  requestGroupRename: (groupId: string) => void
  onWorkspaceRemoved: (workspace: Workspace) => void
  publish: (snapshot: BrowserSnapshot) => void
  sendCommand: (command: UiCommand) => void
}

const SECTION_COMMANDS = {
  bookmarks: 'open-bookmarks',
  history: 'open-history',
  downloads: 'open-downloads',
  settings: 'open-settings'
} as const

function hostnameOf(url: string): string | null {
  try {
    return new URL(url).hostname
  } catch {
    return null
  }
}

function blankState(id: string, workspaceId: string): TabState {
  return {
    id, workspaceId, pinned: false, groupId: null, title: 'New tab', url: '', faviconUrl: null,
    isLoading: false, canGoBack: false, canGoForward: false, error: null, blocked: 0
  }
}

const cleanName = (name: string): string => name.replace(/\s+/g, ' ').trim().slice(0, 40)

/**
 * Owns ALL tab, group, split and workspace state. The interface only displays snapshots and sends intents.
 * Page views are positioned over the rectangle the interface reports with setBounds().
 * Each workspace remembers its own active tab; only the active workspace's tabs can be visible.
 */
export class TabManager {
  private readonly records: TabRecord[] = []
  private groups: TabGroup[] = []
  private groupCounter = 0
  private workspaces: Workspace[]
  /** Private workspaces exist only in memory (never in the database, the saved session or history). */
  private privateWorkspaces: Workspace[] = []
  private workspaceId: string
  private readonly activeByWorkspace = new Map<string, string>()
  private readonly splits = new Map<string, SplitState>()
  private splitDragging = false
  private readonly closedTabs: ClosedTab[] = []
  private readonly previews = new Map<string, { at: number; url: string; image: string }>()
  private bounds: Rect | null = null
  private fullscreenId: string | null = null
  private publishQueued = false
  private saveTimer: ReturnType<typeof setTimeout> | null = null
  private lastSaved = ''

  constructor(private readonly deps: TabManagerDeps) {
    this.workspaces = deps.workspaces.list()
    this.workspaceId = (this.workspaces[0] as Workspace).id
    deps.permissions.onChange = () => this.schedulePublish()
    const relayout = (): void => this.layout()
    deps.win.on('resize', relayout)
    deps.win.on('enter-full-screen', relayout)
    deps.win.on('leave-full-screen', relayout)

    this.restoreSession()
    if (deps.startupMode() === 'home' || this.workspaceTabs().length === 0) this.createTab()
    else this.layout()
  }

  private get activeId(): string | null {
    return this.activeByWorkspace.get(this.workspaceId) ?? null
  }

  // ---------- queries ----------

  snapshot(): BrowserSnapshot {
    const split = this.currentSplit()
    return {
      tabs: this.records.map((r) => ({ ...r.state })),
      activeTabId: this.activeId,
      workspaces: this.workspaces.map((w) => ({ ...w })),
      activeWorkspaceId: this.workspaceId,
      groups: this.groups.map((g) => ({ ...g })),
      split: split ? { ...split } : null,
      permissionPrompts: this.deps.permissions.prompts()
    }
  }

  partitions(): string[] {
    return [...new Set(this.workspaces.map((w) => this.deps.partitionFor(w)))]
  }

  // ---------- tab lifecycle ----------

  createTab(url?: string, options: CreateTabOptions = {}): string {
    const id = randomUUID()
    const after = options.afterId ? this.find(options.afterId) : undefined
    const beside = after !== undefined && after.state.workspaceId === this.workspaceId
    const wanted = options.groupId ?? null
    const groupId =
      beside && after && !after.state.pinned && wanted !== null && this.groups.some((g) => g.id === wanted) ? wanted : null

    const rec: TabRecord = { state: { ...blankState(id, this.workspaceId), groupId }, view: null, visitId: null, lastVisit: null }
    if (beside && after) this.records.splice(this.records.indexOf(after) + 1, 0, rec)
    else this.records.push(rec)

    const activate = options.activate !== false
    if (activate) this.setActive(id)
    if (url) this.loadInTab(rec, url)
    else if (activate) this.focusAddressBar()
    this.schedulePublish()
    return id
  }

  duplicateTab(id: string): void {
    const rec = this.find(id)
    if (!rec || rec.state.url === '' || rec.state.workspaceId !== this.workspaceId) return
    this.createTab(rec.state.url, { afterId: id, groupId: rec.state.groupId })
  }

  closeTab(id: string, remember = true): void {
    const rec = this.find(id)
    if (!rec) return
    const ws = rec.state.workspaceId
    const siblingsBefore = this.records.filter((r) => r.state.workspaceId === ws)
    const siblingIndex = siblingsBefore.indexOf(rec)
    const groupId = rec.state.groupId

    if (remember && rec.state.url !== '' && !this.isPrivateWorkspace(ws)) {
      this.closedTabs.push({ url: rec.state.url, title: rec.state.title, workspaceId: ws })
      if (this.closedTabs.length > 20) this.closedTabs.shift()
    }

    this.records.splice(this.records.indexOf(rec), 1)
    this.previews.delete(id)
    this.deps.permissions.dropTab(id)
    if (this.fullscreenId === id) {
      this.fullscreenId = null
      this.deps.win.setFullScreen(false)
    }
    rec.view?.destroy()
    this.pruneGroup(groupId)

    if (this.activeByWorkspace.get(ws) === id) {
      this.activeByWorkspace.delete(ws)
      const siblings = siblingsBefore.filter((r) => r !== rec)
      const next = siblings[Math.min(siblingIndex, siblings.length - 1)]
      if (next) {
        if (ws === this.workspaceId) this.setActive(next.state.id)
        else this.activeByWorkspace.set(ws, next.state.id)
      } else if (ws === this.workspaceId) {
        this.createTab() // never leave a workspace without a tab
      }
    }
    this.layout()
    this.schedulePublish()
  }

  closeOtherTabs(id: string): void {
    const keep = this.find(id)
    if (!keep) return
    const doomed = this.records.filter((r) => r !== keep && r.state.workspaceId === keep.state.workspaceId && !r.state.pinned)
    for (const rec of doomed) this.closeTab(rec.state.id)
  }

  reopenClosedTab(): void {
    const closed = this.closedTabs.pop()
    if (!closed) return
    if (closed.workspaceId !== this.workspaceId && this.workspaces.some((w) => w.id === closed.workspaceId)) {
      this.selectWorkspace(closed.workspaceId)
    }
    this.createTab(closed.url)
  }

  activateTab(id: string): void {
    const rec = this.find(id)
    if (rec && rec.state.workspaceId === this.workspaceId) this.setActive(id)
  }

  private setActive(id: string): void {
    const rec = this.find(id)
    if (!rec || rec.state.workspaceId !== this.workspaceId || this.activeId === id) return
    this.exitFullscreenOfActive()
    this.activeByWorkspace.set(this.workspaceId, id)
    this.layout() // also ends a split view that this tab is not part of
    this.schedulePublish()
    if (rec.view && !rec.state.error && this.bounds) rec.view.focus()
  }

  private exitFullscreenOfActive(): void {
    const current = this.active()
    if (current && this.fullscreenId === current.state.id) current.view?.exitFullscreen()
  }

  // ---------- pinning and moving ----------

  pinTab(id: string, pinned: boolean): void {
    const rec = this.find(id)
    if (!rec || rec.state.pinned === pinned) return
    if (!pinned) {
      rec.state.pinned = false
      this.schedulePublish()
      return
    }
    const oldGroup = rec.state.groupId
    rec.state.groupId = null
    rec.state.pinned = true
    this.pruneGroup(oldGroup)

    // Keep pinned tabs together: a new pin goes after the existing pins of its workspace.
    const ws = rec.state.workspaceId
    const from = this.records.indexOf(rec)
    this.records.splice(from, 1)
    let last = -1
    this.records.forEach((r, i) => { if (r.state.workspaceId === ws && r.state.pinned) last = i })
    const first = this.records.findIndex((r) => r.state.workspaceId === ws)
    this.records.splice(last >= 0 ? last + 1 : Math.max(first, 0), 0, rec)
    this.schedulePublish()
  }

  /** Tabs move by reloading in the target workspace (it may use a different session). */
  moveTabToWorkspace(id: string, workspaceId: string): void {
    const rec = this.find(id)
    if (!rec || rec.state.workspaceId === workspaceId || !this.workspaces.some((w) => w.id === workspaceId)) return
    const { url, title, faviconUrl } = rec.state
    this.closeTab(id, false)
    if (url === '') return
    const moved: TabRecord = {
      state: { ...blankState(randomUUID(), workspaceId), title, url, faviconUrl },
      view: null, visitId: null, lastVisit: null
    }
    this.records.push(moved)
    if (!this.activeByWorkspace.has(workspaceId)) this.activeByWorkspace.set(workspaceId, moved.state.id)
    this.schedulePublish()
  }

  // ---------- groups ----------

  private nextGroupColor(): GroupColor {
    const colors = GROUP_COLORS.filter((c) => c !== 'grey')
    return colors[this.groupCounter++ % colors.length] as GroupColor
  }

  createGroupWithTab(tabId: string): void {
    const rec = this.find(tabId)
    if (!rec || rec.state.pinned) return
    const group: TabGroup = { id: randomUUID(), workspaceId: rec.state.workspaceId, name: '', color: this.nextGroupColor(), collapsed: false }
    this.groups.push(group)
    this.setTabGroup(tabId, group.id)
    this.deps.requestGroupRename(group.id)
  }

  /** Group members always stay next to each other in the tab order. */
  setTabGroup(tabId: string, groupId: string | null): void {
    const rec = this.find(tabId)
    if (!rec || rec.state.pinned) return
    const target = groupId ? this.groups.find((g) => g.id === groupId && g.workspaceId === rec.state.workspaceId) : undefined
    if (groupId && !target) return
    const old = rec.state.groupId
    if (old === groupId) return
    rec.state.groupId = groupId

    if (target) {
      const from = this.records.indexOf(rec)
      this.records.splice(from, 1)
      let last = -1
      this.records.forEach((r, i) => { if (r.state.groupId === target.id) last = i })
      this.records.splice(last >= 0 ? last + 1 : from, 0, rec)
    }
    this.pruneGroup(old)
    this.schedulePublish()
  }

  renameGroup(id: string, name: string): void {
    const group = this.groups.find((g) => g.id === id)
    if (!group) return
    group.name = cleanName(name)
    this.schedulePublish()
  }

  setGroupColor(id: string, color: GroupColor): void {
    const group = this.groups.find((g) => g.id === id)
    if (!group || !GROUP_COLORS.includes(color)) return
    group.color = color
    this.schedulePublish()
  }

  toggleGroupCollapsed(id: string): void {
    const group = this.groups.find((g) => g.id === id)
    if (!group) return
    group.collapsed = !group.collapsed
    this.schedulePublish()
  }

  ungroup(id: string): void {
    for (const rec of this.records) if (rec.state.groupId === id) rec.state.groupId = null
    this.groups = this.groups.filter((g) => g.id !== id)
    this.schedulePublish()
  }

  closeGroup(id: string): void {
    for (const rec of this.records.filter((r) => r.state.groupId === id)) this.closeTab(rec.state.id)
  }

  requestGroupRename(id: string): void {
    if (this.groups.some((g) => g.id === id)) this.deps.requestGroupRename(id)
  }

  private pruneGroup(id: string | null): void {
    if (id && !this.records.some((r) => r.state.groupId === id)) this.groups = this.groups.filter((g) => g.id !== id)
  }

  // ---------- split view ----------

  /** Valid only while one of the two tabs is active; otherwise the split quietly ends. */
  private currentSplit(): SplitState | null {
    const split = this.splits.get(this.workspaceId)
    if (!split) return null
    const left = this.find(split.leftTabId)
    const right = this.find(split.rightTabId)
    const active = this.activeId
    const valid =
      left && right && left.state.workspaceId === this.workspaceId && right.state.workspaceId === this.workspaceId &&
      (active === split.leftTabId || active === split.rightTabId)
    if (!valid) {
      this.splits.delete(this.workspaceId)
      return null
    }
    return split
  }

  /** Current tab on the left, a new blank tab on the right (focus goes to the address bar). */
  startSplit(): void {
    const current = this.active()
    if (!current || current.state.url === '' || this.currentSplit()) return
    const rightId = this.createTab(undefined, { activate: false, afterId: current.state.id, groupId: current.state.groupId })
    this.splits.set(this.workspaceId, { leftTabId: current.state.id, rightTabId: rightId, ratio: 0.5 })
    this.setActive(rightId)
    this.focusAddressBar()
  }

  /** Current tab on the left, an existing tab on the right. */
  splitWith(tabId: string): void {
    const current = this.active()
    const other = this.find(tabId)
    if (!current || !other || other === current || other.state.workspaceId !== this.workspaceId || other.state.url === '') return
    this.splits.set(this.workspaceId, { leftTabId: current.state.id, rightTabId: other.state.id, ratio: 0.5 })
    this.layout()
    this.schedulePublish()
  }

  closeSplit(): void {
    if (!this.splits.delete(this.workspaceId)) return
    this.layout()
    this.schedulePublish()
  }

  setSplitRatio(ratio: number): void {
    const split = this.currentSplit()
    if (!split) return
    split.ratio = clampRatio(ratio)
    this.layout()
    this.schedulePublish()
  }

  /** While the divider is dragged the pages are hidden so the interface receives every mouse event. */
  setSplitDragging(dragging: boolean): void {
    this.splitDragging = dragging
    this.layout()
  }

  focusSplit(side: 'left' | 'right'): void {
    const split = this.currentSplit()
    if (split) this.setActive(side === 'left' ? split.leftTabId : split.rightTabId)
  }

  // ---------- previews ----------

  /**
   * Text of a page for the AI assistant. null id = the active tab. Only tabs of the current workspace can be read,
   * and only if they have a loaded http(s) page: blank, error and not-yet-loaded (restored) tabs return null.
   */
  async extractPage(id: string | null): Promise<RawPage | null> {
    const rec = id === null ? this.active() : this.workspaceTabs().find((r) => r.state.id === id)
    if (!rec || !rec.view || rec.state.error || !isWebUrl(rec.state.url)) return null
    return rec.view.extractText()
  }

  async getPreview(id: string): Promise<string | null> {
    const rec = this.find(id)
    if (!rec || !rec.view || rec.state.url === '') return null
    const cached = this.previews.get(id)
    if (cached && cached.url === rec.state.url && Date.now() - cached.at < 30_000) return cached.image
    const image = await rec.view.capture()
    if (image) {
      this.previews.set(id, { at: Date.now(), url: rec.state.url, image })
      if (this.previews.size > 40) {
        const oldest = this.previews.keys().next().value
        if (oldest !== undefined) this.previews.delete(oldest)
      }
    }
    return image ?? cached?.image ?? null
  }

  // ---------- workspaces ----------

  private reloadWorkspaces(): void {
    this.workspaces = [...this.deps.workspaces.list(), ...this.privateWorkspaces]
  }

  /** Opens the private workspace (one at a time). Everything in it is forgotten when it is closed or NEXUS quits. */
  openPrivateWorkspace(): void {
    const existing = this.privateWorkspaces[0]
    if (existing) return this.selectWorkspace(existing.id)
    const workspace: Workspace = { id: `p${Date.now().toString(36)}`, name: 'Private', isolated: true, private: true, color: '', icon: '' }
    this.privateWorkspaces = [workspace]
    this.reloadWorkspaces()
    this.selectWorkspace(workspace.id)
    this.schedulePublish()
  }

  private isPrivateWorkspace(id: string): boolean {
    return this.privateWorkspaces.some((w) => w.id === id)
  }

  /** The page and session of the active tab, for "forget this site". */
  activeSiteContext(): { url: string; partition: string } | null {
    const rec = this.active()
    const workspace = rec && this.workspaces.find((w) => w.id === rec.state.workspaceId)
    return rec && workspace ? { url: rec.state.url, partition: this.deps.partitionFor(workspace) } : null
  }

  selectWorkspace(id: string): void {
    if (id === this.workspaceId || !this.workspaces.some((w) => w.id === id)) return
    this.exitFullscreenOfActive()
    this.workspaceId = id
    const tabs = this.workspaceTabs()
    if (tabs.length === 0) {
      this.createTab()
      return
    }
    if (!this.activeByWorkspace.has(id)) this.activeByWorkspace.set(id, (tabs[0] as TabRecord).state.id)
    this.layout()
    this.schedulePublish()
    const rec = this.active()
    if (rec?.view && !rec.state.error && this.bounds) rec.view.focus()
  }

  createWorkspace(name: string, isolated: boolean): void {
    const workspace = this.deps.workspaces.create(name, isolated)
    this.reloadWorkspaces()
    this.selectWorkspace(workspace.id)
    this.schedulePublish()
  }

  renameWorkspace(id: string, name: string): void {
    if (this.isPrivateWorkspace(id)) return
    this.deps.workspaces.rename(id, name)
    this.reloadWorkspaces()
    this.schedulePublish()
  }

  updateWorkspace(id: string, patch: { name?: string; color?: string; icon?: string }): void {
    if (this.isPrivateWorkspace(id)) return
    this.deps.workspaces.update(id, patch)
    this.reloadWorkspaces()
    this.schedulePublish()
  }

  moveWorkspace(id: string, direction: -1 | 1): void {
    if (this.isPrivateWorkspace(id)) return
    this.deps.workspaces.move(id, direction)
    this.reloadWorkspaces()
    this.schedulePublish()
  }

  /** Closes the workspace's tabs. The last workspace can never be removed. */
  removeWorkspace(id: string): void {
    const workspace = this.workspaces.find((w) => w.id === id)
    if (!workspace || (!workspace.private && this.workspaces.filter((w) => !w.private).length <= 1)) return

    for (const rec of this.records.filter((r) => r.state.workspaceId === id)) {
      this.deps.permissions.dropTab(rec.state.id)
      if (this.fullscreenId === rec.state.id) {
        this.fullscreenId = null
        this.deps.win.setFullScreen(false)
      }
      rec.view?.destroy()
      this.previews.delete(rec.state.id)
      this.records.splice(this.records.indexOf(rec), 1)
    }
    this.groups = this.groups.filter((g) => g.workspaceId !== id)
    this.activeByWorkspace.delete(id)
    this.splits.delete(id)
    if (workspace.private) this.privateWorkspaces = this.privateWorkspaces.filter((w) => w.id !== id)
    else this.deps.workspaces.remove(id)
    this.reloadWorkspaces()
    this.deps.onWorkspaceRemoved(workspace)

    if (this.workspaceId === id) {
      this.workspaceId = (this.workspaces[0] as Workspace).id
      const tabs = this.workspaceTabs()
      if (tabs.length === 0) this.createTab()
      else if (!this.activeId) this.activeByWorkspace.set(this.workspaceId, (tabs[0] as TabRecord).state.id)
    }
    this.layout()
    this.schedulePublish()
  }

  // ---------- navigation ----------

  navigate(input: string): void {
    const rec = this.active()
    const resolved = rec ? resolveInput(input, this.deps.getSearchTemplate()) : null
    if (rec && resolved) this.loadInTab(rec, resolved.url)
  }

  /** Bookmarks/history/downloads open pages here: reuse a blank tab, otherwise open a new one. */
  openUrl(url: string): void {
    if (!isWebUrl(url)) return
    const rec = this.active()
    if (rec && rec.state.url === '') this.loadInTab(rec, url)
    else this.createTab(url)
  }

  back(): void { this.active()?.view?.goBack() }
  forward(): void { this.active()?.view?.goForward() }
  stop(): void { this.active()?.view?.stop() }

  /**
   * Called after history was deleted: open tabs stop pointing at deleted rows, and "Reopen closed tab" no longer
   * brings back deleted pages (all of them, or only those of one site).
   */
  forgetVisits(host: string | null = null, includeClosedTabs = true): void {
    for (const rec of this.records) {
      rec.visitId = null
      rec.lastVisit = null
    }
    if (!includeClosedTabs) return
    const matches = (url: string): boolean => {
      if (host === null) return true
      try {
        const h = new URL(url).hostname.toLowerCase()
        return h === host || h.endsWith(`.${host}`) || host.endsWith(`.${h}`)
      } catch {
        return false
      }
    }
    for (let i = this.closedTabs.length - 1; i >= 0; i--) if (matches(this.closedTabs[i]?.url ?? '')) this.closedTabs.splice(i, 1)
  }

  /** Reloads the active page without adding the reload to history. */
  reloadQuietly(): void {
    const rec = this.active()
    if (rec) rec.skipNextVisit = true
    this.reload()
  }

  /** The connection came back: reload pages that failed only because the network was down. */
  retryNetworkErrors(): void {
    for (const rec of [...this.records]) {
      const error = rec.state.error
      if (error && isNetworkErrorCode(error.code) && rec.state.workspaceId === this.workspaceId) this.loadInTab(rec, error.url)
    }
  }

  reload(): void {
    const rec = this.active()
    if (!rec) return
    if (rec.state.error) this.loadInTab(rec, rec.state.error.url)
    else rec.view?.reload()
  }

  setBounds(rect: Rect | null): void {
    this.bounds = rect
    this.layout()
  }

  toggleBookmark(): void {
    const rec = this.active()
    if (rec && rec.state.url !== '' && !rec.state.error) this.deps.bookmarks.toggle(rec.state.url, rec.state.title)
  }

  // ---------- keyboard ----------

  /** Returns true if the key was a NEXUS shortcut (the caller then hides it from the page). */
  handleKey(input: KeyInput): boolean {
    if (this.locked) return true
    const action = resolveShortcut(input)
    if (!action) return false
    // Deferred: e.g. "close tab" must not destroy a WebContents from inside its own input event.
    setImmediate(() => this.runAction(action))
    return true
  }

  private runAction(action: ShortcutAction): void {
    switch (action.type) {
      case 'new-tab': this.createTab(); break
      case 'close-tab': if (this.activeId) this.closeTab(this.activeId); break
      case 'reopen-tab': this.reopenClosedTab(); break
      case 'private-workspace': this.openPrivateWorkspace(); break
      case 'focus-address': this.focusAddressBar(); break
      case 'reload': this.reload(); break
      case 'back': this.back(); break
      case 'forward': this.forward(); break
      case 'next-tab': this.cycle(1); break
      case 'prev-tab': this.cycle(-1); break
      case 'select-tab': {
        const tabs = this.workspaceTabs()
        const rec = action.index === -1 ? tabs[tabs.length - 1] : tabs[action.index]
        if (rec) this.setActive(rec.state.id)
        break
      }
      case 'select-workspace': {
        const workspace = this.workspaces[action.index]
        if (workspace) this.selectWorkspace(workspace.id)
        break
      }
      case 'focus-split': this.focusSplit(action.side); break
      case 'toggle-bookmark': this.toggleBookmark(); break
      case 'open-section':
        this.deps.win.webContents.focus()
        this.deps.sendCommand(SECTION_COMMANDS[action.section])
        break
      case 'toggle-sidebar': this.deps.sendCommand('toggle-sidebar'); break
      case 'toggle-ai': this.deps.sendCommand('toggle-ai'); break
      case 'zoom': this.active()?.view?.adjustZoom(action.direction); break
      case 'devtools': {
        const rec = this.active()
        if (rec?.view) rec.view.toggleDevTools()
        else if (!app.isPackaged) this.deps.win.webContents.toggleDevTools()
        break
      }
    }
  }

  private workspaceTabs(): TabRecord[] {
    return this.records.filter((r) => r.state.workspaceId === this.workspaceId)
  }

  private cycle(step: 1 | -1): void {
    const tabs = this.workspaceTabs()
    if (tabs.length < 2) return
    const index = tabs.findIndex((r) => r.state.id === this.activeId)
    const next = tabs[(index + step + tabs.length) % tabs.length]
    if (next) this.setActive(next.state.id)
  }

  private focusAddressBar(): void {
    const wc = this.deps.win.webContents
    if (wc.isDestroyed()) return
    wc.focus()
    this.deps.sendCommand('focus-address')
  }

  // ---------- session ----------

  private restoreSession(): void {
    const saved = this.deps.session.load()
    if (!saved) return
    const restoreAll = this.deps.startupMode() === 'restore'
    const tabs: SavedTab[] = saved.tabs.filter((t) => restoreAll || t.pinned)

    const usedGroups = new Set(tabs.map((t) => t.groupId).filter((g): g is string => g !== null))
    this.groups = saved.groups.filter((g) => usedGroups.has(g.id)).map((g) => ({ ...g }))
    this.groupCounter = this.groups.length

    for (const t of tabs) {
      this.records.push({
        state: {
          ...blankState(t.id, t.workspaceId),
          pinned: t.pinned,
          groupId: t.groupId,
          title: t.title || hostnameOf(t.url) || t.url,
          url: t.url,
          faviconUrl: t.faviconUrl
        },
        view: null, visitId: null, lastVisit: null
      })
    }

    if (saved.activeWorkspaceId && this.workspaces.some((w) => w.id === saved.activeWorkspaceId)) {
      this.workspaceId = saved.activeWorkspaceId
    }
    for (const [ws, tabId] of Object.entries(saved.activeTabByWorkspace)) {
      if (this.records.some((r) => r.state.id === tabId && r.state.workspaceId === ws)) this.activeByWorkspace.set(ws, tabId)
    }
    const first = this.workspaceTabs()[0]
    if (first && !this.activeId) this.activeByWorkspace.set(this.workspaceId, first.state.id)
  }

  private serializeSession(): SavedSession {
    const tabs = this.records
      .filter((r) => r.state.url !== '' && !this.isPrivateWorkspace(r.state.workspaceId))
      .map((r): SavedTab => ({
        id: r.state.id,
        workspaceId: r.state.workspaceId,
        url: r.state.url,
        title: r.state.title,
        faviconUrl: r.state.faviconUrl,
        pinned: r.state.pinned,
        groupId: r.state.groupId
      }))
    const saved = new Set(tabs.map((t) => t.id))
    const usedGroups = new Set(tabs.map((t) => t.groupId).filter((g): g is string => g !== null))
    const activeTabByWorkspace: Record<string, string> = {}
    for (const [ws, id] of this.activeByWorkspace) if (saved.has(id)) activeTabByWorkspace[ws] = id
    return {
      version: 1,
      activeWorkspaceId: this.isPrivateWorkspace(this.workspaceId) ? (this.workspaces.find((w) => !w.private)?.id ?? this.workspaceId) : this.workspaceId,
      activeTabByWorkspace,
      tabs,
      groups: this.groups.filter((g) => usedGroups.has(g.id)).map((g) => ({ ...g }))
    }
  }

  private saveSessionNow(): void {
    try {
      const session = this.serializeSession()
      const json = JSON.stringify(session)
      if (json === this.lastSaved) return
      this.lastSaved = json
      this.deps.session.save(session)
    } catch (error) {
      console.error('Could not save the session:', error)
    }
  }

  private scheduleSessionSave(): void {
    if (this.saveTimer) return
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null
      this.saveSessionNow()
    }, 800)
  }

  /** Write the session immediately (called when NEXUS quits). */
  flushSession(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
    this.saveSessionNow()
  }

  // ---------- internals ----------

  private find(id: string | null): TabRecord | undefined {
    return id ? this.records.find((r) => r.state.id === id) : undefined
  }

  private active(): TabRecord | undefined {
    return this.find(this.activeId)
  }

  private loadInTab(rec: TabRecord, url: string): void {
    if (!isWebUrl(url)) return
    rec.state.error = null
    rec.state.url = url
    rec.state.title = hostnameOf(url) ?? url
    rec.state.faviconUrl = null
    rec.state.isLoading = true
    const view = this.ensureView(rec)
    void view.loadUrl(url)
    this.layout()
    this.schedulePublish()
    if (rec.state.id === this.activeId) view.focus()
  }

  /** Restored tabs have an address but no page yet: load them the first time they are shown. */
  private ensureLoaded(rec: TabRecord | undefined): void {
    if (!rec || rec.view || rec.state.url === '' || !isWebUrl(rec.state.url)) return
    rec.state.isLoading = true
    const view = this.ensureView(rec)
    void view.loadUrl(rec.state.url)
    if (rec.state.id === this.activeId && this.bounds) view.focus()
  }

  private ensureView(rec: TabRecord): EngineView {
    if (rec.view) return rec.view
    const id = rec.state.id
    const workspace = this.workspaces.find((w) => w.id === rec.state.workspaceId) ?? (this.workspaces[0] as Workspace)
    const events: EngineViewEvents = {
      onTitleChanged: (title) => {
        this.update(id, (s) => { if (title) s.title = title })
        const r = this.find(id)
        if (title && r?.visitId != null) this.deps.history.updateTitle(r.visitId, title, r.lastVisit?.url)
      },
      onFaviconChanged: (faviconUrl) => this.update(id, (s) => { s.faviconUrl = faviconUrl }),
      onLoadingChanged: (isLoading) => this.update(id, (s) => { s.isLoading = isLoading }),
      onUrlChanged: (url, isInPage) => {
        if (url.startsWith('chrome-error://')) return // keep showing the URL that failed
        this.update(id, (s) => {
          s.url = url
          if (!isInPage) s.error = null
        })
        const r = this.find(id)
        if (r) this.recordVisit(r, url, isInPage)
        if (!isInPage) {
          this.deps.permissions.dropTab(id)
          this.layout()
        }
      },
      onLoadFailed: (error) => this.fail(id, error),
      onCrashed: (reason) => this.fail(id, { code: -1000, description: `RENDER_PROCESS_GONE (${reason})`, url: this.find(id)?.state.url ?? '' }),
      onOpenUrlRequested: (url) => {
        // Links that open a new tab land next to the page that opened them (and in its group).
        const opener = this.find(id)
        if (isWebUrl(url) && opener && this.workspaceId === opener.state.workspaceId) {
          this.createTab(url, { afterId: id, groupId: opener.state.groupId })
        }
      },
      onFullscreenChanged: (on) => this.setFullscreen(id, on),
      onKeyDown: (input) => this.handleKey(input),
      onSwipe: (direction) => {
        const { enabled, reverse } = this.deps.swipe()
        if (!enabled || this.activeId !== id) return
        const back = (direction === 'start') !== reverse
        if (back) this.back()
        else this.forward()
      },
      onUserActivated: () => {
        const split = this.currentSplit()
        if (split && (split.leftTabId === id || split.rightTabId === id)) this.setActive(id)
      },
      onAiRequested: () => {
        // In split view the assistant reads the active tab, so make the pane that was clicked the active one.
        const split = this.currentSplit()
        if (split && (split.leftTabId === id || split.rightTabId === id)) this.setActive(id)
        this.deps.sendCommand('ai-explain-selection')
      }
    }
    rec.view = this.deps.engine.createView({ id, partition: this.deps.partitionFor(workspace) }, events)
    return rec.view
  }

  private recordVisit(rec: TabRecord, url: string, isInPage: boolean): void {
    if (rec.skipNextVisit) {
      rec.skipNextVisit = false
      return
    }
    if (!this.deps.history.shouldRecord() || !isWebUrl(url) || this.isPrivateWorkspace(rec.state.workspaceId)) return
    const now = Date.now()
    // Redirects, reloads and double events for the same page within a few seconds count once.
    if (rec.lastVisit && rec.lastVisit.url === url && now - rec.lastVisit.at < 5000) return
    // A full navigation's real title arrives later; for in-page navigations use what we have.
    const id = this.deps.history.record(url, isInPage ? rec.state.title : '')
    rec.visitId = id >= 0 ? id : null
    rec.lastVisit = { url, at: now }
  }

  private fail(id: string, error: LoadError): void {
    this.update(id, (s) => {
      s.error = error
      s.url = error.url || s.url
      s.isLoading = false
      s.title = hostnameOf(s.url) ?? 'Page not loaded'
    })
    this.layout() // hides the page view so the interface can show the error page
  }

  private setFullscreen(id: string, on: boolean): void {
    if (on) this.fullscreenId = id
    else if (this.fullscreenId === id) this.fullscreenId = null
    this.deps.win.setFullScreen(this.fullscreenId !== null)
    this.layout()
  }

  private update(id: string, change: (state: TabState) => void): void {
    const rec = this.find(id)
    if (!rec) return
    change(rec.state)
    if (rec.view) Object.assign(rec.state, rec.view.getNavigationState())
    this.schedulePublish()
  }

  /** Where (if anywhere) a tab's page should be drawn right now. */
  private rectFor(rec: TabRecord, split: SplitState | null): Rect | null {
    const id = rec.state.id
    const isActive = id === this.activeId
    if (this.fullscreenId !== null) return isActive && this.fullscreenId === id ? this.fullscreenBounds() : null
    if (!this.bounds) return null
    if (split) {
      if (this.splitDragging) return null
      const { left, right } = splitRects(this.bounds, split.ratio)
      if (id === split.leftTabId) return left
      if (id === split.rightTabId) return right
      return null
    }
    return isActive ? this.bounds : null
  }

  /** Show the right pages in the right places. */
  /** While the app is locked every page is hidden, and keys do nothing. */
  private locked = false
  setLocked(locked: boolean): void {
    this.locked = locked
    this.layout()
  }

  private layout(): void {
    const split = this.currentSplit()
    if (split) {
      this.ensureLoaded(this.find(split.leftTabId))
      this.ensureLoaded(this.find(split.rightTabId))
    } else {
      this.ensureLoaded(this.active())
    }
    for (const rec of this.records) {
      const view = rec.view
      if (!view) continue
      const rect = this.rectFor(rec, split)
      if (rect && !rec.state.error && !this.locked) {
        view.setBounds(rect)
        view.setVisible(true)
      } else {
        view.setVisible(false)
      }
    }
  }

  private fullscreenBounds(): Rect {
    const [width, height] = this.deps.win.getContentSize()
    return { x: 0, y: 0, width: width ?? 0, height: height ?? 0 }
  }

  /** Coalesce bursts of events (title + favicon + loading ...) into one message. */
  private blockTimer: ReturnType<typeof setTimeout> | null = null

  /** Pulls the blocked-ads counters into the tab state, at most about twice a second. */
  refreshBlockCounts(): void {
    if (this.blockTimer) return
    this.blockTimer = setTimeout(() => {
      this.blockTimer = null
      let changed = false
      for (const rec of this.records) {
        const count = rec.view?.getBlockedCount() ?? 0
        if (rec.state.blocked !== count) {
          rec.state.blocked = count
          changed = true
        }
      }
      if (changed) this.schedulePublish()
    }, 400)
  }

  private schedulePublish(): void {
    this.scheduleSessionSave()
    if (this.publishQueued) return
    this.publishQueued = true
    queueMicrotask(() => {
      this.publishQueued = false
      this.deps.publish(this.snapshot())
    })
  }
}
