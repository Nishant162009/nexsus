import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resolveShortcut, type KeyInput } from './shortcuts.ts'

const k = (key: string, mods: Partial<Omit<KeyInput, 'key'>> = {}): KeyInput => ({
  key, control: false, shift: false, alt: false, meta: false, ...mods
})

test('tab shortcuts', () => {
  assert.deepEqual(resolveShortcut(k('t', { control: true })), { type: 'new-tab' })
  assert.deepEqual(resolveShortcut(k('W', { control: true })), { type: 'close-tab' })
  assert.deepEqual(resolveShortcut(k('Tab', { control: true })), { type: 'next-tab' })
  assert.deepEqual(resolveShortcut(k('Tab', { control: true, shift: true })), { type: 'prev-tab' })
  assert.deepEqual(resolveShortcut(k('1', { control: true })), { type: 'select-tab', index: 0 })
  assert.deepEqual(resolveShortcut(k('9', { control: true })), { type: 'select-tab', index: -1 })
})

test('navigation shortcuts', () => {
  assert.deepEqual(resolveShortcut(k('ArrowLeft', { alt: true })), { type: 'back' })
  assert.deepEqual(resolveShortcut(k('ArrowRight', { alt: true })), { type: 'forward' })
  assert.deepEqual(resolveShortcut(k('F5')), { type: 'reload' })
  assert.deepEqual(resolveShortcut(k('r', { control: true })), { type: 'reload' })
  assert.deepEqual(resolveShortcut(k('l', { control: true })), { type: 'focus-address' })
})

test('zoom and tools', () => {
  assert.deepEqual(resolveShortcut(k('=', { control: true })), { type: 'zoom', direction: 1 })
  assert.deepEqual(resolveShortcut(k('+', { control: true, shift: true })), { type: 'zoom', direction: 1 })
  assert.deepEqual(resolveShortcut(k('-', { control: true })), { type: 'zoom', direction: -1 })
  assert.deepEqual(resolveShortcut(k('0', { control: true })), { type: 'zoom', direction: 0 })
  assert.deepEqual(resolveShortcut(k('I', { control: true, shift: true })), { type: 'devtools' })
  assert.deepEqual(resolveShortcut(k('b', { control: true })), { type: 'toggle-sidebar' })
})

test('ordinary typing and unknown combos are not captured', () => {
  assert.equal(resolveShortcut(k('a')), null)
  assert.equal(resolveShortcut(k('t')), null)
  assert.equal(resolveShortcut(k('c', { control: true })), null)
  assert.equal(resolveShortcut(k('v', { control: true })), null)
  assert.equal(resolveShortcut(k('t', { control: true, meta: true })), null)
})

test('library, workspace and settings shortcuts', () => {
  assert.deepEqual(resolveShortcut(k('d', { control: true })), { type: 'toggle-bookmark' })
  assert.deepEqual(resolveShortcut(k('h', { control: true })), { type: 'open-section', section: 'history' })
  assert.deepEqual(resolveShortcut(k('j', { control: true })), { type: 'open-section', section: 'downloads' })
  assert.deepEqual(resolveShortcut(k(',', { control: true })), { type: 'open-section', section: 'settings' })
  assert.deepEqual(resolveShortcut(k('O', { control: true, shift: true })), { type: 'open-section', section: 'bookmarks' })
  assert.deepEqual(resolveShortcut(k('2', { control: true, alt: true })), { type: 'select-workspace', index: 1 })
  // Ctrl+Alt (AltGr) must never swallow ordinary typing
  assert.equal(resolveShortcut(k('q', { control: true, alt: true })), null)
  assert.equal(resolveShortcut(k('d', { control: true, alt: true })), null)
})

test('reopen closed tab and split-pane focus', () => {
  assert.deepEqual(resolveShortcut(k('T', { control: true, shift: true })), { type: 'reopen-tab' })
  assert.deepEqual(resolveShortcut(k('t', { control: true })), { type: 'new-tab' })
  assert.deepEqual(resolveShortcut(k('ArrowLeft', { control: true, alt: true })), { type: 'focus-split', side: 'left' })
  assert.deepEqual(resolveShortcut(k('ArrowRight', { control: true, alt: true })), { type: 'focus-split', side: 'right' })
  assert.equal(resolveShortcut(k('ArrowLeft', { control: true })), null)
})
