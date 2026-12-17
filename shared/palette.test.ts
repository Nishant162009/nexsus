import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contrast, hexToRgb, rgbToHsl } from './color.ts'
import { buildTheme, extractPalette } from './palette.ts'

/** Build an RGBA buffer of n identical pixels followed by m identical pixels. */
function image(parts: Array<[number, [number, number, number]]>): Uint8ClampedArray {
  const total = parts.reduce((a, [n]) => a + n, 0)
  const out = new Uint8ClampedArray(total * 4)
  let p = 0
  for (const [n, [r, g, b]] of parts) for (let i = 0; i < n; i++) { out[p++] = r; out[p++] = g; out[p++] = b; out[p++] = 255 }
  return out
}

const hueOf = (hex: string): number => rgbToHsl(hexToRgb(hex)).h
const near = (a: number, b: number, tol: number): boolean => Math.min(Math.abs(a - b), 360 - Math.abs(a - b)) <= tol

test('vivid purple wallpaper gives a purple accent and purple-tinted surfaces', () => {
  const p = extractPalette(image([[3000, [150, 110, 220]], [1000, [30, 30, 50]]]))
  assert.ok(near(hueOf(p.swatches[0]!), 262, 15), p.swatches[0])
  assert.ok(near(p.surfaceHue, 262, 15), String(p.surfaceHue))
})

test('red wallpaper gives a red-ish accent', () => {
  const p = extractPalette(image([[4000, [210, 40, 60]]]))
  assert.ok(near(hueOf(p.swatches[0]!), 350, 15), p.swatches[0])
})

test('grayscale wallpaper falls back to a neutral theme with one swatch', () => {
  const p = extractPalette(image([[4000, [128, 128, 128]]]))
  assert.equal(p.swatches.length, 1)
  assert.equal(p.surfaceSat, 0.04)
})

test('distinct swatches are at least 28 degrees apart', () => {
  const p = extractPalette(image([[1000, [220, 60, 60]], [1000, [60, 200, 90]], [1000, [70, 90, 230]], [1000, [230, 200, 60]]]))
  assert.ok(p.swatches.length >= 3)
  for (let i = 0; i < p.swatches.length; i++)
    for (let j = i + 1; j < p.swatches.length; j++)
      assert.ok(!near(hueOf(p.swatches[i]!), hueOf(p.swatches[j]!), 27))
})

test('empty or transparent image returns the default palette', () => {
  assert.equal(extractPalette(new Uint8ClampedArray(0)).swatches.length, 1)
  assert.equal(extractPalette(new Uint8ClampedArray([255, 0, 0, 0])).swatches.length, 1)
})

const IMAGES = [
  image([[4000, [150, 110, 220]]]),
  image([[4000, [255, 205, 210]]]), // pale pink
  image([[4000, [90, 105, 95]]]), // foggy green-grey
  image([[4000, [250, 250, 250]]]), // white
  image([[4000, [5, 5, 5]]]), // near black
  image([[4000, [240, 220, 60]]]) // yellow: hard to read on light backgrounds
]

for (const mode of ['dark', 'light'] as const) {
  test(`${mode} theme: all text and accents are readable`, () => {
    for (const img of IMAGES) {
      const t = buildTheme(extractPalette(img), null, mode)
      const c = (a: string, b: string): number => contrast(hexToRgb(a), hexToRgb(b))
      assert.ok(c(t.fg, t.bg1) >= 7, `fg on bg1 (${t.fg} ${t.bg1})`)
      assert.ok(c(t.fg, t.bg0) >= 7, 'fg on bg0')
      assert.ok(c(t.muted, t.bg2) >= 4.5, `muted on bg2 (${t.muted} ${t.bg2})`)
      assert.ok(c(t.muted, t.bg1) >= 4.5, 'muted on bg1')
      assert.ok(c(t.accentFg, t.accent) >= 4.5, 'text on accent')
      assert.ok(c(t.accent, t.bg1) >= 3, `accent on bg1 (${t.accent} ${t.bg1})`)
      assert.ok(c(t.danger, t.bg1) >= 4.5, 'danger text')
      assert.ok(c(t.warn, t.bg1) >= 4.5, 'warn text')
      assert.ok(c(t.warn, t.bg2) >= 4.5, 'warn on bg2')
      assert.match(t.bg0, /^#[0-9a-f]{6}$/)
    }
  })
}

test('light surfaces are light, dark surfaces are dark', () => {
  const p = extractPalette(IMAGES[0]!)
  const lum = (hex: string): number => rgbToHsl(hexToRgb(hex)).l
  assert.ok(lum(buildTheme(p, null, 'light').bg1) > 0.9)
  assert.ok(lum(buildTheme(p, null, 'dark').bg1) < 0.2)
})

test('accent override wins and text on it stays readable in both modes', () => {
  const p = extractPalette(IMAGES[0]!)
  for (const mode of ['dark', 'light'] as const) {
    for (const accent of ['#ff0000', '#000000', '#ffffff', '#00ff00', '#767676']) {
      const t = buildTheme(p, accent, mode)
      assert.equal(t.accent, accent)
      assert.ok(contrast(hexToRgb(t.accentFg), hexToRgb(t.accent)) >= 4.5, `${mode} ${accent}`)
    }
  }
  assert.notEqual(buildTheme(p, 'not-a-colour').accent, 'not-a-colour')
})
