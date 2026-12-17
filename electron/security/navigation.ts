import { app, shell, type WebContents } from 'electron'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

/** URL of the NEXUS interface itself (dev server or packaged file). */
export function getRendererEntryUrl(): string {
  const dev = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && dev) return dev
  return pathToFileURL(join(__dirname, '../renderer/index.html')).href
}

/** True only for the NEXUS interface. Website content is never "trusted". */
export function isTrustedAppUrl(raw: string): boolean {
  try {
    const url = new URL(raw)
    const entry = new URL(getRendererEntryUrl())
    if (entry.protocol === 'file:') {
      return url.protocol === 'file:' && url.pathname.toLowerCase() === entry.pathname.toLowerCase()
    }
    return url.origin === entry.origin
  } catch {
    return false
  }
}

const EXTERNAL_PROTOCOLS = new Set(['https:', 'http:', 'mailto:'])

/** Hand a URL to the OS default handler, but only for a short allow-list of protocols. */
export function openExternalSafely(raw: string): void {
  try {
    const url = new URL(raw)
    if (EXTERNAL_PROTOCOLS.has(url.protocol)) void shell.openExternal(url.href)
  } catch {
    /* ignore malformed URLs */
  }
}

/**
 * Lock down the NEXUS interface's own WebContents:
 *  - it can never navigate away from the app
 *  - it can never open new windows (http/https go to the OS browser instead)
 *  - <webview> is never allowed
 * Website views have their own, stricter policy in ChromiumEngine.
 */
export function hardenInterfaceContents(contents: WebContents): void {
  const blockForeignNavigation = (event: { url: string; preventDefault(): void }): void => {
    if (!isTrustedAppUrl(event.url)) event.preventDefault()
  }
  contents.on('will-navigate', blockForeignNavigation)
  contents.on('will-redirect', blockForeignNavigation)
  contents.on('will-attach-webview', (event) => event.preventDefault())
  contents.setWindowOpenHandler(({ url }) => {
    openExternalSafely(url)
    return { action: 'deny' }
  })
}
