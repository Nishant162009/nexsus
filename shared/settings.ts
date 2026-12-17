import { defaultAiSettings, sanitizeAiSettings, type AiSettings } from './ai.ts'
import type { Palette } from './palette.ts'
import { DEFAULT_PRESET_ID, PRESET_IDS } from './themes.ts'
import { defaultPrivacy, sanitizePrivacy, type PrivacySettings } from './privacy.ts'
import { isValidSearchTemplate, SEARCH_ENGINES, type SearchSettings } from './search.ts'
import { isWebUrl } from './url.ts'
import { sanitizeLock, defaultLock, type LockSettings } from './lock.ts'
import { cleanVariant, defaultVariant } from './widgetVariants.ts'

/**
 * Persisted user settings (homepage widgets, appearance, browser preferences).
 * sanitizeSettings() is the ONLY way data from disk or from the interface enters the app:
 * it never throws, clamps numbers, limits sizes, and drops anything malformed.
 */

export const WIDGET_TYPES = [
  'clock', 'search', 'quicklinks', 'notes', 'todo', 'tabs', 'bookmarks', 'frequent', 'recent',
  'greeting', 'calendar', 'pomodoro', 'countdown', 'calculator', 'worldclock', 'quote'
] as const
export type WidgetType = (typeof WIDGET_TYPES)[number]

export interface WidgetLimits { minW: number; minH: number; defaultW: number; defaultH: number }
export const WIDGET_LIMITS: Record<WidgetType, WidgetLimits> = {
  clock: { minW: 160, minH: 90, defaultW: 238, defaultH: 120 },
  search: { minW: 240, minH: 56, defaultW: 520, defaultH: 72 },
  quicklinks: { minW: 200, minH: 110, defaultW: 520, defaultH: 168 },
  notes: { minW: 180, minH: 120, defaultW: 246, defaultH: 214 },
  todo: { minW: 200, minH: 140, defaultW: 250, defaultH: 214 },
  tabs: { minW: 200, minH: 120, defaultW: 238, defaultH: 220 },
  bookmarks: { minW: 200, minH: 120, defaultW: 238, defaultH: 220 },
  frequent: { minW: 200, minH: 120, defaultW: 238, defaultH: 220 },
  recent: { minW: 200, minH: 120, defaultW: 238, defaultH: 220 },
  greeting: { minW: 200, minH: 80, defaultW: 320, defaultH: 100 },
  calendar: { minW: 220, minH: 210, defaultW: 260, defaultH: 250 },
  pomodoro: { minW: 180, minH: 140, defaultW: 220, defaultH: 170 },
  countdown: { minW: 180, minH: 110, defaultW: 238, defaultH: 130 },
  calculator: { minW: 200, minH: 250, defaultW: 220, defaultH: 290 },
  worldclock: { minW: 200, minH: 130, defaultW: 238, defaultH: 190 },
  quote: { minW: 220, minH: 100, defaultW: 300, defaultH: 140 }
}

export interface NotesData { text: string }
export interface TodoItem { id: string; text: string; done: boolean }
export interface TodoData { items: TodoItem[] }
export interface QuickLink { id: string; title: string; url: string }
export interface QuickLinksData { links: QuickLink[] }

export interface ClockData { h24: boolean; seconds: boolean }
export interface GreetingData { name: string }
export interface PomodoroData { focusMin: number; breakMin: number }
export interface CountdownData { title: string; date: string }
export interface WorldClockData { zones: string[] }

/** Per-widget glass look. null = follow the global setting. */
export interface WidgetStyle {
  blur: number | null
  /** Glass fill strength 0-100 (%). */
  opacity: number | null
  /** Corner radius in px. */
  radius: number
  /** Tint colour (#rrggbb) mixed into the glass, or null = theme colour. */
  tint: string | null
  border: boolean
}
export const defaultWidgetStyle = (): WidgetStyle => ({ blur: null, opacity: null, radius: 12, tint: null, border: true })

interface WidgetBase { id: string; x: number; y: number; w: number; h: number; z: number; style: WidgetStyle; variant: string }
export type WidgetInstance = WidgetBase &
  (
    | { type: 'search' | 'tabs' | 'bookmarks' | 'frequent' | 'recent' | 'calendar' | 'calculator' | 'quote'; data?: undefined }
    | { type: 'clock'; data: ClockData }
    | { type: 'greeting'; data: GreetingData }
    | { type: 'pomodoro'; data: PomodoroData }
    | { type: 'countdown'; data: CountdownData }
    | { type: 'worldclock'; data: WorldClockData }
    | { type: 'notes'; data: NotesData }
    | { type: 'todo'; data: TodoData }
    | { type: 'quicklinks'; data: QuickLinksData }
  )

export const THEME_MODES = ['dark', 'light', 'system'] as const
export type ThemeMode = (typeof THEME_MODES)[number]
export const DENSITIES = ['compact', 'comfortable', 'spacious'] as const
export type Density = (typeof DENSITIES)[number]
export const SIDEBAR_POSITIONS = ['left', 'right'] as const
export type SidebarPosition = (typeof SIDEBAR_POSITIONS)[number]
/** How the window is arranged. classic = full-width bar; floating = bar as a floating pill; zen = bars hide until the pointer touches an edge. */
export const LAYOUTS = ['classic', 'floating', 'zen'] as const
export type AppLayout = (typeof LAYOUTS)[number]
/** Overall feel: corner shapes and edge effects. */
export const LOOKS = ['soft', 'bold', 'sharp', 'aurora'] as const
export type AppLook = (typeof LOOKS)[number]
export const STARTUP_MODES = ['restore', 'home'] as const
export type StartupMode = (typeof STARTUP_MODES)[number]
export const SIDEBAR_MIN_WIDTH = 200
export const SIDEBAR_MAX_WIDTH = 320

export interface SidebarSettings {
  position: SidebarPosition
  /** Width in px when expanded. */
  width: number
  expanded: boolean
}

export interface Appearance {
  themeMode: ThemeMode
  /** Colour theme id (shared/themes.ts). Used when colours do not follow a wallpaper. */
  preset: string
  density: Density
  layout: AppLayout
  look: AppLook
  sidebar: SidebarSettings
  /** null = no wallpaper theme (built-in theme). */
  palette: Palette | null
  /** Chosen accent (#rrggbb) or null = automatic from the wallpaper. */
  accent: string | null
  /** Strength (px) of the frosted-glass blur on the sidebar, panels and cards. */
  wallpaperBlur: number
  /** 0-80: how strongly the theme's light (or dark) veil covers the wallpaper. 0 = the wallpaper shows exactly as it is. */
  wallpaperVeil: number
  /** Fill strength (%) of glass panels and widgets. */
  glassOpacity: number
  /** Drifting petals on the built-in background (only used when there is no wallpaper). */
  animateBackground: boolean
}

export interface BrowserSettings {
  /** What happens when NEXUS starts. Pinned tabs always come back. */
  startup: StartupMode
  search: SearchSettings
  saveHistory: boolean
  /** Two-finger sideways swipe on a touchpad = back / forward. */
  swipe: { enabled: boolean; reverse: boolean }
  /** Ask for Windows Hello (fingerprint, face or PIN) to open NEXUS. */
  lock: LockSettings
  privacy: PrivacySettings
  downloads: {
    /** Absolute folder path, or null = the system Downloads folder. */
    folder: string | null
    /** Show the Save As dialog for every download. */
    askWhere: boolean
  }
}

export interface NexusSettings {
  version: 1
  home: { widgets: WidgetInstance[] }
  appearance: Appearance
  browser: BrowserSettings
  ai: AiSettings
}

const DEFAULT_LINKS: Array<[string, string]> = [
  ['YouTube', 'https://www.youtube.com/'],
  ['GitHub', 'https://github.com/'],
  ['Wikipedia', 'https://www.wikipedia.org/'],
  ['Reddit', 'https://www.reddit.com/'],
  ['Stack Overflow', 'https://stackoverflow.com/'],
  ['Claude', 'https://claude.ai/']
]

export const DEFAULT_ZONES = ['Asia/Kolkata', 'Europe/London', 'America/New_York', 'Asia/Tokyo']

/** True when the browser/runtime knows this IANA time zone name. */
export function isTimeZone(name: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone: name })
    return true
  } catch {
    return false
  }
}

export function createWidget(type: WidgetType, id: string, x: number, y: number, z: number): WidgetInstance {
  const lim = WIDGET_LIMITS[type]
  const base = { id, x, y, w: lim.defaultW, h: lim.defaultH, z, style: defaultWidgetStyle(), variant: defaultVariant(type) }
  switch (type) {
    case 'clock': return { ...base, type, data: { h24: false, seconds: false } }
    case 'greeting': return { ...base, type, data: { name: '' } }
    case 'pomodoro': return { ...base, type, data: { focusMin: 25, breakMin: 5 } }
    case 'countdown': return { ...base, type, data: { title: 'Countdown', date: '' } }
    case 'worldclock': return { ...base, type, data: { zones: [...DEFAULT_ZONES] } }
    case 'notes': return { ...base, type, data: { text: '' } }
    case 'todo': return { ...base, type, data: { items: [] } }
    case 'quicklinks':
      return { ...base, type, data: { links: DEFAULT_LINKS.map(([title, url], i) => ({ id: `l${i}`, title, url })) } }
    default: return { ...base, type }
  }
}

export function defaultBrowserSettings(): BrowserSettings {
  return {
    startup: 'restore',
    search: { engineId: 'duckduckgo', customTemplate: '' },
    saveHistory: true,
    swipe: { enabled: true, reverse: false },
    lock: defaultLock(),
    privacy: defaultPrivacy(),
    downloads: { folder: null, askWhere: false }
  }
}

export function defaultSettings(): NexusSettings {
  return {
    version: 1,
    home: {
      widgets: [
        createWidget('search', 'w-search', 24, 24, 1),
        createWidget('clock', 'w-clock', 568, 24, 2),
        createWidget('quicklinks', 'w-links', 24, 120, 3),
        createWidget('tabs', 'w-tabs', 568, 168, 4),
        createWidget('todo', 'w-todo', 24, 312, 5),
        createWidget('notes', 'w-notes', 298, 312, 6)
      ]
    },
    appearance: {
      themeMode: 'dark',
      preset: DEFAULT_PRESET_ID,
      density: 'comfortable',
      layout: 'classic',
      look: 'soft',
      sidebar: { position: 'left', width: 224, expanded: false },
      palette: null,
      accent: null,
      wallpaperBlur: 24,
      wallpaperVeil: 30,
      glassOpacity: 48,
      animateBackground: true
    },
    browser: defaultBrowserSettings(),
    ai: defaultAiSettings()
  }
}

// ---------- sanitizing ----------

const HEX = /^#[0-9a-f]{6}$/i
type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown, min: number, max: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback
const str = (v: unknown, max: number): string => (typeof v === 'string' ? v.slice(0, max) : '')
const hexOrNull = (v: unknown): string | null => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : null)
const oneOf = <T extends string>(v: unknown, list: readonly T[], fallback: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fallback

function sanitizePalette(raw: unknown): Palette | null {
  if (!isObj(raw)) return null
  const swatches = Array.isArray(raw.swatches)
    ? raw.swatches.map(hexOrNull).filter((s): s is string => s !== null).slice(0, 6)
    : []
  if (swatches.length === 0) return null
  return { surfaceHue: num(raw.surfaceHue, 0, 360, 240), surfaceSat: num(raw.surfaceSat, 0, 1, 0.05), swatches }
}

function sanitizeBrowser(raw: unknown): BrowserSettings {
  const base = defaultBrowserSettings()
  if (!isObj(raw)) return base

  const search: Obj = isObj(raw.search) ? raw.search : {}
  const ids = [...SEARCH_ENGINES.map((e) => e.id), 'custom']
  let engineId = typeof search.engineId === 'string' && ids.includes(search.engineId) ? search.engineId : base.search.engineId
  const customTemplate = typeof search.customTemplate === 'string' && isValidSearchTemplate(search.customTemplate) ? search.customTemplate : ''
  if (engineId === 'custom' && !customTemplate) engineId = base.search.engineId

  const dl: Obj = isObj(raw.downloads) ? raw.downloads : {}
  const folder = typeof dl.folder === 'string' && dl.folder.length > 0 && dl.folder.length <= 500 ? dl.folder : null

  return {
    startup: oneOf(raw.startup, STARTUP_MODES, base.startup),
    search: { engineId, customTemplate },
    saveHistory: raw.saveHistory !== false,
    lock: sanitizeLock(raw.lock),
    swipe: { enabled: !isObj(raw.swipe) || raw.swipe.enabled !== false, reverse: isObj(raw.swipe) && raw.swipe.reverse === true },
    privacy: sanitizePrivacy(raw.privacy),
    downloads: { folder, askWhere: dl.askWhere === true }
  }
}

function sanitizeStyle(raw: unknown): WidgetStyle {
  const d = defaultWidgetStyle()
  if (!isObj(raw)) return d
  return {
    blur: raw.blur === null || raw.blur === undefined ? null : Math.round(num(raw.blur, 0, 40, 24)),
    opacity: raw.opacity === null || raw.opacity === undefined ? null : Math.round(num(raw.opacity, 0, 100, 48)),
    radius: Math.round(num(raw.radius, 0, 32, d.radius)),
    tint: hexOrNull(raw.tint),
    border: raw.border !== false
  }
}

function sanitizeWidget(raw: unknown, seen: Set<string>): WidgetInstance | null {
  if (!isObj(raw)) return null
  const rawType = raw.type
  if (typeof rawType !== 'string' || !(WIDGET_TYPES as readonly string[]).includes(rawType)) return null
  const type = rawType as WidgetType
  const id = str(raw.id, 64)
  if (!id || seen.has(id)) return null
  seen.add(id)

  const lim = WIDGET_LIMITS[type]
  const base = {
    id,
    x: num(raw.x, 0, 10000, 0),
    y: num(raw.y, 0, 10000, 0),
    w: num(raw.w, lim.minW, 4000, lim.defaultW),
    h: num(raw.h, lim.minH, 4000, lim.defaultH),
    z: Math.round(num(raw.z, 0, 1_000_000, 0)),
    style: sanitizeStyle(raw.style),
    variant: cleanVariant(type, raw.variant)
  }
  const data: Obj = isObj(raw.data) ? raw.data : {}

  switch (type) {
    case 'clock':
      return { ...base, type, data: { h24: data.h24 === true, seconds: data.seconds === true } }
    case 'notes':
      return { ...base, type, data: { text: str(data.text, 20000) } }
    case 'todo': {
      const items = (Array.isArray(data.items) ? data.items : []).slice(0, 200).flatMap((it, i): TodoItem[] => {
        if (!isObj(it)) return []
        const text = str(it.text, 500)
        return text ? [{ id: str(it.id, 64) || `t${i}`, text, done: it.done === true }] : []
      })
      return { ...base, type, data: { items } }
    }
    case 'quicklinks': {
      const links = (Array.isArray(data.links) ? data.links : []).slice(0, 30).flatMap((l, i): QuickLink[] => {
        if (!isObj(l)) return []
        const url = str(l.url, 2048)
        if (!isWebUrl(url)) return [] // javascript:, file:, ... never stored
        return [{ id: str(l.id, 64) || `l${i}`, title: str(l.title, 60) || new URL(url).hostname, url }]
      })
      return { ...base, type, data: { links } }
    }
    case 'greeting':
      return { ...base, type, data: { name: str(data.name, 40) } }
    case 'pomodoro':
      return { ...base, type, data: { focusMin: Math.round(num(data.focusMin, 1, 120, 25)), breakMin: Math.round(num(data.breakMin, 1, 60, 5)) } }
    case 'countdown': {
      const date = str(data.date, 10)
      return { ...base, type, data: { title: str(data.title, 60), date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : '' } }
    }
    case 'worldclock': {
      const zones = Array.isArray(data.zones)
        ? data.zones.filter((z): z is string => typeof z === 'string' && z.length <= 64 && isTimeZone(z)).slice(0, 8)
        : [...DEFAULT_ZONES]
      return { ...base, type, data: { zones: [...new Set(zones)] } }
    }
    default:
      return { ...base, type }
  }
}

export function sanitizeSettings(raw: unknown): NexusSettings {
  const fallback = defaultSettings()
  if (!isObj(raw)) return fallback

  let widgets = fallback.home.widgets
  const home = isObj(raw.home) ? raw.home : null
  if (home && Array.isArray(home.widgets)) {
    const seen = new Set<string>()
    widgets = home.widgets
      .slice(0, 40)
      .map((w) => sanitizeWidget(w, seen))
      .filter((w): w is WidgetInstance => w !== null)
  }

  const ap: Obj = isObj(raw.appearance) ? raw.appearance : {}
  const sb: Obj = isObj(ap.sidebar) ? ap.sidebar : {}
  return {
    version: 1,
    home: { widgets },
    appearance: {
      themeMode: oneOf(ap.themeMode, THEME_MODES, 'dark'),
      preset: typeof ap.preset === 'string' && PRESET_IDS.includes(ap.preset) ? ap.preset : DEFAULT_PRESET_ID,
      density: oneOf(ap.density, DENSITIES, 'comfortable'),
      layout: oneOf(ap.layout, LAYOUTS, 'classic'),
      look: oneOf(ap.look, LOOKS, 'soft'),
      sidebar: {
        position: oneOf(sb.position, SIDEBAR_POSITIONS, 'left'),
        width: Math.round(num(sb.width, SIDEBAR_MIN_WIDTH, SIDEBAR_MAX_WIDTH, 224)),
        expanded: sb.expanded !== false
      },
      palette: sanitizePalette(ap.palette),
      accent: hexOrNull(ap.accent),
      wallpaperBlur: num(ap.wallpaperBlur, 0, 40, 24),
      wallpaperVeil: num(ap.wallpaperVeil, 0, 80, 30),
      glassOpacity: Math.round(num(ap.glassOpacity, 0, 100, 48)),
      animateBackground: ap.animateBackground !== false
    },
    browser: sanitizeBrowser(raw.browser),
    ai: sanitizeAiSettings(raw.ai)
  }
}
