import { app, net, type BrowserWindow } from 'electron'
import { autoUpdater } from 'electron-updater'
import { friendlyUpdateError, initialUpdateState, NO_UPDATE_CONFIG_MESSAGE, type UpdateState, type UpdateStatus } from '../../shared/updates'
import { IPC } from '../../shared/ipc'

const CHECK_EVERY_MS = 6 * 3_600_000
const CHECK_TIMEOUT_MS = 60_000

/** Rejects if `work` has not settled in time, so a hung request can never leave the updater stuck on "checking". */
function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('update check timeout')), ms)
    work.then(
      (value) => { clearTimeout(timer); resolve(value) },
      (error: unknown) => { clearTimeout(timer); reject(error) }
    )
  })
}

/**
 * Checks GitHub Releases for a newer NEXUS. Nothing is downloaded until the person says so, and the
 * restart is also their choice. Only works in the installed app (npm run dev has nothing to update).
 */
export class UpdateService {
  private state: UpdateState
  private timer: NodeJS.Timeout | null = null

  constructor(private readonly win: BrowserWindow) {
    this.state = initialUpdateState(app.isPackaged)
    if (!app.isPackaged) return
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true // a downloaded update is applied the next time NEXUS closes
    autoUpdater.allowPrerelease = false
    autoUpdater.allowDowngrade = false

    autoUpdater.on('checking-for-update', () => this.set({ status: 'checking', error: null }))
    autoUpdater.on('update-available', (info) => this.set({ status: 'available', version: info.version, checkedAt: Date.now() }))
    autoUpdater.on('update-not-available', () => this.set({ status: 'up-to-date', version: null, checkedAt: Date.now() }))
    autoUpdater.on('download-progress', (p) => this.set({ status: 'downloading', percent: Math.round(p.percent) }))
    autoUpdater.on('update-downloaded', (info) => this.set({ status: 'ready', version: info.version, percent: 100 }))
    autoUpdater.on('error', (error) => {
      console.error('Updater error:', error)
      this.set({ status: 'error', error: friendlyUpdateError(String(error?.message ?? error)), checkedAt: Date.now() })
    })
  }

  start(): void {
    if (!app.isPackaged) return
    setTimeout(() => void this.check(), 15_000) // not while the window is still opening
    this.timer = setInterval(() => void this.check(), CHECK_EVERY_MS)
    this.timer.unref()
  }

  getState(): UpdateState {
    return this.state
  }

  /** A method call (not a property read), so TypeScript does not assume the status is unchanged across an await. */
  private is(status: UpdateStatus): boolean {
    return this.state.status === status
  }

  /**
   * `manual` is true when the person pressed "Check now". Background checks stay quiet when offline,
   * but a manual check always tries and always ends in a visible result (never a silent no-op).
   */
  async check(manual = false): Promise<void> {
    if (!app.isPackaged) return
    const status = this.state.status
    if (status === 'checking' || status === 'downloading' || status === 'ready') return
    // net.isOnline() is wrong on some Windows setups (VPNs, virtual adapters), so it only gates background checks.
    if (!manual && !net.isOnline()) return
    this.set({ status: 'checking', error: null })
    try {
      const result = await withTimeout(autoUpdater.checkForUpdates(), CHECK_TIMEOUT_MS)
      // null = electron-updater is inactive in this build (no update config) and fired no event at all.
      if (result === null && this.is('checking')) this.fail(NO_UPDATE_CONFIG_MESSAGE)
    } catch (error) {
      // Normally the 'error' event has already reported it; this covers timeouts and anything thrown before an event.
      if (this.is('checking')) this.fail(friendlyUpdateError(String((error as Error)?.message ?? error)))
    }
  }

  async download(): Promise<void> {
    if (!this.is('available')) return
    this.set({ status: 'downloading', percent: 0 })
    try {
      await autoUpdater.downloadUpdate()
    } catch (error) {
      if (this.is('downloading')) this.fail(friendlyUpdateError(String((error as Error)?.message ?? error)))
    }
  }

  install(): void {
    if (this.state.status !== 'ready') return
    autoUpdater.quitAndInstall(false, true)
  }

  private fail(message: string): void {
    this.set({ status: 'error', error: message, checkedAt: Date.now() })
  }

  private set(patch: Partial<UpdateState>): void {
    this.state = { ...this.state, ...patch }
    if (!this.win.isDestroyed() && !this.win.webContents.isDestroyed()) this.win.webContents.send(IPC.updates.changed, this.state)
  }
}
