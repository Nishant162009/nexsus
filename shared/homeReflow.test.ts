import { test } from 'node:test'
import assert from 'node:assert/strict'
import { needsReflow, reflow, type Box } from './homeReflow.ts'

const boxes: Box[] = [
  { id: 'search', x: 100, y: 40, w: 520, h: 72 },
  { id: 'clock', x: 700, y: 40, w: 238, h: 120 },
  { id: 'notes', x: 100, y: 200, w: 246, h: 214 }
]

test('a wide window needs no reflow, a narrow one does', () => {
  assert.equal(needsReflow(boxes, 1280), false)
  assert.equal(needsReflow(boxes, 820), true)
})

test('reflowed widgets stay inside the width and never overlap', () => {
  const width = 600
  const { frames, height } = reflow(boxes, width)
  const list = [...frames.values()]
  for (const f of list) assert.ok(f.x >= 0 && f.x + f.w <= width, `${f.id} inside`)
  for (let i = 0; i < list.length; i++)
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i]!, b = list[j]!
      const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
      assert.ok(!overlap, `${a.id} and ${b.id} overlap`)
    }
  assert.ok(height >= Math.max(...list.map((f) => f.y + f.h)))
})

test('a widget wider than the window shrinks to fit', () => {
  const { frames } = reflow([{ id: 'a', x: 0, y: 0, w: 900, h: 80 }], 400)
  assert.equal(frames.get('a')!.w, 384)
})
