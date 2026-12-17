import { session, type BrowserWindow } from 'electron'
import type { Repos } from '../../database'
import { IPC } from '../../shared/ipc'
import { getSearchTemplate } from '../../shared/search'
import { sanitizeSession } from '../../shared/session'
import type { Workspace } from '../../shared/tabs'
import type { DownloadManager } from '../services/downloadManager'
import type { ExtensionManager } from '../services/extensionManager'
import type { SettingsStore } from '../services/settingsStore'
import { ChromiumEngine } from './engine/ChromiumEngine'
import { PermissionManager } from './PermissionManager'
import { PrivacyManager } from '../security/privacy'
import { toKeyInput } from './shortcuts'
import { TabManager } from './TabManager'

/** Workspaces without "separate logins" share this persistent profile. */
export const SHARED_PARTITION = 'persist:nexus-default'

/** Private workspaces use a partition without "persist:", so Chromium keeps it in memory only. */
export const partitionFor = (workspace: Workspace): string =>
  workspace.private ? `private-${workspace.id}` : workspace.isolated ? `persist:ws-${workspace.id}` : SHARED_PARTITION

export interface BrowserCore {
  win: BrowserWindow
  tabs: TabManager
  permissions: PermissionManager
  privacy: PrivacyManager
  /** Push the current bookmark list to the interface. */
  publishBookmarks: () => void
  /** Cookies and cache of every workspace session. */
  clearSiteData: () => Promise<void>
}

export interface CoreServices {
  repos: Repos
  settings: SettingsStore
  downloads: DownloadManager
  extensions: ExtensionManager
}

export function createBrowserCore(win: BrowserWindow, { repos, settings, downloads, extensions }: CoreServices): BrowserCore {
  const send = (channel: string, payload: unknown): void => {
    if (!win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send(channel, payload)
  }
  const publishBookmarks = (): void => send(IPC.bookmarks.changed, repos.bookmarks.list())
  downloads.onChange = (items) => send(IPC.downloads.changed, items)

  const permissions = new PermissionManager()
  const privacy = new PrivacyManager(settings, repos, () => downloads.clearFinished())
  settings.onChange = () => privacy.refresh()
  const engine = new ChromiumEngine(
    win,
    permissions,
    (ses, partition) => {
      downloads.attach(ses, !partition.startsWith('persist:'))
      extensions.attach(ses)
      privacy.attach(ses)
    },
    { count: (id) => privacy.blockedCount(id), forget: (id) => privacy.forgetPage(id) }
  )

  const guard = <T>(fallback: T, fn: () => T): T => {
    try {
      return fn()
    } catch (error) {
      console.error('Database error:', error)
      return fallback
    }
  }

  const tabs = new TabManager({
    win,
    engine,
    permissions,
    workspaces: repos.workspaces,
    partitionFor,
    getSearchTemplate: () => getSearchTemplate(settings.get().browser.search),
    history: {
      shouldRecord: () => settings.get().browser.saveHistory,
      record: (url, title) => guard(-1, () => repos.history.record(url, title)),
      updateTitle: (id, title, url) => guard(undefined, () => repos.history.updateTitle(id, title, url))
    },
    bookmarks: {
      toggle: (url, title) => {
        guard(undefined, () => {
          const existing = repos.bookmarks.findByUrl(url)
          if (existing) repos.bookmarks.remove(existing.id)
          else repos.bookmarks.add(url, title)
        })
        publishBookmarks()
      }
    },
    onWorkspaceRemoved: (workspace) => {
      if (!workspace.isolated) return
      const ses = session.fromPartition(partitionFor(workspace))
      void ses.clearStorageData()
      void ses.clearCache()
    },
    session: {
      load: () =>
        guard(null, () => {
          const raw = repos.kv.get('session')
          return raw ? sanitizeSession(JSON.parse(raw), repos.workspaces.list().map((w) => w.id)) : null
        }),
      save: (session) => guard<void>(undefined, () => repos.kv.set('session', JSON.stringify(session)))
    },
    startupMode: () => settings.get().browser.startup,
    swipe: () => settings.get().browser.swipe,
    requestGroupRename: (groupId) => send(IPC.browser.groupRenameRequested, groupId),
    publish: (snapshot) => send(IPC.browser.stateChanged, snapshot),
    sendCommand: (command) => send(IPC.browser.command, command)
  })

  // Shortcuts must also work while the NEXUS interface itself (not a page) has focus.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && tabs.handleKey(toKeyInput(input))) event.preventDefault()
  })

  // Touchpad / mouse navigation gestures. Windows reports the browser Back/Forward mouse buttons and
  // touchpad swipe gestures as app commands; macOS reports a two-finger swipe as 'swipe'.
  win.on('app-command', (_event, command) => {
    if (command === 'browser-backward') tabs.back()
    else if (command === 'browser-forward') tabs.forward()
  })
  win.on('swipe', (_event, direction) => {
    if (direction === 'left') tabs.back()
    else if (direction === 'right') tabs.forward()
  })

  const clearSiteData = async (): Promise<void> => {
    for (const partition of tabs.partitions()) {
      const ses = session.fromPartition(partition)
      await ses.clearStorageData()
      await ses.clearCache()
    }
  }

  privacy.onBlocked = () => tabs.refreshBlockCounts()

  return { win, tabs, permissions, privacy, publishBookmarks, clearSiteData }
}
