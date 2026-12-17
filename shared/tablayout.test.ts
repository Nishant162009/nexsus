import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildTabList } from './tablayout.ts'
import type { TabGroup, TabState } from './tabs.ts'

const tab = (id: string, extra: Partial<TabState> = {}): TabState => ({
  id, workspaceId: 'w', pinned: false, groupId: null, title: id, url: `https://${id}.com/`,
  faviconUrl: null, isLoading: false, canGoBack: false, canGoForward: false, error: null, blocked: 0, ...extra
})
const group = (id: string): TabGroup => ({ id, workspaceId: 'w', name: id, color: 'blue', collapsed: false })

test('pinned tabs come first, in their own item', () => {
  const items = buildTabList([tab('a'), tab('p1', { pinned: true }), tab('b'), tab('p2', { pinned: true })], [])
  assert.equal(items[0]!.kind, 'pinned')
  assert.deepEqual(items[0]!.kind === 'pinned' && items[0]!.tabs.map((t) => t.id), ['p1', 'p2'])
  assert.deepEqual(items.slice(1).map((i) => i.kind === 'tab' && i.tab.id), ['a', 'b'])
})

test('grouped tabs are collected under one group item at its first position', () => {
  const items = buildTabList(
    [tab('a'), tab('g1', { groupId: 'G' }), tab('g2', { groupId: 'G' }), tab('b')],
    [group('G')]
  )
  assert.deepEqual(items.map((i) => i.kind), ['tab', 'group', 'tab'])
  const g = items[1]!
  assert.ok(g.kind === 'group')
  assert.deepEqual(g.tabs.map((t) => t.id), ['g1', 'g2'])
})

test('a tab pointing at a missing group is shown as a normal tab', () => {
  const items = buildTabList([tab('a', { groupId: 'gone' })], [])
  assert.deepEqual(items.map((i) => i.kind), ['tab'])
})

test('pinned tabs ignore any group id', () => {
  const items = buildTabList([tab('p', { pinned: true, groupId: 'G' })], [group('G')])
  assert.deepEqual(items.map((i) => i.kind), ['pinned'])
})

test('empty input gives an empty list', () => {
  assert.deepEqual(buildTabList([], []), [])
})
