import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { migrate, MIGRATIONS, openDatabase } from './connection.ts'
import { createRepos } from './index.ts'

const fresh = () => createRepos(openDatabase(':memory:'))

test('workspaces: default, create, rename, remove, never remove the last', () => {
  const r = fresh()
  r.workspaces.ensureDefault()
  r.workspaces.ensureDefault() // idempotent
  assert.deepEqual(r.workspaces.list().map((w) => w.name), ['Personal'])
  assert.equal(r.workspaces.remove('personal'), false)

  const study = r.workspaces.create('  Study   time ', true)
  assert.equal(study.name, 'Study time')
  assert.equal(study.isolated, true)
  r.workspaces.rename(study.id, 'Research')
  assert.deepEqual(r.workspaces.list().map((w) => w.name), ['Personal', 'Research'])
  assert.equal(r.workspaces.remove(study.id), true)
  assert.equal(r.workspaces.list().length, 1)
})

test('workspaces: colour, icon and order are editable and sanitised', () => {
  const r = fresh()
  r.workspaces.ensureDefault()
  const a = r.workspaces.create('A', false)
  const b = r.workspaces.create('B', false)
  r.workspaces.update(a.id, { color: '#6cc4a1', icon: '\u{1F4DA}xyz' })
  const got = r.workspaces.list().find((w) => w.id === a.id)
  assert.equal(got?.color, '#6cc4a1')
  assert.equal(got?.icon, '\u{1F4DA}x') // 2 characters, an emoji counts as one
  r.workspaces.update(a.id, { color: 'url(javascript:1)', icon: '\u0000' })
  assert.deepEqual([r.workspaces.list().find((w) => w.id === a.id)?.color, r.workspaces.list().find((w) => w.id === a.id)?.icon], ['', ''])
  r.workspaces.move(b.id, -1)
  assert.deepEqual(r.workspaces.list().map((w) => w.name), ['Personal', 'B', 'A'])
  r.workspaces.move(b.id, -1)
  r.workspaces.move(b.id, -1) // already first: no change
  assert.deepEqual(r.workspaces.list().map((w) => w.name), ['B', 'Personal', 'A'])
})

test('bookmarks: add, duplicate, validation, move, delete', () => {
  const r = fresh()
  const a = r.bookmarks.add('https://example.com/a', '  Example   A ')
  assert.ok(a)
  assert.equal(a.title, 'Example A')
  assert.equal(r.bookmarks.add('https://example.com/a', 'again')?.id, a.id)
  assert.equal(r.bookmarks.add('javascript:alert(1)', 'x'), null)
  assert.equal(r.bookmarks.add('file:///C:/x', 'x'), null)
  assert.equal(r.bookmarks.add('https://example.com/empty', '   ')?.title, 'example.com')

  const folder = r.bookmarks.createFolder('Reading')
  r.bookmarks.update(a.id, { folderId: folder.id })
  assert.equal(r.bookmarks.list().bookmarks.find((b) => b.id === a.id)?.folderId, folder.id)
  r.bookmarks.update(a.id, { folderId: 'does-not-exist' })
  assert.equal(r.bookmarks.list().bookmarks.find((b) => b.id === a.id)?.folderId, null)

  r.bookmarks.remove(a.id)
  assert.equal(r.bookmarks.findByUrl('https://example.com/a'), null)
})

test('bookmarks: deleting a folder keeps its bookmarks (unfiled)', () => {
  const r = fresh()
  const folder = r.bookmarks.createFolder('Temp')
  const b = r.bookmarks.add('https://example.org/', 'Org', folder.id)
  assert.equal(b?.folderId, folder.id)
  r.bookmarks.removeFolder(folder.id)
  const data = r.bookmarks.list()
  assert.equal(data.folders.length, 0)
  assert.equal(data.bookmarks.length, 1)
  assert.equal(data.bookmarks[0]!.folderId, null)
})

test('history: record, title update, search, paging, remove', () => {
  const r = fresh()
  const id = r.history.record('https://example.com/page', '', 1000)
  r.history.updateTitle(id, 'Hello world')
  r.history.record('https://other.org/50%_off', 'Sale', 2000)
  r.history.record('https://example.com/other', 'Other', 3000)

  const all = r.history.query({ search: '', limit: 10, offset: 0 })
  assert.deepEqual(all.entries.map((e) => e.visitedAt), [3000, 2000, 1000])
  assert.equal(all.hasMore, false)
  assert.equal(r.history.query({ search: 'hello', limit: 10, offset: 0 }).entries.length, 1)
  assert.equal(r.history.query({ search: '50%_', limit: 10, offset: 0 }).entries.length, 1) // wildcards are literal
  assert.equal(r.history.query({ search: '%', limit: 10, offset: 0 }).entries.length, 1)

  const page1 = r.history.query({ search: '', limit: 2, offset: 0 })
  assert.equal(page1.entries.length, 2)
  assert.equal(page1.hasMore, true)
  assert.equal(r.history.query({ search: '', limit: 2, offset: 2 }).hasMore, false)

  r.history.remove(id)
  assert.equal(r.history.query({ search: '', limit: 10, offset: 0 }).entries.length, 2)
})

test('history: clear by range', () => {
  const r = fresh()
  const now = 10 * 24 * 3_600_000
  r.history.record('https://a.com/', 'a', now - 10 * 60_000)
  r.history.record('https://b.com/', 'b', now - 5 * 3_600_000)
  r.history.record('https://c.com/', 'c', now - 3 * 24 * 3_600_000)
  r.history.record('https://d.com/', 'd', now - 9 * 24 * 3_600_000)
  const count = () => r.history.query({ search: '', limit: 50, offset: 0 }).entries.length

  r.history.clear('hour', now)
  assert.equal(count(), 3)
  r.history.clear('day', now)
  assert.equal(count(), 2)
  r.history.clear('week', now)
  assert.equal(count(), 1)
  r.history.clear('all', now)
  assert.equal(count(), 0)
})

test('history: top sites group by origin, recent shows each page once', () => {
  const r = fresh()
  for (let i = 0; i < 3; i++) r.history.record(`https://www.video.com/watch?v=${i}`, `Video ${i}`, 1000 + i)
  r.history.record('https://news.org/a', 'News', 2000)
  r.history.record('https://news.org/a', 'News', 2001)

  const top = r.history.top(5)
  assert.deepEqual(top.map((s) => [s.title, s.visits]), [['video.com', 3], ['news.org', 2]])
  assert.equal(top[0]!.url, 'https://www.video.com/')

  const recent = r.history.recent(10)
  assert.equal(recent.filter((s) => s.url === 'https://news.org/a').length, 1)
  assert.equal(recent[0]!.url, 'https://news.org/a')
})

test('history: prune removes old visits', () => {
  const r = fresh()
  r.history.record('https://old.com/', 'old', 100)
  r.history.record('https://new.com/', 'new', 5000)
  r.history.prune(1000)
  assert.deepEqual(r.history.query({ search: '', limit: 10, offset: 0 }).entries.map((e) => e.title), ['new'])
})

test('downloads: upsert, list, interrupted on restart, clear finished', () => {
  const r = fresh()
  const base = { url: 'https://x.com/f.zip', filename: 'f.zip', path: 'C:\\d\\f.zip', totalBytes: 100, receivedBytes: 10, risky: false }
  r.downloads.upsert({ ...base, id: 'a', state: 'progressing', startedAt: 1 })
  r.downloads.upsert({ ...base, id: 'b', state: 'completed', receivedBytes: 100, startedAt: 2 })
  r.downloads.upsert({ ...base, id: 'c', state: 'paused', risky: true, startedAt: 3 })
  r.downloads.upsert({ ...base, id: 'a', state: 'progressing', receivedBytes: 50, startedAt: 1 }) // update in place

  assert.deepEqual(r.downloads.list().map((d) => d.id), ['c', 'b', 'a'])
  assert.equal(r.downloads.list().find((d) => d.id === 'a')?.receivedBytes, 50)
  assert.equal(r.downloads.list().find((d) => d.id === 'c')?.risky, true)

  r.downloads.markInterrupted()
  assert.deepEqual(r.downloads.list().map((d) => d.state), ['interrupted', 'completed', 'interrupted'])
  r.downloads.clearFinished()
  assert.equal(r.downloads.list().length, 0)
})

test('migrations are idempotent', () => {
  const db = openDatabase(':memory:')
  const row = db.prepare('PRAGMA user_version').get() as unknown as { user_version: number }
  assert.equal(row.user_version, MIGRATIONS.length)
  assert.equal(row.user_version, 3)
  migrate(db) // running again changes nothing
  assert.equal((db.prepare('PRAGMA user_version').get() as unknown as { user_version: number }).user_version, 3)
})

test('a database from the previous version upgrades without losing data', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(MIGRATIONS[0]!)
  db.exec('PRAGMA user_version = 1')
  db.prepare("INSERT INTO bookmarks (id, folder_id, title, url, position, created_at) VALUES ('b', NULL, 'Old', 'https://old.com/', 0, 1)").run()

  migrate(db)
  assert.equal((db.prepare('PRAGMA user_version').get() as unknown as { user_version: number }).user_version, 3)
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM bookmarks').get() as unknown as { n: number }).n, 1)
  assert.doesNotThrow(() => db.prepare('SELECT * FROM kv').all())
  assert.doesNotThrow(() => db.prepare('SELECT * FROM extensions').all())
})

test('kv: get, overwrite, delete', () => {
  const r = fresh()
  assert.equal(r.kv.get('session'), null)
  r.kv.set('session', '{"a":1}')
  r.kv.set('session', '{"a":2}')
  assert.equal(r.kv.get('session'), '{"a":2}')
  r.kv.delete('session')
  assert.equal(r.kv.get('session'), null)
})

test('extensions: add once per folder, list in order, remove', () => {
  const r = fresh()
  const a = r.extensions.add('C:\\ext\\a', 'Alpha', '1.0')
  const again = r.extensions.add('C:\\ext\\a', 'Alpha 2', '2.0')
  assert.equal(again.id, a.id)
  r.extensions.add('C:\\ext\\b', 'Beta', '1.0')
  assert.deepEqual(r.extensions.list().map((e) => e.name), ['Alpha', 'Beta'])
  assert.equal(r.extensions.findByPath('C:\\ext\\b')?.name, 'Beta')
  r.extensions.remove(a.id)
  assert.deepEqual(r.extensions.list().map((e) => e.name), ['Beta'])
})

test('history: removeHost deletes a host and its subdomains only', () => {
  const r = fresh()
  r.history.record('https://example.com/a', 'A', 1000)
  r.history.record('https://mail.example.com/b', 'B', 2000)
  r.history.record('https://badexample.com/c', 'C', 3000)
  r.history.removeHost('example.com')
  assert.deepEqual(r.history.origins().sort(), ['https://badexample.com'])
})

test('history: a late title for a deleted page changes nothing', () => {
  const r = fresh()
  const first = r.history.record('https://old.test/', '', 1000)
  r.history.clear('all')
  r.history.record('https://new.test/', 'New', 2000)
  r.history.updateTitle(first, 'Late title from the old tab', 'https://old.test/')
  assert.equal(r.history.query({ search: '', limit: 10, offset: 0 }).entries[0]?.title, 'New')
})
