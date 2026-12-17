import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clampRatio, splitRects, SPLIT_GAP, SPLIT_MARKER } from './split.ts'

test('panes plus gap fill the width exactly', () => {
  for (const [width, ratio] of [[1000, 0.5], [833, 0.37], [901, 0.8], [640, 0.2]] as const) {
    const { left, right } = splitRects({ x: 10, y: 5, width, height: 600 }, ratio)
    assert.equal(left.width + SPLIT_GAP + right.width, width)
    assert.equal(left.x, 10)
    assert.equal(right.x, 10 + left.width + SPLIT_GAP)
  }
})

test('panes leave room for the marker strip', () => {
  const { left, right } = splitRects({ x: 0, y: 0, width: 800, height: 500 }, 0.5)
  assert.equal(left.y, SPLIT_MARKER)
  assert.equal(left.height, 500 - SPLIT_MARKER)
  assert.deepEqual([left.y, left.height], [right.y, right.height])
})

test('ratio is clamped and bad values fall back to half', () => {
  assert.equal(clampRatio(0.01), 0.2)
  assert.equal(clampRatio(5), 0.8)
  assert.equal(clampRatio(NaN), 0.5)
  assert.equal(clampRatio(Infinity), 0.5)
})

test('tiny areas never produce negative sizes', () => {
  const { left, right } = splitRects({ x: 0, y: 0, width: 3, height: 2 }, 0.5)
  for (const r of [left, right]) assert.ok(r.width >= 0 && r.height >= 0)
})
