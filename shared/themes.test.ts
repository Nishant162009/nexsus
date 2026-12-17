import { test } from 'node:test'
import assert from 'node:assert/strict'
import { contrast, hexToRgb } from './color.ts'
import { PRESETS, buildPresetTheme, presetById, sceneVars } from './themes.ts'

const cr = (a: string, b: string): number => contrast(hexToRgb(a.slice(0, 7)), hexToRgb(b.slice(0, 7)))

test('every theme stays readable in dark and light mode', () => {
  for (const preset of PRESETS) {
    for (const mode of ['dark', 'light'] as const) {
      const t = buildPresetTheme(preset, null, mode)
      const where = `${preset.id}/${mode}`
      assert.ok(cr(t.fg, t.bg0) >= 7, `${where}: text on page`)
      assert.ok(cr(t.fg, t.bg2) >= 7, `${where}: text on cards`)
      assert.ok(cr(t.muted, t.bg2) >= 4.5, `${where}: muted text`)
      assert.ok(cr(t.accentFg, t.accent) >= 4.5, `${where}: text on accent`)
    }
  }
})

test('themes are distinct, with unique ids, and unknown ids fall back to the first', () => {
  assert.equal(new Set(PRESETS.map((p) => p.id)).size, PRESETS.length)
  assert.equal(new Set(PRESETS.map((p) => buildPresetTheme(p, null, 'dark').accent)).size, PRESETS.length)
  assert.equal(presetById('nope').id, PRESETS[0]?.id)
})

test('a chosen accent replaces the theme accent', () => {
  assert.equal(buildPresetTheme(presetById('ocean'), '#ff0000', 'dark').accent, '#ff0000')
})

test('scene colours are valid hex', () => {
  for (const preset of PRESETS) for (const mode of ['dark', 'light'] as const) {
    for (const v of Object.values(sceneVars(preset, mode))) assert.match(v, /^#[0-9a-f]{6}([0-9a-f]{2})?$/i)
  }
})
