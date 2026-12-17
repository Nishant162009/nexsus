import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getSearchTemplate, isValidSearchTemplate } from './search.ts'

test('known engines resolve to their template', () => {
  assert.equal(getSearchTemplate({ engineId: 'google', customTemplate: '' }), 'https://www.google.com/search?q=%s')
  assert.equal(getSearchTemplate({ engineId: 'duckduckgo', customTemplate: '' }), 'https://duckduckgo.com/?q=%s')
})

test('unknown engine falls back to the default', () => {
  assert.equal(getSearchTemplate({ engineId: 'nope', customTemplate: '' }), 'https://duckduckgo.com/?q=%s')
})

test('custom templates must be https and contain %s', () => {
  assert.equal(isValidSearchTemplate('https://example.com/?q=%s'), true)
  assert.equal(isValidSearchTemplate('http://example.com/?q=%s'), false)
  assert.equal(isValidSearchTemplate('https://example.com/'), false)
  assert.equal(isValidSearchTemplate('javascript:%s'), false)
  assert.equal(isValidSearchTemplate('https://example.com/?q=%s' + 'x'.repeat(400)), false)
  assert.equal(getSearchTemplate({ engineId: 'custom', customTemplate: 'https://s.example/?q=%s' }), 'https://s.example/?q=%s')
  assert.equal(getSearchTemplate({ engineId: 'custom', customTemplate: 'bad' }), 'https://duckduckgo.com/?q=%s')
})
