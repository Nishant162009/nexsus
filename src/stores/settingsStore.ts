import { create } from 'zustand'
import type { AiSettings } from '../../shared/ai'
import { extractPalette } from '../../shared/palette'
import { cleanVariant } from '../../shared/widgetVariants'
import {
  createWidget, defaultSettings,
  type AppLayout, type AppLook, type BrowserSettings, type Density, type NexusSettings, type SidebarSettings, type ThemeMode, type NotesData, type QuickLinksData, type TodoData, type GreetingData, type PomodoroData, type CountdownData, type WorldClockData, type ClockData, type WidgetStyle, type WidgetInstance, type WidgetType
} from '../../shared/settings'
import type { WallpaperKind } from '../../shared/wallpaper'
import { applyAppearance, newId, samplePixels } from '@/lib/theme'
import { useUiStore } from '@/stores/uiStore'

type WidgetData = NotesData | TodoData | QuickLinksData | GreetingData | PomodoroData | CountdownData | WorldClockData | ClockData

interface SettingsState {
  ready: boolean
  settings: NexusSettings
  wallpaperUrl: string | null
  wallpaperKind: WallpaperKind
  load: () => Promise<void>
  addWidget: (type: WidgetType) => void
  removeWidget: (id: string) => void
  moveWidget: (id: string, x: number, y: number) => void
  resizeWidget: (id: string, w: number, h: number) => void
  bringToFront: (id: string) => void
  setWidgetData: (id: string, data: WidgetData) => void
  setWidgetStyle: (id: string, patch: Partial<WidgetStyle>) => void
  setWidgetVariant: (id: string, variant: string) => void
  duplicateWidget: (id: string) => void
  setGlassOpacity: (pct: number) => void
  resetLayout: () => void
  chooseWallpaper: () => Promise<void>
  clearWallpaper: () => Promise<void>
  setAccent: (hex: string | null) => void
  setBlur: (px: number) => void
  setVeil: (percent: number) => void
  updateBrowser: (change: (browser: BrowserSettings) => BrowserSettings) => void
  updateAi: (change: (ai: AiSettings) => AiSettings) => void
  setThemeMode: (mode: ThemeMode) => void
  setPreset: (id: string) => void
  setLayout: (layout: AppLayout) => void
  setLook: (look: AppLook) => void
  setDensity: (density: Density) => void
  setAnimateBackground: (on: boolean) => void
  setSidebar: (patch: Partial<SidebarSettings>) => void
}

let saveTimer: ReturnType<typeof setTimeout> | undefined
let wired = false

export const useSettings = create<SettingsState>((set, get) => {
  const persist = (): void => {
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => void window.nexus.settings.set(get().settings), 300)
  }
  const mutate = (fn: (s: NexusSettings) => NexusSettings): void => {
    set((st) => ({ settings: fn(st.settings) }))
    persist()
  }
  const mutateWidgets = (fn: (w: WidgetInstance[]) => WidgetInstance[]): void =>
    mutate((s) => ({ ...s, home: { ...s.home, widgets: fn(s.home.widgets) } }))
  const retheme = (): void => applyAppearance(get().settings.appearance)

  return {
    ready: false,
    settings: defaultSettings(),
    wallpaperUrl: null,
    wallpaperKind: 'image',

    load: async () => {
      const [settings, wallpaper] = await Promise.all([window.nexus.settings.get(), window.nexus.wallpaper.get()])
      set({ settings, wallpaperUrl: wallpaper?.url ?? null, wallpaperKind: wallpaper?.kind ?? 'image', ready: true })
      retheme()

      if (!wired) {
        wired = true
        // Follow the system theme when set to "system".
        window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', retheme)
      }
    },

    addWidget: (type) =>
      mutateWidgets((widgets) => {
        const z = widgets.reduce((m, w) => Math.max(m, w.z), 0) + 1
        const offset = (widgets.length % 6) * 24
        return [...widgets, createWidget(type, `w-${newId()}`, 48 + offset, 48 + offset, z)]
      }),

    removeWidget: (id) => mutateWidgets((widgets) => widgets.filter((w) => w.id !== id)),

    moveWidget: (id, x, y) => mutateWidgets((widgets) => widgets.map((w) => (w.id === id ? { ...w, x, y } : w))),

    resizeWidget: (id, w, h) => mutateWidgets((widgets) => widgets.map((it) => (it.id === id ? { ...it, w, h } : it))),

    bringToFront: (id) =>
      mutateWidgets((widgets) => {
        const top = widgets.reduce((m, w) => Math.max(m, w.z), 0)
        const current = widgets.find((w) => w.id === id)
        if (!current || current.z === top) return widgets
        return widgets.map((w) => (w.id === id ? { ...w, z: top + 1 } : w))
      }),

    setWidgetData: (id, data) =>
      mutateWidgets((widgets) => widgets.map((w) => (w.id === id ? ({ ...w, data } as WidgetInstance) : w))),

    setWidgetStyle: (id, patch) =>
      mutateWidgets((widgets) => widgets.map((w) => (w.id === id ? { ...w, style: { ...w.style, ...patch } } : w))),

    setWidgetVariant: (id, variant) =>
      mutateWidgets((widgets) => widgets.map((w) => (w.id === id ? { ...w, variant: cleanVariant(w.type, variant) } : w))),

    duplicateWidget: (id) =>
      mutateWidgets((widgets) => {
        const src = widgets.find((w) => w.id === id)
        if (!src || widgets.length >= 40) return widgets
        const z = widgets.reduce((m, w) => Math.max(m, w.z), 0) + 1
        const copy = JSON.parse(JSON.stringify(src)) as WidgetInstance
        return [...widgets, { ...copy, id: `w-${newId()}`, x: src.x + 24, y: src.y + 24, z }]
      }),

    setGlassOpacity: (pct) => mutate((s) => ({ ...s, appearance: { ...s.appearance, glassOpacity: pct } })),

    resetLayout: () => mutateWidgets(() => defaultSettings().home.widgets),

    chooseWallpaper: async () => {
      const wallpaper = await window.nexus.wallpaper.pick()
      if (!wallpaper) return
      let palette
      try {
        // Also proves the browser can decode it. A video with an unsupported codec fails here.
        palette = extractPalette(await samplePixels(wallpaper.url, wallpaper.kind))
      } catch (error) {
        await window.nexus.wallpaper.clear()
        set({ wallpaperUrl: null, wallpaperKind: 'image' })
        mutate((s) => ({ ...s, appearance: { ...s.appearance, palette: null, accent: null } }))
        retheme()
        throw error
      }
      set({ wallpaperUrl: wallpaper.url, wallpaperKind: wallpaper.kind })
      // A new wallpaper resets any manual accent so the theme follows the image.
      mutate((s) => ({ ...s, appearance: { ...s.appearance, palette, accent: null } }))
      retheme()
    },

    clearWallpaper: async () => {
      await window.nexus.wallpaper.clear()
      set({ wallpaperUrl: null, wallpaperKind: 'image' })
      mutate((s) => ({ ...s, appearance: { ...s.appearance, palette: null, accent: null } }))
      retheme()
    },

    setAccent: (hex) => {
      mutate((s) => ({ ...s, appearance: { ...s.appearance, accent: hex } }))
      retheme()
    },

    setVeil: (wallpaperVeil) => mutate((s) => ({ ...s, appearance: { ...s.appearance, wallpaperVeil } })),
    setBlur: (px) => mutate((s) => ({ ...s, appearance: { ...s.appearance, wallpaperBlur: px } })),

    updateBrowser: (change) => mutate((s) => ({ ...s, browser: change(s.browser) })),

    updateAi: (change) => mutate((s) => ({ ...s, ai: change(s.ai) })),

    setLayout: (layout) => {
      mutate((s) => ({ ...s, appearance: { ...s.appearance, layout } }))
      retheme()
    },

    setLook: (look) => {
      mutate((s) => ({ ...s, appearance: { ...s.appearance, look } }))
      retheme()
    },

    setPreset: (preset) => {
      // Picking a colour theme stops the colours following the wallpaper and clears any custom accent.
      mutate((s) => ({ ...s, appearance: { ...s.appearance, preset, palette: null, accent: null } }))
      retheme()
    },

    setThemeMode: (themeMode) => {
      mutate((s) => ({ ...s, appearance: { ...s.appearance, themeMode } }))
      retheme()
    },

    setDensity: (density) => {
      mutate((s) => ({ ...s, appearance: { ...s.appearance, density } }))
      retheme()
    },

    setAnimateBackground: (animateBackground) => mutate((s) => ({ ...s, appearance: { ...s.appearance, animateBackground } })),

    setSidebar: (patch) => mutate((s) => ({ ...s, appearance: { ...s.appearance, sidebar: { ...s.appearance.sidebar, ...patch } } }))
  }
})
