import { clamp, contrast, hexToRgb, hslHex, rgbToHsl } from './color.ts'

export type ResolvedMode = 'dark' | 'light'

/**
 * Wallpaper -> theme.
 * extractPalette() reads a small pixel sample and keeps only what matters:
 *   - surfaceHue / surfaceSat: the wallpaper's overall tint, used for panels and backgrounds
 *   - swatches: up to 5 distinct vibrant colours, the first is the automatic accent
 * buildTheme() turns that into dark, tinted, contrast-checked interface colours.
 */
export interface Palette {
  surfaceHue: number
  surfaceSat: number
  swatches: string[]
}

export interface ThemeTokens {
  bg0: string
  bg1: string
  bg2: string
  fg: string
  muted: string
  accent: string
  accentFg: string
  line: string
  glass: string
  glassLine: string
  /** Error text. */
  danger: string
  /** Warning text (for example risky downloads). */
  warn: string
}

export const DEFAULT_ACCENT = '#8b9cff'
export const DEFAULT_PALETTE: Palette = { surfaceHue: 240, surfaceSat: 0.05, swatches: [DEFAULT_ACCENT] }
/** NEXUS's own look when there is no wallpaper: sakura-tinted surfaces with a matcha-green accent. */
export const MATCHA = '#93b266'
export const SAKURA_PALETTE: Palette = { surfaceHue: 345, surfaceSat: 0.16, swatches: [MATCHA] }
const HEX = /^#[0-9a-f]{6}$/i

interface Bin { count: number; r: number; g: number; b: number }

const hueDistance = (a: number, b: number): number => {
  const d = Math.abs(a - b) % 360
  return Math.min(d, 360 - d)
}

function normalizeAccent(h: number, s: number, l: number): string {
  return hslHex(h, clamp(s * 1.15 + 0.1, 0.28, 0.9), clamp(l, 0.64, 0.78))
}

/** pixels: RGBA bytes (e.g. ImageData.data of a ~96px wide downscale). */
export function extractPalette(pixels: ArrayLike<number>): Palette {
  const bins = new Map<number, Bin>()
  let total = 0
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if ((pixels[i + 3] ?? 255) < 128) continue
    const r = pixels[i] ?? 0, g = pixels[i + 1] ?? 0, b = pixels[i + 2] ?? 0
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    const bin = bins.get(key)
    if (bin) { bin.count++; bin.r += r; bin.g += g; bin.b += b }
    else bins.set(key, { count: 1, r, g, b })
    total++
  }
  if (total === 0) return { ...DEFAULT_PALETTE, swatches: [...DEFAULT_PALETTE.swatches] }

  const entries = [...bins.values()].map((bin) => {
    const hsl = rgbToHsl({ r: bin.r / bin.count, g: bin.g / bin.count, b: bin.b / bin.count })
    return { hsl, fraction: bin.count / total }
  })

  // Overall tint: circular mean of hue over reasonably coloured, non-extreme pixels.
  let sx = 0, sy = 0, sw = 0, satSum = 0, fracSum = 0
  for (const { hsl, fraction } of entries) {
    if (hsl.s > 0.08 && hsl.l > 0.08 && hsl.l < 0.92) {
      const w = fraction * hsl.s
      const rad = (hsl.h * Math.PI) / 180
      sx += Math.cos(rad) * w
      sy += Math.sin(rad) * w
      sw += w
      satSum += fraction * hsl.s
      fracSum += fraction
    }
  }
  const hasHue = sw > 0.005
  const surfaceHue = hasHue ? (((Math.atan2(sy, sx) * 180) / Math.PI) + 360) % 360 : 240
  const avgSat = fracSum > 0 ? satSum / fracSum : 0
  const surfaceSat = hasHue ? clamp(avgSat * 0.4, 0.04, 0.2) : 0.04

  // Accent candidates: vivid, mid-light, and present enough in the image to matter.
  const pickSwatches = (minSat: number): string[] => {
    const scored = entries
      .filter((e) => e.hsl.s >= minSat && e.hsl.l > 0.2 && e.hsl.l < 0.9 && e.fraction >= 0.0015)
      .map((e) => ({ e, score: Math.pow(e.hsl.s, 1.4) * (1 - Math.abs(e.hsl.l - 0.55)) * Math.sqrt(e.fraction) }))
      .sort((a, b) => b.score - a.score)
    const picked: Array<{ h: number; hex: string }> = []
    for (const { e } of scored) {
      if (picked.length >= 5) break
      if (picked.every((p) => hueDistance(p.h, e.hsl.h) >= 28)) {
        picked.push({ h: e.hsl.h, hex: normalizeAccent(e.hsl.h, e.hsl.s, e.hsl.l) })
      }
    }
    return picked.map((p) => p.hex)
  }

  let swatches = pickSwatches(0.22)
  if (swatches.length === 0) swatches = pickSwatches(0.08)
  if (swatches.length === 0) swatches = [hslHex(surfaceHue, 0.4, 0.7)]

  return { surfaceHue: Math.round(surfaceHue), surfaceSat: Math.round(surfaceSat * 1000) / 1000, swatches }
}

/** Nudge a colour's lightness until it has at least `min` contrast against `background`. */
function ensureContrast(hex: string, background: string, min: number, darken: boolean): string {
  const bg = hexToRgb(background)
  const hsl = rgbToHsl(hexToRgb(hex))
  let l = hsl.l
  for (let i = 0; i < 40 && contrast(hexToRgb(hslHex(hsl.h, hsl.s, l)), bg) < min; i++) {
    l = darken ? l - 0.02 : l + 0.02
    if (l <= 0.05 || l >= 0.97) break
  }
  return hslHex(hsl.h, hsl.s, clamp(l, 0.05, 0.97))
}

export function buildTheme(palette: Palette, accentOverride: string | null = null, mode: ResolvedMode = 'dark'): ThemeTokens {
  const light = mode === 'light'
  const h = palette.surfaceHue
  const s = palette.surfaceSat
  const lightSat = Math.min(s * 0.9, 0.16)

  const bg0 = light ? hslHex(h, lightSat, 0.945) : hslHex(h, s * 0.9, 0.05)
  const bg1 = light ? hslHex(h, lightSat * 0.8, 0.985) : hslHex(h, s, 0.09)
  const bg2 = light ? hslHex(h, lightSat, 0.915) : hslHex(h, s, 0.135)
  const fg = light ? hslHex(h, 0.2, 0.1) : hslHex(h, 0.15, 0.94)

  // Muted text must stay readable on the surface it sits on most (bg2 is the darkest in light mode, lightest in dark mode).
  const bg2Rgb = hexToRgb(bg2)
  let ml = light ? 0.4 : 0.6
  let muted = hslHex(h, 0.1, ml)
  while (contrast(hexToRgb(muted), bg2Rgb) < 4.6 && (light ? ml > 0.15 : ml < 0.9)) {
    ml += light ? -0.02 : 0.02
    muted = hslHex(h, 0.1, ml)
  }

  let accent: string
  if (accentOverride && HEX.test(accentOverride)) {
    accent = accentOverride.toLowerCase()
  } else {
    let base = palette.swatches[0] ?? DEFAULT_ACCENT
    if (light) {
      const hsl = rgbToHsl(hexToRgb(base))
      base = hslHex(hsl.h, clamp(hsl.s, 0.35, 0.85), Math.min(hsl.l, 0.46))
    }
    accent = ensureContrast(base, bg1, 3.2, light)
  }

  const accentRgb = hexToRgb(accent)
  const darkText = light ? hslHex(h, 0.2, 0.08) : bg0
  const accentFg = contrast(accentRgb, hexToRgb(darkText)) >= contrast(accentRgb, { r: 255, g: 255, b: 255 }) ? darkText : '#ffffff'

  return {
    bg0, bg1, bg2, fg, muted, accent, accentFg,
    line: `${fg}14`,
    glass: `${bg1}${light ? 'cc' : 'c4'}`,
    glassLine: `${fg}1f`,
    danger: light ? '#b3261e' : '#ff9a9a',
    warn: light ? '#8a5a00' : '#e5b567'
  }
}

/** The built-in theme. Light mode gets clearly pink sakura surfaces; dark mode a deep plum-black. */
export function buildDefaultTheme(mode: ResolvedMode): ThemeTokens {
  const tokens = buildTheme(SAKURA_PALETTE, null, mode)
  if (mode === 'dark') return tokens
  return { ...tokens, bg0: '#fbe8ee', bg1: '#fff5f8', bg2: '#f5d9e3', muted: '#6a4f58', line: '#4a1d2d1a', glass: '#fff5f8cc', glassLine: '#4a1d2d26' }
}
