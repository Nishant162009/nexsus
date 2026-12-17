import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SwipeDetector } from './swipe.ts'

function run(deltas: Array<[number, number]>, step = 16, start = 1000): Array<string | null> {
  const d = new SwipeDetector()
  return deltas.map(([x, y], i) => d.feed(x, y, start + i * step))
}

test('a long sideways swipe fires exactly once', () => {
  const out = run(Array.from({ length: 30 }, () => [20, 1] as [number, number]))
  assert.equal(out.filter((r) => r === 'start').length, 1)
})

test('direction follows the sign', () => {
  assert.ok(run(Array.from({ length: 30 }, () => [-20, 0] as [number, number])).includes('end'))
})

test('a vertical scroll never fires', () => {
  assert.ok(run(Array.from({ length: 60 }, () => [2, 40] as [number, number])).every((r) => r === null))
})

test('a short nudge does not fire', () => {
  assert.ok(run(Array.from({ length: 5 }, () => [10, 0] as [number, number])).every((r) => r === null))
})

test('inertia after a swipe does not fire again, but a new swipe after a pause does', () => {
  const d = new SwipeDetector()
  let t = 1000
  let fires = 0
  for (let i = 0; i < 60; i++) if (d.feed(20, 0, (t += 16))) fires++
  assert.equal(fires, 1)
  t += 600
  for (let i = 0; i < 30; i++) if (d.feed(20, 0, (t += 16))) fires++
  assert.equal(fires, 2)
})
