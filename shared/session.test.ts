import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeSession } from './session.ts'

const WS = ['personal', 'study']
const tab = (id: string, extra: Record<string, unknown> = {}) => ({ id, workspaceId: 'personal', url: `https://${id}.com/`, title: id, ...extra })

test('non-objects give null', () => {
  for (const bad of [null, undefined, 5, 'x', []]) assert.equal(sanitizeSession(bad, WS), null)
})

test('a valid session round-trips', () => {
  const raw = {
    version: 1, activeWorkspaceId: 'study', activeTabByWorkspace: { personal: 'a', study: 's' },
    tabs: [tab('a'), tab('b', { groupId: 'G' }), tab('s', { workspaceId: 'study', pinned: true })],
    groups: [{ id: 'G', workspaceId: 'personal', name: 'Work', color: 'blue', collapsed: true }]
  }
  const s = sanitizeSession(JSON.parse(JSON.stringify(raw)), WS)!
  assert.equal(s.tabs.length, 3)
  assert.equal(s.tabs[1]!.groupId, 'G')
  assert.equal(s.groups[0]!.collapsed, true)
  assert.equal(s.activeWorkspaceId, 'study')
  assert.deepEqual(s.activeTabByWorkspace, { personal: 'a', study: 's' })
})

test('unsafe, blank, duplicate and orphaned tabs are dropped', () => {
  const s = sanitizeSession({
    tabs: [
      tab('ok'),
      tab('js', { url: 'javascript:alert(1)' }),
      tab('file', { url: 'file:///C:/x' }),
      tab('blank', { url: '' }),
      tab('ok'), // duplicate id
      tab('gone', { workspaceId: 'deleted' })
    ]
  }, WS)!
  assert.deepEqual(s.tabs.map((t) => t.id), ['ok'])
})

test('groups: unknown colours fall back, empty groups vanish, cross-workspace membership is cleared', () => {
  const s = sanitizeSession({
    tabs: [tab('a', { groupId: 'G1' }), tab('b', { groupId: 'G2' }), tab('c', { groupId: 'nope' })],
    groups: [
      { id: 'G1', workspaceId: 'personal', color: 'neon' },
      { id: 'G2', workspaceId: 'study', color: 'red' }, // tab b lives in 'personal' -> membership invalid
      { id: 'G3', workspaceId: 'personal', color: 'red' } // empty
    ]
  }, WS)!
  assert.deepEqual(s.groups.map((g) => [g.id, g.color]), [['G1', 'grey']])
  assert.deepEqual(s.tabs.map((t) => t.groupId), ['G1', null, null])
})

test('pinned tabs never keep a group', () => {
  const s = sanitizeSession({ tabs: [tab('a', { pinned: true, groupId: 'G' })], groups: [{ id: 'G', workspaceId: 'personal' }] }, WS)!
  assert.equal(s.tabs[0]!.groupId, null)
  assert.equal(s.groups.length, 0)
})

test('active references must point at saved tabs of that workspace', () => {
  const s = sanitizeSession({
    activeWorkspaceId: 'ghost',
    activeTabByWorkspace: { personal: 'a', study: 'a', other: 'a', x: 5 },
    tabs: [tab('a')]
  }, WS)!
  assert.equal(s.activeWorkspaceId, null)
  assert.deepEqual(s.activeTabByWorkspace, { personal: 'a' })
})

test('favicons must be https and sizes are capped', () => {
  const s = sanitizeSession({ tabs: [tab('a', { faviconUrl: 'http://x.com/i.png', title: 't'.repeat(900) }), tab('b', { faviconUrl: 'https://x.com/i.png' })] }, WS)!
  assert.equal(s.tabs[0]!.faviconUrl, null)
  assert.equal(s.tabs[0]!.title.length, 300)
  assert.equal(s.tabs[1]!.faviconUrl, 'https://x.com/i.png')
})
