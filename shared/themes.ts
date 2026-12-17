import { buildTheme, type Palette, type ResolvedMode, type ThemeTokens } from './palette.ts'

/**
 * Colour themes ("templates"). Each one is a tinted surface colour, an accent, and the colours of the animated
 * homepage background. They work in dark and light mode: the surfaces are built (and contrast-checked) by
 * buildTheme(), and a theme may override single colours for a mode.
 */
export interface ThemeScene {
  /** Big soft colour clouds behind everything. */
  washA: string
  washB: string
  washC: string
  /** Falling pieces: a main kind and a second kind. */
  petalA: string
  petalB: string
  leafA: string
  leafB: string
  /** Round pieces (snow, bubbles, embers) instead of petal shapes. */
  round: boolean
}

export interface ThemePreset {
  id: string
  name: string
  palette: Palette
  overrides?: Partial<Record<ResolvedMode, Partial<ThemeTokens>>>
  scene: ThemeScene
}

const SAKURA_LIGHT = { bg0: '#fbe8ee', bg1: '#fff5f8', bg2: '#f5d9e3', muted: '#6a4f58', line: '#4a1d2d1a', glass: '#fff5f8cc', glassLine: '#4a1d2d26' }

export const PRESETS: readonly ThemePreset[] = [
  {
    id: 'sakura', name: 'Sakura & Matcha',
    palette: { surfaceHue: 345, surfaceSat: 0.16, swatches: ['#93b266'] },
    overrides: { light: SAKURA_LIGHT },
    scene: { washA: '#ec78a0', washB: '#82aa55', washC: '#ffaac8', petalA: '#ffc2d6', petalB: '#f27ba3', leafA: '#b6d58a', leafB: '#7da04d', round: false }
  },
  {
    id: 'midnight', name: 'Midnight',
    palette: { surfaceHue: 225, surfaceSat: 0.22, swatches: ['#7aa2ff'] },
    scene: { washA: '#4a6cf7', washB: '#7a4ae0', washC: '#8fb4ff', petalA: '#dbe6ff', petalB: '#8fb0ff', leafA: '#b8a6ff', leafB: '#7a64e0', round: true }
  },
  {
    id: 'ocean', name: 'Ocean',
    palette: { surfaceHue: 192, surfaceSat: 0.22, swatches: ['#4fd1c5'] },
    scene: { washA: '#1fb6c9', washB: '#2b7de0', washC: '#7fe3e8', petalA: '#c9f6f2', petalB: '#5fd6d0', leafA: '#9ed8ff', leafB: '#3b9be0', round: true }
  },
  {
    id: 'aurora', name: 'Aurora',
    palette: { surfaceHue: 268, surfaceSat: 0.2, swatches: ['#b794f6'] },
    scene: { washA: '#8b5cf6', washB: '#34d399', washC: '#c4a7ff', petalA: '#e6d9ff', petalB: '#a78bfa', leafA: '#a7f3d0', leafB: '#34d399', round: true }
  },
  {
    id: 'sunset', name: 'Sunset',
    palette: { surfaceHue: 14, surfaceSat: 0.2, swatches: ['#ff9a62'] },
    scene: { washA: '#ff7a59', washB: '#ffb347', washC: '#ff8fa3', petalA: '#ffd0a8', petalB: '#ff8a5c', leafA: '#ffe29a', leafB: '#ffb347', round: true }
  },
  {
    id: 'lavender', name: 'Lavender',
    palette: { surfaceHue: 262, surfaceSat: 0.14, swatches: ['#c4a7ff'] },
    scene: { washA: '#b794f6', washB: '#f0abfc', washC: '#d8c8ff', petalA: '#eadcff', petalB: '#b794f6', leafA: '#f5c2ff', leafB: '#d58cf0', round: false }
  },
  {
    id: 'forest', name: 'Forest',
    palette: { surfaceHue: 142, surfaceSat: 0.14, swatches: ['#7bc47f'] },
    scene: { washA: '#3f9b5a', washB: '#9acd5a', washC: '#7bd3a0', petalA: '#c9f0b8', petalB: '#6fbf73', leafA: '#e6dc9a', leafB: '#b6a24a', round: false }
  },
  {
    id: 'mocha', name: 'Mocha',
    palette: { surfaceHue: 28, surfaceSat: 0.14, swatches: ['#d9a066'] },
    scene: { washA: '#b97a4a', washB: '#8a5a3a', washC: '#e6b98a', petalA: '#f1d6b8', petalB: '#cf9a66', leafA: '#d9b38a', leafB: '#a8733f', round: true }
  },
  {
    id: 'crimson', name: 'Crimson',
    palette: { surfaceHue: 355, surfaceSat: 0.22, swatches: ['#ff6b7d'] },
    scene: { washA: '#e63950', washB: '#9b1c31', washC: '#ff8fa0', petalA: '#ffb3bf', petalB: '#ff5c72', leafA: '#ff9a8a', leafB: '#d9433a', round: false }
  },
  {
    id: 'arctic', name: 'Arctic',
    palette: { surfaceHue: 210, surfaceSat: 0.12, swatches: ['#88c0d0'] },
    scene: { washA: '#5e81ac', washB: '#88c0d0', washC: '#b48ead', petalA: '#eceff4', petalB: '#a3c4d9', leafA: '#d8dee9', leafB: '#81a1c1', round: true }
  },
  {
    id: 'mono', name: 'Graphite',
    palette: { surfaceHue: 0, surfaceSat: 0, swatches: ['#e6e6e6'] },
    scene: { washA: '#8a8a8a', washB: '#5a5a5a', washC: '#bbbbbb', petalA: '#e8e8e8', petalB: '#999999', leafA: '#cfcfcf', leafB: '#7a7a7a', round: true }
  },
  {
    id: 'noir', name: 'Pure black',
    palette: { surfaceHue: 0, surfaceSat: 0, swatches: ['#f0f0f0'] },
    overrides: { dark: { bg0: '#000000', bg1: '#0a0a0a', bg2: '#161616' } },
    scene: { washA: '#2a2a2a', washB: '#1a1a1a', washC: '#3a3a3a', petalA: '#bfbfbf', petalB: '#6a6a6a', leafA: '#9a9a9a', leafB: '#4a4a4a', round: true }
  }
]

export const PRESET_IDS: readonly string[] = PRESETS.map((p) => p.id)
export const DEFAULT_PRESET_ID = 'sakura'

export function presetById(id: string): ThemePreset {
  return PRESETS.find((p) => p.id === id) ?? (PRESETS[0] as ThemePreset)
}

export function buildPresetTheme(preset: ThemePreset, accent: string | null, mode: ResolvedMode): ThemeTokens {
  return { ...buildTheme(preset.palette, accent, mode), ...(preset.overrides?.[mode] ?? {}) }
}

/** CSS custom properties for the animated background, as 8-digit hex colours (the wash is stronger in light mode). */
export function sceneVars(preset: ThemePreset, mode: ResolvedMode): Record<string, string> {
  const a = mode === 'light' ? ['8c', '6b', 'b3'] : ['4d', '42', '29']
  const s = preset.scene
  return {
    '--scene-sakura': `${s.washA}${a[0]}`,
    '--scene-matcha': `${s.washB}${a[1]}`,
    '--scene-sakura-2': `${s.washC}${a[2]}`,
    '--petal-a': s.petalA,
    '--petal-b': s.petalB,
    '--leaf-a': s.leafA,
    '--leaf-b': s.leafB
  }
}
