import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseRange, sniffWallpaper } from './wallpaper.ts'

const bytes = (...v: number[]): Uint8Array => Uint8Array.from([...v, ...Array(16).fill(0)])
const text = (s: string, at = 0): Uint8Array => {
  const b = new Uint8Array(64)
  b.set([...s].map((c) => c.charCodeAt(0)), at)
  return b
}

test('sniffs the real type from the first bytes', () => {
  assert.equal(sniffWallpaper(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime, 'image/jpeg')
  assert.equal(sniffWallpaper(bytes(0x89, 0x50, 0x4e, 0x47))?.kind, 'image')
  assert.equal(sniffWallpaper(text('GIF89a'))?.kind, 'animated')
  const webp = text('RIFF')
  webp.set([...'WEBP'].map((c) => c.charCodeAt(0)), 8)
  assert.equal(sniffWallpaper(webp)?.mime, 'image/webp')
  assert.equal(sniffWallpaper(text('ftypisom', 4))?.mime, 'video/mp4')
  assert.equal(sniffWallpaper(bytes(0x1a, 0x45, 0xdf, 0xa3))?.mime, 'video/webm')
})

test('refuses everything else, whatever the extension', () => {
  assert.equal(sniffWallpaper(text('<svg xmlns="http://www.w3.org/2000/svg"/>')), null)
  assert.equal(sniffWallpaper(text('MZ executable')), null)
  assert.equal(sniffWallpaper(new Uint8Array(3)), null)
})

test('range parsing', () => {
  assert.equal(parseRange(null, 100), null)
  assert.deepEqual(parseRange('bytes=0-9', 100), { start: 0, end: 9 })
  assert.deepEqual(parseRange('bytes=90-', 100), { start: 90, end: 99 })
  assert.deepEqual(parseRange('bytes=50-5000', 100), { start: 50, end: 99 })
  assert.deepEqual(parseRange('bytes=-10', 100), { start: 90, end: 99 })
  assert.equal(parseRange('bytes=100-', 100), 'invalid')
  assert.equal(parseRange('bytes=9-2', 100), 'invalid')
  assert.equal(parseRange('bytes=0-1,5-6', 100), 'invalid')
  assert.equal(parseRange('items=0-1', 100), 'invalid')
})
