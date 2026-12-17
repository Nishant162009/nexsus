import { nativeTheme, type BrowserWindow } from 'electron'
import { IPC } from '../../shared/ipc'
import { THEME_MODES } from '../../shared/settings'
import { handleSecure } from '../security/ipcGuard'
import type { SettingsStore } from '../services/settingsStore'
import type { WallpaperService } from '../services/wallpaper'
import { asOneOf } from './validate'

const HEX = /^#[0-9a-f]{6}$/i
const MAX_SETTINGS_BYTES = 2_000_000

function asHex(value: unknown): string {
  if (typeof value !== 'string' || !HEX.test(value)) throw new Error('Invalid colour')
  return value
}

export interface AppearanceServices {
  win: BrowserWindow
  settings: SettingsStore
  wallpaper: WallpaperService
}

export function registerAppearanceIpc({ win, settings, wallpaper }: AppearanceServices): void {
  handleSecure(IPC.settings.get, () => settings.get())

  handleSecure(IPC.settings.set, (_e, value: unknown) => {
    let size = 0
    try {
      size = JSON.stringify(value ?? null).length
    } catch {
      throw new Error('Invalid settings')
    }
    if (size > MAX_SETTINGS_BYTES) throw new Error('Settings too large')
    settings.set(value)
  })

  handleSecure(IPC.wallpaper.get, () => wallpaper.get())
  handleSecure(IPC.wallpaper.pick, () => wallpaper.pick(win))
  handleSecure(IPC.wallpaper.clear, () => wallpaper.clear())

  handleSecure(IPC.windowControls.minimize, () => win.minimize())
  handleSecure(IPC.windowControls.toggleMaximize, () => (win.isMaximized() ? win.unmaximize() : win.maximize()))
  handleSecure(IPC.windowControls.close, () => win.close())
  handleSecure(IPC.windowControls.isMaximized, () => win.isMaximized())
  const sendMaximized = (): void => {
    if (!win.isDestroyed() && !win.webContents.isDestroyed()) win.webContents.send(IPC.windowControls.maximizedChanged, win.isMaximized())
  }
  win.on('maximize', sendMaximized)
  win.on('unmaximize', sendMaximized)

  handleSecure(IPC.appearance.setChromeColors, (_e, background: unknown, symbol: unknown) => {
    const bg = asHex(background)
    asHex(symbol) // validated, though the window has no native caption to colour any more
    if (win.isDestroyed()) return
    win.setBackgroundColor(bg)
  })

  handleSecure(IPC.appearance.setThemeSource, (_e, mode: unknown) => {
    nativeTheme.themeSource = asOneOf(mode, THEME_MODES)
  })
}
