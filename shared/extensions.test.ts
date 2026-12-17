import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describePermission, parseManifest } from './extensions.ts'

test('rejects things that are not extension manifests', () => {
  for (const bad of [null, 'x', [], {}, { manifest_version: 1 }, { manifest_version: '3' }]) {
    assert.equal(parseManifest(bad, 'f').ok, false)
  }
})

test('reads a simple MV3 extension', () => {
  const r = parseManifest({
    manifest_version: 3, name: 'Dark Reader Lite', version: '1.2.3', description: 'Makes pages dark',
    permissions: ['storage', 'activeTab'], host_permissions: ['https://example.com/*']
  }, 'folder')
  assert.ok(r.ok)
  assert.equal(r.preview.name, 'Dark Reader Lite')
  assert.deepEqual(r.preview.apis, ['storage', 'activeTab'])
  assert.deepEqual(r.preview.hosts, ['https://example.com/*'])
  assert.equal(r.preview.broadAccess, false)
})

test('MV2 mixes hosts into permissions; content script matches count as hosts', () => {
  const r = parseManifest({
    manifest_version: 2, name: 'x', version: '1', permissions: ['tabs', 'https://a.com/*', '<all_urls>'],
    content_scripts: [{ matches: ['https://b.com/*'] }]
  }, 'f')
  assert.ok(r.ok)
  assert.deepEqual(r.preview.apis, ['tabs'])
  assert.deepEqual(r.preview.hosts.sort(), ['<all_urls>', 'https://a.com/*', 'https://b.com/*'].sort())
  assert.equal(r.preview.broadAccess, true)
})

test('broad access is detected from content scripts too', () => {
  const r = parseManifest({ manifest_version: 3, name: 'x', version: '1', content_scripts: [{ matches: ['*://*/*'] }] }, 'f')
  assert.ok(r.ok && r.preview.broadAccess)
})

test('localised names fall back to the folder name', () => {
  const r = parseManifest({ manifest_version: 3, name: '__MSG_appName__', version: '1', description: '__MSG_desc__' }, 'my-ext')
  assert.ok(r.ok)
  assert.equal(r.preview.name, 'my-ext')
  assert.equal(r.preview.description, '')
})

test('lists are de-duplicated, capped and ignore junk', () => {
  const many = Array.from({ length: 200 }, (_, i) => `https://h${i}.com/*`)
  const r = parseManifest({ manifest_version: 3, name: 'x', version: '1', permissions: ['tabs', 'tabs', 5, null], host_permissions: many }, 'f')
  assert.ok(r.ok)
  assert.deepEqual(r.preview.apis, ['tabs'])
  assert.equal(r.preview.hosts.length, 50)
})

test('permission descriptions are readable, unknown ones pass through', () => {
  assert.equal(describePermission('cookies'), 'Read and change cookies')
  assert.equal(describePermission('somethingNew'), 'somethingNew')
})
