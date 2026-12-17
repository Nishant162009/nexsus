import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWidget, defaultSettings, sanitizeSettings } from './settings.ts'

test('garbage input falls back to defaults', () => {
  for (const bad of [null, undefined, 42, 'x', [], { home: 5 }]) {
    assert.equal(sanitizeSettings(bad).home.widgets.length, defaultSettings().home.widgets.length)
  }
})

test('a valid settings object round-trips unchanged', () => {
  const s = defaultSettings()
  assert.deepEqual(sanitizeSettings(JSON.parse(JSON.stringify(s))), s)
})

test('unknown widget types and duplicate ids are dropped', () => {
  const s = sanitizeSettings({
    home: { widgets: [
      { id: 'a', type: 'clock', x: 1, y: 1, w: 200, h: 100 },
      { id: 'a', type: 'clock', x: 1, y: 1, w: 200, h: 100 },
      { id: 'b', type: 'evil', x: 1, y: 1, w: 200, h: 100 },
      { id: '', type: 'clock' }
    ] }
  })
  assert.deepEqual(s.home.widgets.map((w) => w.id), ['a'])
})

test('an explicitly empty widget list is respected', () => {
  assert.equal(sanitizeSettings({ home: { widgets: [] } }).home.widgets.length, 0)
})

test('numbers are clamped and NaN/Infinity are replaced', () => {
  const [w] = sanitizeSettings({
    home: { widgets: [{ id: 'a', type: 'notes', x: -50, y: Infinity, w: 1, h: 99999, z: NaN, data: { text: 'hi' } }] }
  }).home.widgets
  assert.ok(w)
  assert.equal(w.x, 0)
  assert.equal(w.y, 0)
  assert.equal(w.w, 180)
  assert.equal(w.h, 4000)
  assert.equal(w.z, 0)
})

test('quick links only keep http(s) addresses', () => {
  const [w] = sanitizeSettings({
    home: { widgets: [{ id: 'q', type: 'quicklinks', data: { links: [
      { id: '1', title: 'ok', url: 'https://example.com/' },
      { id: '2', title: 'bad', url: 'javascript:alert(1)' },
      { id: '3', title: 'bad', url: 'file:///C:/x' }
    ] } }] }
  }).home.widgets
  assert.ok(w && w.type === 'quicklinks')
  assert.deepEqual(w.data.links.map((l) => l.id), ['1'])
})

test('text sizes are limited and todo items are cleaned', () => {
  const [w] = sanitizeSettings({
    home: { widgets: [{ id: 't', type: 'todo', data: { items: [{ id: 'x', text: 'a'.repeat(900), done: 'yes' }, { text: '' }, 7] } }] }
  }).home.widgets
  assert.ok(w && w.type === 'todo')
  assert.equal(w.data.items.length, 1)
  assert.equal(w.data.items[0]!.text.length, 500)
  assert.equal(w.data.items[0]!.done, false)
})

test('appearance: invalid colours are rejected', () => {
  const a = sanitizeSettings({ appearance: { accent: 'red', palette: { surfaceHue: 999, surfaceSat: 5, swatches: ['#zzzzzz'] }, wallpaperBlur: 500 } }).appearance
  assert.equal(a.accent, null)
  assert.equal(a.palette, null)
  assert.equal(a.wallpaperBlur, 40)
  const b = sanitizeSettings({ appearance: { accent: '#AABBCC', palette: { surfaceHue: 999, surfaceSat: 5, swatches: ['#8b9cff'] } } }).appearance
  assert.equal(b.accent, '#aabbcc')
  assert.equal(b.palette?.surfaceHue, 360)
  assert.equal(b.palette?.surfaceSat, 1)
})

test('createWidget gives each type its defaults', () => {
  assert.equal(createWidget('notes', 'n', 0, 0, 1).type, 'notes')
  const q = createWidget('quicklinks', 'q', 0, 0, 1)
  assert.ok(q.type === 'quicklinks' && q.data.links.length === 6)
})

test('browser settings: defaults, validation and clamping', () => {
  const d = sanitizeSettings({}).browser
  assert.equal(d.search.engineId, 'duckduckgo')
  assert.equal(d.saveHistory, true)
  assert.equal(d.downloads.folder, null)

  const b = sanitizeSettings({ browser: { search: { engineId: 'custom', customTemplate: 'http://insecure/?q=%s' }, saveHistory: false, downloads: { folder: 'D:\\Stuff', askWhere: true } } }).browser
  assert.equal(b.search.engineId, 'duckduckgo') // invalid custom engine is rejected
  assert.equal(b.saveHistory, false)
  assert.equal(b.downloads.folder, 'D:\\Stuff')
  assert.equal(b.downloads.askWhere, true)

  const c = sanitizeSettings({ browser: { search: { engineId: 'custom', customTemplate: 'https://s.example/?q=%s' }, downloads: { folder: 'x'.repeat(900) } } }).browser
  assert.equal(c.search.engineId, 'custom')
  assert.equal(c.downloads.folder, null)
  assert.equal(sanitizeSettings({ browser: { search: { engineId: 'evil' } } }).browser.search.engineId, 'duckduckgo')
})

test('settings saved before Phase 3 still load (new fields get defaults)', () => {
  const old = { version: 1, home: { widgets: [{ id: 'a', type: 'clock', x: 0, y: 0, w: 200, h: 100, z: 1 }] }, appearance: { palette: null, accent: null, wallpaperBlur: 24 } }
  const s = sanitizeSettings(old)
  assert.equal(s.home.widgets.length, 1)
  assert.equal(s.browser.saveHistory, true)
})

test('new widget types are accepted', () => {
  const s = sanitizeSettings({ home: { widgets: ['bookmarks', 'frequent', 'recent'].map((type, i) => ({ id: `w${i}`, type })) } })
  assert.deepEqual(s.home.widgets.map((w) => w.type), ['bookmarks', 'frequent', 'recent'])
})

test('appearance: theme, density and sidebar are validated', () => {
  const d = sanitizeSettings({}).appearance
  assert.equal(d.themeMode, 'dark')
  assert.equal(d.density, 'comfortable')
  assert.deepEqual(d.sidebar, { position: 'left', width: 224, expanded: true })

  const a = sanitizeSettings({ appearance: { themeMode: 'light', density: 'compact', sidebar: { position: 'right', width: 9999, expanded: false } } }).appearance
  assert.equal(a.themeMode, 'light')
  assert.equal(a.density, 'compact')
  assert.deepEqual(a.sidebar, { position: 'right', width: 320, expanded: false })

  const b = sanitizeSettings({ appearance: { themeMode: 'neon', density: 5, sidebar: { position: 'top', width: 'wide' } } }).appearance
  assert.equal(b.themeMode, 'dark')
  assert.equal(b.density, 'comfortable')
  assert.deepEqual(b.sidebar, { position: 'left', width: 224, expanded: true })
  assert.equal(sanitizeSettings({ appearance: { sidebar: { width: 10 } } }).appearance.sidebar.width, 200)
})

test('startup mode is validated and defaults to restore', () => {
  assert.equal(sanitizeSettings({}).browser.startup, 'restore')
  assert.equal(sanitizeSettings({ browser: { startup: 'home' } }).browser.startup, 'home')
  assert.equal(sanitizeSettings({ browser: { startup: 'whatever' } }).browser.startup, 'restore')
})

test('widget styles are clamped and bad tints dropped', () => {
  const [w] = sanitizeSettings({
    home: { widgets: [{ id: 's', type: 'clock', style: { blur: 999, opacity: -5, radius: 500, tint: 'red', border: false } }] }
  }).home.widgets
  assert.ok(w)
  assert.deepEqual(w.style, { blur: 40, opacity: 0, radius: 32, tint: null, border: false })
})

test('missing style gets defaults', () => {
  const [w] = sanitizeSettings({ home: { widgets: [{ id: 's', type: 'clock' }] } }).home.widgets
  assert.deepEqual(w?.style, { blur: null, opacity: null, radius: 12, tint: null, border: true })
})

test('new widget data is cleaned', () => {
  const { widgets } = sanitizeSettings({
    home: { widgets: [
      { id: 'c', type: 'countdown', data: { title: 'x', date: 'javascript:1' } },
      { id: 'p', type: 'pomodoro', data: { focusMin: 9999, breakMin: 0 } },
      { id: 'w', type: 'worldclock', data: { zones: ['Asia/Tokyo', 'Not/AZone', 5, 'Asia/Tokyo'] } }
    ] }
  }).home
  const [c, p, wc] = widgets
  assert.ok(c?.type === 'countdown' && p?.type === 'pomodoro' && wc?.type === 'worldclock')
  assert.equal(c.data.date, '')
  assert.deepEqual(p.data, { focusMin: 120, breakMin: 1 })
  assert.deepEqual(wc.data.zones, ['Asia/Tokyo'])
})

test('glass opacity is clamped', () => {
  assert.equal(sanitizeSettings({ appearance: { glassOpacity: 900 } }).appearance.glassOpacity, 100)
  assert.equal(sanitizeSettings({}).appearance.glassOpacity, 48)
})

test('widget designs: unknown or missing variant falls back to the default design', () => {
  const s = defaultSettings()
  const clock = s.home.widgets.find((w) => w.type === 'clock')!
  assert.equal(clock.variant, 'digital')
  const raw = JSON.parse(JSON.stringify(s))
  const rawClock = raw.home.widgets.find((w: { type: string }) => w.type === 'clock')
  rawClock.variant = '<script>'
  delete rawClock.data
  const out = sanitizeSettings(raw).home.widgets.find((w) => w.type === 'clock')!
  assert.equal(out.variant, 'digital')
  assert.deepEqual(out.data, { h24: false, seconds: false })
  rawClock.variant = 'flip'
  rawClock.data = { h24: true, seconds: 'yes' }
  const ok = sanitizeSettings(raw).home.widgets.find((w) => w.type === 'clock')!
  assert.equal(ok.variant, 'flip')
  assert.deepEqual(ok.data, { h24: true, seconds: false })
})

test('a design id from another widget type is rejected', () => {
  const w = createWidget('calendar', 'w-x', 0, 0, 1)
  const raw = { ...defaultSettings(), home: { widgets: [{ ...w, variant: 'flip' }] } }
  assert.equal(sanitizeSettings(raw).home.widgets[0]!.variant, 'month')
})

test('layout and look: defaults, valid values kept, junk falls back', () => {
  const d = defaultSettings()
  assert.equal(d.appearance.layout, 'classic')
  assert.equal(d.appearance.look, 'soft')
  const ok = sanitizeSettings({ ...d, appearance: { ...d.appearance, layout: 'zen', look: 'aurora' } })
  assert.equal(ok.appearance.layout, 'zen')
  assert.equal(ok.appearance.look, 'aurora')
  const bad = sanitizeSettings({ ...d, appearance: { ...d.appearance, layout: 'x', look: 5 } })
  assert.equal(bad.appearance.layout, 'classic')
  assert.equal(bad.appearance.look, 'soft')
  // settings saved before these existed still load
  const old = JSON.parse(JSON.stringify(d)); delete old.appearance.layout; delete old.appearance.look
  assert.equal(sanitizeSettings(old).appearance.layout, 'classic')
})
