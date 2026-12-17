import { app } from 'electron'
import { IPC, type AppInfo } from '../../shared/ipc'
import { handleSecure } from '../security/ipcGuard'

export function registerAppIpc(): void {
  handleSecure(IPC.app.getInfo, (): AppInfo => ({
    name: app.getName(),
    version: app.getVersion(),
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch
  }))
}
