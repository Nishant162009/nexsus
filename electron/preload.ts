import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, type NexusApi } from '../shared/ipc'
import type { AiEvent } from '../shared/ai'
import type { LockState } from '../shared/lock'
import type { UpdateState } from '../shared/updates'
import type { BookmarksData, DownloadItemState } from '../shared/library'
import type { BrowserSnapshot, UiCommand } from '../shared/tabs'

/**
 * The ONLY bridge between the interface and the main process.
 * Expose narrow, typed functions - never ipcRenderer itself, never raw channel names.
 */
const api: NexusApi = {
  windowControls: {
    minimize: () => ipcRenderer.invoke(IPC.windowControls.minimize),
    toggleMaximize: () => ipcRenderer.invoke(IPC.windowControls.toggleMaximize),
    close: () => ipcRenderer.invoke(IPC.windowControls.close),
    isMaximized: () => ipcRenderer.invoke(IPC.windowControls.isMaximized),
    onMaximizedChanged: (callback) => {
      const handler = (_event: IpcRendererEvent, maximized: boolean): void => callback(maximized)
      ipcRenderer.on(IPC.windowControls.maximizedChanged, handler)
      return () => ipcRenderer.removeListener(IPC.windowControls.maximizedChanged, handler)
    }
  },
  lock: {
    getState: () => ipcRenderer.invoke(IPC.lock.getState),
    unlock: () => ipcRenderer.invoke(IPC.lock.unlock),
    lockNow: () => ipcRenderer.invoke(IPC.lock.lockNow),
    onChanged: (callback) => {
      const handler = (_event: IpcRendererEvent, state: LockState): void => callback(state)
      ipcRenderer.on(IPC.lock.changed, handler)
      return () => ipcRenderer.removeListener(IPC.lock.changed, handler)
    }
  },
  network: {
    isOnline: () => ipcRenderer.invoke(IPC.network.getState),
    onChanged: (callback) => {
      const handler = (_event: IpcRendererEvent, online: boolean): void => callback(online)
      ipcRenderer.on(IPC.network.changed, handler)
      return () => ipcRenderer.removeListener(IPC.network.changed, handler)
    }
  },
  updates: {
    getState: () => ipcRenderer.invoke(IPC.updates.getState),
    check: () => ipcRenderer.invoke(IPC.updates.check),
    download: () => ipcRenderer.invoke(IPC.updates.download),
    install: () => ipcRenderer.invoke(IPC.updates.install),
    onChanged: (callback) => {
      const handler = (_event: IpcRendererEvent, state: UpdateState): void => callback(state)
      ipcRenderer.on(IPC.updates.changed, handler)
      return () => ipcRenderer.removeListener(IPC.updates.changed, handler)
    }
  },
  externalBrowsers: {
    list: () => ipcRenderer.invoke(IPC.externalBrowsers.list),
    open: (id) => ipcRenderer.invoke(IPC.externalBrowsers.open, id)
  },
  app: {
    getInfo: () => ipcRenderer.invoke(IPC.app.getInfo)
  },
  settings: {
    get: () => ipcRenderer.invoke(IPC.settings.get),
    set: (settings) => ipcRenderer.invoke(IPC.settings.set, settings)
  },
  wallpaper: {
    get: () => ipcRenderer.invoke(IPC.wallpaper.get),
    pick: () => ipcRenderer.invoke(IPC.wallpaper.pick),
    clear: () => ipcRenderer.invoke(IPC.wallpaper.clear)
  },
  appearance: {
    setChromeColors: (background, symbol) => ipcRenderer.invoke(IPC.appearance.setChromeColors, background, symbol),
    setThemeSource: (mode) => ipcRenderer.invoke(IPC.appearance.setThemeSource, mode)
  },
  browser: {
    getState: () => ipcRenderer.invoke(IPC.browser.getState),
    openUrl: (url) => ipcRenderer.invoke(IPC.browser.openUrl, url),
    openPrivateWorkspace: () => ipcRenderer.invoke(IPC.browser.openPrivateWorkspace),
    createWorkspace: (name, isolated) => ipcRenderer.invoke(IPC.browser.createWorkspace, name, isolated),
    renameWorkspace: (id, name) => ipcRenderer.invoke(IPC.browser.renameWorkspace, id, name),
    updateWorkspace: (id, patch) => ipcRenderer.invoke(IPC.browser.updateWorkspace, id, patch),
    moveWorkspace: (id, direction) => ipcRenderer.invoke(IPC.browser.moveWorkspace, id, direction),
    removeWorkspace: (id) => ipcRenderer.invoke(IPC.browser.removeWorkspace, id),
    selectWorkspace: (id) => ipcRenderer.invoke(IPC.browser.selectWorkspace, id),
    showTabMenu: (tabId) => ipcRenderer.invoke(IPC.browser.showTabMenu, tabId),
    showGroupMenu: (groupId) => ipcRenderer.invoke(IPC.browser.showGroupMenu, groupId),
    renameGroup: (groupId, name) => ipcRenderer.invoke(IPC.browser.renameGroup, groupId, name),
    toggleGroup: (groupId) => ipcRenderer.invoke(IPC.browser.toggleGroup, groupId),
    startSplit: () => ipcRenderer.invoke(IPC.browser.startSplit),
    closeSplit: () => ipcRenderer.invoke(IPC.browser.closeSplit),
    setSplitRatio: (ratio) => ipcRenderer.invoke(IPC.browser.setSplitRatio, ratio),
    setSplitDragging: (dragging) => ipcRenderer.invoke(IPC.browser.setSplitDragging, dragging),
    getTabPreview: (tabId) => ipcRenderer.invoke(IPC.browser.getTabPreview, tabId),
    onGroupRenameRequested: (callback) => {
      const handler = (_event: IpcRendererEvent, groupId: string): void => callback(groupId)
      ipcRenderer.on(IPC.browser.groupRenameRequested, handler)
      return () => ipcRenderer.removeListener(IPC.browser.groupRenameRequested, handler)
    },
    newTab: () => ipcRenderer.invoke(IPC.browser.newTab),
    closeTab: (tabId) => ipcRenderer.invoke(IPC.browser.closeTab, tabId),
    activateTab: (tabId) => ipcRenderer.invoke(IPC.browser.activateTab, tabId),
    navigate: (input) => ipcRenderer.invoke(IPC.browser.navigate, input),
    back: () => ipcRenderer.invoke(IPC.browser.back),
    forward: () => ipcRenderer.invoke(IPC.browser.forward),
    reload: () => ipcRenderer.invoke(IPC.browser.reload),
    stop: () => ipcRenderer.invoke(IPC.browser.stop),
    setBounds: (rect) => ipcRenderer.invoke(IPC.browser.setBounds, rect),
    resolvePermission: (promptId, allow) => ipcRenderer.invoke(IPC.browser.resolvePermission, promptId, allow),
    onStateChanged: (callback) => {
      const handler = (_event: IpcRendererEvent, snapshot: BrowserSnapshot): void => callback(snapshot)
      ipcRenderer.on(IPC.browser.stateChanged, handler)
      return () => ipcRenderer.removeListener(IPC.browser.stateChanged, handler)
    },
    onCommand: (callback) => {
      const handler = (_event: IpcRendererEvent, command: UiCommand): void => callback(command)
      ipcRenderer.on(IPC.browser.command, handler)
      return () => ipcRenderer.removeListener(IPC.browser.command, handler)
    }
  },
  bookmarks: {
    get: () => ipcRenderer.invoke(IPC.bookmarks.get),
    toggleCurrent: () => ipcRenderer.invoke(IPC.bookmarks.toggleCurrent),
    remove: (id) => ipcRenderer.invoke(IPC.bookmarks.remove, id),
    update: (id, patch) => ipcRenderer.invoke(IPC.bookmarks.update, id, patch),
    createFolder: (name) => ipcRenderer.invoke(IPC.bookmarks.createFolder, name),
    renameFolder: (id, name) => ipcRenderer.invoke(IPC.bookmarks.renameFolder, id, name),
    removeFolder: (id) => ipcRenderer.invoke(IPC.bookmarks.removeFolder, id),
    onChanged: (callback) => {
      const handler = (_event: IpcRendererEvent, data: BookmarksData): void => callback(data)
      ipcRenderer.on(IPC.bookmarks.changed, handler)
      return () => ipcRenderer.removeListener(IPC.bookmarks.changed, handler)
    }
  },
  history: {
    query: (query) => ipcRenderer.invoke(IPC.history.query, query),
    remove: (id) => ipcRenderer.invoke(IPC.history.remove, id),
    clear: (range) => ipcRenderer.invoke(IPC.history.clear, range),
    top: (limit) => ipcRenderer.invoke(IPC.history.top, limit),
    recent: (limit) => ipcRenderer.invoke(IPC.history.recent, limit)
  },
  downloads: {
    get: () => ipcRenderer.invoke(IPC.downloads.get),
    pause: (id) => ipcRenderer.invoke(IPC.downloads.pause, id),
    resume: (id) => ipcRenderer.invoke(IPC.downloads.resume, id),
    cancel: (id) => ipcRenderer.invoke(IPC.downloads.cancel, id),
    open: (id, confirmedRisky) => ipcRenderer.invoke(IPC.downloads.open, id, confirmedRisky),
    showInFolder: (id) => ipcRenderer.invoke(IPC.downloads.showInFolder, id),
    remove: (id) => ipcRenderer.invoke(IPC.downloads.remove, id),
    clearFinished: () => ipcRenderer.invoke(IPC.downloads.clearFinished),
    chooseFolder: () => ipcRenderer.invoke(IPC.downloads.chooseFolder),
    onChanged: (callback) => {
      const handler = (_event: IpcRendererEvent, items: DownloadItemState[]): void => callback(items)
      ipcRenderer.on(IPC.downloads.changed, handler)
      return () => ipcRenderer.removeListener(IPC.downloads.changed, handler)
    }
  },
  data: {
    clearSiteData: () => ipcRenderer.invoke(IPC.data.clearSiteData),
    forgetSite: () => ipcRenderer.invoke(IPC.data.forgetSite)
  },
  extensions: {
    list: () => ipcRenderer.invoke(IPC.extensions.list),
    pick: () => ipcRenderer.invoke(IPC.extensions.pick),
    add: (token) => ipcRenderer.invoke(IPC.extensions.add, token),
    remove: (id) => ipcRenderer.invoke(IPC.extensions.remove, id)
  },
  ai: {
    getStatus: () => ipcRenderer.invoke(IPC.ai.getStatus),
    send: (request) => ipcRenderer.invoke(IPC.ai.send, request),
    cancel: (requestId) => ipcRenderer.invoke(IPC.ai.cancel, requestId),
    getHistory: () => ipcRenderer.invoke(IPC.ai.getHistory),
    clearHistory: () => ipcRenderer.invoke(IPC.ai.clearHistory),
    onEvent: (callback) => {
      const handler = (_event: IpcRendererEvent, event: AiEvent): void => callback(event)
      ipcRenderer.on(IPC.ai.event, handler)
      return () => ipcRenderer.removeListener(IPC.ai.event, handler)
    }
  }
}

contextBridge.exposeInMainWorld('nexus', api)
