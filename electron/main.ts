import { join } from 'node:path'
import { app, BrowserWindow, dialog, Menu } from 'electron'
import { createRepos, openDatabase } from '../database'
import { createAiService } from './ai'
import { createBrowserCore } from './browser'
import { createMainWindow } from './browser/mainWindow'
import { registerAllIpc } from './ipc'
import { applySessionSecurity } from './security/session'
import { DownloadManager } from './services/downloadManager'
import { ExtensionManager } from './services/extensionManager'
import { SettingsStore } from './services/settingsStore'
import { AppLock } from './services/appLock'
import { NetworkMonitor } from './services/network'
import { UpdateService } from './services/updater'
import { WallpaperService, registerWallpaperScheme } from './services/wallpaper'

let mainWindow: BrowserWindow | null = null
const HISTORY_RETENTION_MS = 180 * 24 * 3_600_000

registerWallpaperScheme()

// Never let a second NEXUS instance fight over the same profile data.
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.focus()
  })

  // Safety net for every WebContents NEXUS ever creates (including extension pages): no <webview>, no native
  // pop-up windows. The interface and tab views then set their own, more specific rules on top of this.
  app.on('web-contents-created', (_event, contents) => {
    contents.on('will-attach-webview', (e) => e.preventDefault())
    contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  })

  // Touchpad swipe back/forward is handled by NEXUS itself (shared/swipe.ts); Chromium's own version is left off so the two cannot both fire.

  app.whenReady().then(() => {
    app.setAppUserModelId('com.nexus.browser')
    // NEXUS draws its own UI; the default menu would add unwanted shortcuts (reload, zoom, close window).
    Menu.setApplicationMenu(null)
    applySessionSecurity()

    let db
    try {
      db = openDatabase(join(app.getPath('userData'), 'nexus.db'))
    } catch (error) {
      dialog.showErrorBox('NEXUS cannot start', `The browser database could not be opened.\n\n${error instanceof Error ? error.message : String(error)}`)
      app.quit()
      return
    }
    const repos = createRepos(db)
    repos.workspaces.ensureDefault()
    repos.downloads.markInterrupted()
    repos.history.prune(Date.now() - HISTORY_RETENTION_MS)

    const settings = new SettingsStore()
    const wallpaper = new WallpaperService()
    wallpaper.registerProtocol()
    const downloads = new DownloadManager(repos.downloads, settings)
    const extensions = new ExtensionManager(repos.extensions)

    const win = createMainWindow()
    mainWindow = win
    win.on('closed', () => (mainWindow = null))

    const core = createBrowserCore(win, { repos, settings, downloads, extensions })
    const ai = createAiService(win, core, settings, repos)
    const updates = new UpdateService(win)
    const network = new NetworkMonitor(win, () => core.tabs.retryNetworkErrors())
    const lock = new AppLock(win, () => settings.get().browser.lock, (locked) => core.tabs.setLocked(locked))
    const previousOnChange = settings.onChange
    settings.onChange = () => {
      previousOnChange?.()
      void lock.settingsChanged()
    }
    registerAllIpc(core, { win, settings, wallpaper }, { win, repos, downloads, extensions }, ai, updates, network, lock)
    updates.start()
    network.start()
    lock.start()

    core.privacy.refresh() // first run: cookie and request rules are attached per session as they appear; this applies DNS

    let clearing = false
    let cleared = false
    app.on('before-quit', (event) => {
      if (clearing) return event.preventDefault()
      ai.cancel() // stop any answer being written
      core.tabs.flushSession() // remember open tabs
      settings.flush()
      if (settings.get().browser.privacy.clearOnExit && !cleared) {
        // "Clear everything when NEXUS closes": wait for the deletion, then quit for real.
        event.preventDefault()
        clearing = true
        core.privacy
          .clearAll(core.tabs.partitions())
          .catch((error) => console.error('Clear on exit failed:', error))
          .finally(() => {
            cleared = true
            clearing = false
            app.quit()
          })
        return
      }
      db.close()
    })
  })

  app.on('window-all-closed', () => app.quit())
}
