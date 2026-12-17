/**
 * Other browsers NEXUS can hand a page to. Electron can only embed Chromium, so Firefox, Safari and the like
 * cannot run inside NEXUS; instead NEXUS finds the copies installed on this computer and opens the page there.
 * The interface only ever sees an id and a name, never a path.
 */
export interface ExternalBrowser {
  id: string
  name: string
}

export interface KnownBrowser extends ExternalBrowser {
  /** Windows install locations, relative to one of the roots below. */
  paths: string[]
}

export type WinRoot = 'ProgramFiles' | 'ProgramFiles(x86)' | 'LOCALAPPDATA'

export const WIN_ROOTS: readonly WinRoot[] = ['ProgramFiles', 'ProgramFiles(x86)', 'LOCALAPPDATA']

export const KNOWN_BROWSERS: readonly KnownBrowser[] = [
  { id: 'chrome', name: 'Google Chrome', paths: ['Google\\Chrome\\Application\\chrome.exe'] },
  { id: 'edge', name: 'Microsoft Edge', paths: ['Microsoft\\Edge\\Application\\msedge.exe'] },
  { id: 'firefox', name: 'Firefox', paths: ['Mozilla Firefox\\firefox.exe'] },
  { id: 'brave', name: 'Brave', paths: ['BraveSoftware\\Brave-Browser\\Application\\brave.exe'] },
  { id: 'opera', name: 'Opera', paths: ['Programs\\Opera\\opera.exe', 'Opera\\opera.exe'] },
  { id: 'operagx', name: 'Opera GX', paths: ['Programs\\Opera GX\\opera.exe', 'Opera GX\\opera.exe'] },
  { id: 'vivaldi', name: 'Vivaldi', paths: ['Vivaldi\\Application\\vivaldi.exe'] },
  { id: 'librewolf', name: 'LibreWolf', paths: ['LibreWolf\\librewolf.exe'] },
  { id: 'tor', name: 'Tor Browser', paths: ['Tor Browser\\Browser\\firefox.exe'] }
]

export const isBrowserId = (id: unknown): id is string => typeof id === 'string' && KNOWN_BROWSERS.some((b) => b.id === id)

/** Only ordinary web addresses are handed to another program. */
export function isOpenableUrl(url: string): boolean {
  try {
    const u = new URL(url)
    return u.protocol === 'http:' || u.protocol === 'https:'
  } catch {
    return false
  }
}
