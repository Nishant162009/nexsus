/** Chrome extension manifest handling for the Extensions page (pure, unit tested). */

export interface ExtensionPreview {
  name: string
  version: string
  description: string
  manifestVersion: 2 | 3
  /** API permissions (tabs, cookies, ...). */
  apis: string[]
  /** Websites it can touch (match patterns). */
  hosts: string[]
  /** Can read and change data on (practically) every website. */
  broadAccess: boolean
}

export type ManifestResult = { ok: true; preview: ExtensionPreview } | { ok: false; error: string }

export interface ExtensionInfo {
  id: string
  name: string
  version: string
  path: string
  status: 'loaded' | 'failed' | 'pending'
  error: string | null
}

export type ExtensionPickResult =
  | { kind: 'cancelled' }
  | { kind: 'error'; message: string }
  | { kind: 'preview'; token: string; folder: string; preview: ExtensionPreview }

const BROAD = new Set(['<all_urls>', '*://*/*', 'http://*/*', 'https://*/*'])
const isHostPattern = (p: string): boolean => p === '<all_urls>' || p.includes('://')
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 200) : []
const unique = (list: string[]): string[] => [...new Set(list)].slice(0, 50)
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function parseManifest(raw: unknown, folderName: string): ManifestResult {
  if (!isObj(raw)) return { ok: false, error: 'manifest.json is not valid.' }
  const mv = raw.manifest_version
  if (mv !== 2 && mv !== 3) return { ok: false, error: 'This folder does not contain a Chrome extension (manifest_version must be 2 or 3).' }

  const text = (v: unknown, max: number): string => (typeof v === 'string' ? v.trim().slice(0, max) : '')
  const rawName = text(raw.name, 100)
  const name = rawName && !rawName.startsWith('__MSG_') ? rawName : folderName.slice(0, 100)
  const rawDesc = text(raw.description, 300)

  const requested = strings(raw.permissions)
  const hostsFromManifest = strings(raw.host_permissions)
  const scripts = Array.isArray(raw.content_scripts) ? raw.content_scripts : []
  const hostsFromScripts = scripts.flatMap((s) => (isObj(s) ? strings(s.matches) : []))

  const hosts = unique([...hostsFromManifest, ...requested.filter(isHostPattern), ...hostsFromScripts])
  const apis = unique(requested.filter((p) => !isHostPattern(p)))

  return {
    ok: true,
    preview: {
      name: name || 'Unnamed extension',
      version: text(raw.version, 40) || '0',
      description: rawDesc.startsWith('__MSG_') ? '' : rawDesc,
      manifestVersion: mv,
      apis,
      hosts,
      broadAccess: hosts.some((h) => BROAD.has(h))
    }
  }
}

const DESCRIPTIONS: Record<string, string> = {
  tabs: 'See the titles and addresses of your tabs',
  history: 'Read and change your browsing history',
  cookies: 'Read and change cookies',
  webRequest: 'See network requests made by pages',
  webRequestBlocking: 'Block or change network requests',
  declarativeNetRequest: 'Block or redirect network requests',
  downloads: 'Manage your downloads',
  clipboardRead: 'Read what you copy',
  clipboardWrite: 'Put text on your clipboard',
  storage: 'Store its own settings',
  activeTab: 'Access the page you are on when you use it',
  scripting: 'Run scripts inside pages',
  nativeMessaging: 'Talk to programs installed on your computer',
  bookmarks: 'Read and change your bookmarks',
  notifications: 'Show notifications',
  geolocation: 'Know your location',
  management: 'Manage other extensions',
  proxy: 'Control proxy settings',
  privacy: 'Change privacy settings',
  debugger: 'Debug pages (full control of pages)',
  contextMenus: 'Add items to the right-click menu',
  alarms: 'Run tasks on a schedule'
}

export function describePermission(permission: string): string {
  return DESCRIPTIONS[permission] ?? permission
}
