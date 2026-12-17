import { net, type BrowserWindow } from 'electron'
import { IPC } from '../../shared/ipc'

/** Watches whether the computer is online and tells the interface and the tab manager when that changes. */
export class NetworkMonitor {
  online = true
  private timer: NodeJS.Timeout | null = null

  constructor(private readonly win: BrowserWindow, private readonly onBackOnline: () => void) {
    this.online = this.read()
  }

  start(): void {
    this.timer = setInterval(() => {
      const now = this.read()
      if (now === this.online) return
      this.online = now
      if (!this.win.isDestroyed() && !this.win.webContents.isDestroyed()) this.win.webContents.send(IPC.network.changed, now)
      if (now) setTimeout(this.onBackOnline, 1500) // let the connection settle before reloading pages
    }, 2000)
    this.timer.unref()
  }

  private read(): boolean {
    try {
      return net.isOnline()
    } catch {
      return true
    }
  }
}
