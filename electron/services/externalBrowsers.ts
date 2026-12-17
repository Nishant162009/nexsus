import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { KNOWN_BROWSERS, WIN_ROOTS, isBrowserId, isOpenableUrl, type ExternalBrowser } from '../../shared/externalBrowsers'

/** Finds installed browsers (Windows install folders) and opens a web page in one of them. */
export class ExternalBrowsers {
  private cache: Array<ExternalBrowser & { exe: string }> | null = null

  private detect(): Array<ExternalBrowser & { exe: string }> {
    if (process.platform !== 'win32') return []
    const found: Array<ExternalBrowser & { exe: string }> = []
    for (const browser of KNOWN_BROWSERS) {
      const exe = WIN_ROOTS.flatMap((root) => {
        const base = process.env[root]
        return base ? browser.paths.map((p) => join(base, p)) : []
      }).find((candidate) => existsSync(candidate))
      if (exe) found.push({ id: browser.id, name: browser.name, exe })
    }
    return found
  }

  list(refresh = false): ExternalBrowser[] {
    if (!this.cache || refresh) this.cache = this.detect()
    return this.cache.map(({ id, name }) => ({ id, name }))
  }

  /** Opens `url` (a web address, or nothing to just start the browser) in the browser with that id. */
  open(id: unknown, url: string | null): void {
    if (!isBrowserId(id)) throw new Error('Unknown browser')
    const browser = (this.cache ?? (this.cache = this.detect())).find((b) => b.id === id)
    if (!browser) throw new Error('That browser is not installed')
    // The address goes in as a separate argument, never through a shell, and only if it is an http(s) address.
    const args = url && isOpenableUrl(url) ? [url] : []
    const child = spawn(browser.exe, args, { detached: true, stdio: 'ignore', shell: false })
    child.on('error', (error) => console.error('Could not start the browser:', error))
    child.unref()
  }
}
