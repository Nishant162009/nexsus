import { test } from 'node:test'
import assert from 'node:assert/strict'
import { KNOWN_BROWSERS, isBrowserId, isOpenableUrl } from './externalBrowsers.ts'

test('only known browser ids are accepted', () => {
  assert.ok(isBrowserId('firefox'))
  assert.ok(!isBrowserId('C:\\Windows\\System32\\cmd.exe'))
  assert.ok(!isBrowserId(undefined))
})

test('only web addresses are handed to another program', () => {
  assert.ok(isOpenableUrl('https://example.com/a?b=1'))
  assert.ok(!isOpenableUrl('file:///C:/secret.txt'))
  assert.ok(!isOpenableUrl('javascript:alert(1)'))
  assert.ok(!isOpenableUrl('nexus://settings'))
  assert.ok(!isOpenableUrl('not a url'))
})

test('ids are unique and every browser has a path', () => {
  assert.equal(new Set(KNOWN_BROWSERS.map((b) => b.id)).size, KNOWN_BROWSERS.length)
  assert.ok(KNOWN_BROWSERS.every((b) => b.paths.length > 0 && b.paths.every((p) => p.endsWith('.exe'))))
})
