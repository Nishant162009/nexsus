import { BrowserWindow } from 'electron'
import { join } from 'node:path'
import { getRendererEntryUrl, hardenInterfaceContents } from '../security/navigation'

const BG = '#0a0a0c'

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    show: false,
    backgroundColor: BG,
    title: 'NEXUS',
    // No native caption: NEXUS draws its own minimise / maximise / close buttons so they follow the theme.
    frame: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false
    }
  })

  hardenInterfaceContents(win.webContents)
  // The interface must never be zoomed: page bounds are measured in CSS px and must equal window DIPs.
  void win.webContents.setVisualZoomLevelLimits(1, 1).catch(() => undefined)
  win.once('ready-to-show', () => win.show())

  const entry = getRendererEntryUrl()
  if (entry.startsWith('http')) void win.loadURL(entry)
  else void win.loadFile(join(__dirname, '../renderer/index.html'))

  return win
}
