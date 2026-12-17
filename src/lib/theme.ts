import { buildTheme, type ResolvedMode, type ThemeTokens } from '../../shared/palette'
import { buildPresetTheme, presetById, sceneVars } from '../../shared/themes'
import type { Appearance, ThemeMode } from '../../shared/settings'

const VARS: Record<keyof ThemeTokens, string> = {
  bg0: '--color-bg0',
  bg1: '--color-bg1',
  bg2: '--color-bg2',
  fg: '--color-fg',
  muted: '--color-muted',
  accent: '--color-accent',
  accentFg: '--color-accent-fg',
  line: '--color-line',
  glass: '--color-glass',
  glassLine: '--color-glass-line',
  danger: '--color-danger',
  warn: '--color-warn'
}

/** tokens = null restores the built-in dark theme defined in index.css. */
export function applyTheme(tokens: ThemeTokens | null): void {
  const style = document.documentElement.style
  for (const key of Object.keys(VARS) as Array<keyof ThemeTokens>) {
    const name = VARS[key]
    if (tokens) style.setProperty(name, tokens[key])
    else style.removeProperty(name)
  }
}

export function resolveMode(mode: ThemeMode): ResolvedMode {
  if (mode === 'system') return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
  return mode
}

export function applyAppearance(appearance: Appearance): void {
  const mode = resolveMode(appearance.themeMode)
  const root = document.documentElement
  root.dataset.density = appearance.density
  root.dataset.layout = appearance.layout
  root.dataset.look = appearance.look
  root.style.colorScheme = mode
  root.style.setProperty('--wallpaper-scrim-color', mode === 'light' ? '#ffffff' : '#000000')
  // Websites that support dark/light mode follow NEXUS's choice.
  void window.nexus.appearance.setThemeSource(appearance.themeMode)

  root.dataset.mode = mode
  // Colours come from the wallpaper when one was picked, otherwise from the chosen colour theme.
  const preset = presetById(appearance.preset)
  const tokens = appearance.palette ? buildTheme(appearance.palette, appearance.accent, mode) : buildPresetTheme(preset, appearance.accent, mode)
  applyTheme(tokens)
  for (const [name, value] of Object.entries(sceneVars(preset, mode))) root.style.setProperty(name, value)
  root.dataset.round = String(preset.scene.round)
  void window.nexus.appearance.setChromeColors(tokens.bg0, tokens.muted)
}

/** Waits for a media element event; rejects on an error or after 10 s (e.g. a video the browser cannot decode). */
function once(el: HTMLMediaElement, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), 10_000)
    el.addEventListener(event, () => { clearTimeout(timer); resolve() }, { once: true })
    el.addEventListener('error', () => { clearTimeout(timer); reject(new Error('media error')) }, { once: true })
  })
}

/**
 * Downscale an image, animated image or video frame to ~96px wide and return its RGBA pixels for palette
 * extraction. Rejects when the media cannot be decoded, which also tells us a video is not playable.
 */
export async function samplePixels(url: string, kind: 'image' | 'animated' | 'video' = 'image'): Promise<Uint8ClampedArray> {
  let source: CanvasImageSource
  let width: number
  let height: number
  if (kind === 'video') {
    const video = document.createElement('video')
    video.muted = true
    video.crossOrigin = 'anonymous'
    video.preload = 'auto'
    video.src = url
    await once(video, 'loadeddata')
    video.currentTime = Math.min(1, (Number.isFinite(video.duration) ? video.duration : 2) / 2)
    await once(video, 'seeked')
    source = video
    width = video.videoWidth
    height = video.videoHeight
    video.removeAttribute('src')
    video.load()
  } else {
    const img = new Image()
    if (!url.startsWith('data:')) img.crossOrigin = 'anonymous'
    img.src = url
    await img.decode()
    source = img
    width = img.naturalWidth
    height = img.naturalHeight
  }
  if (!width || !height) throw new Error('Empty media')
  const w = 96
  const h = Math.max(1, Math.round((w * height) / width))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas unavailable')
  ctx.drawImage(source, 0, 0, w, h)
  return ctx.getImageData(0, 0, w, h).data
}

export const newId = (): string =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2)
