import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaultAiSettings, normalizeOllamaUrl, sanitizeAiSettings, sanitizeHistory } from './ai.ts'
import { defaultSettings, sanitizeSettings } from './settings.ts'
import { resolveShortcut } from './shortcuts.ts'

test('Ollama URL: only addresses on this computer are accepted', () => {
  assert.equal(normalizeOllamaUrl('http://127.0.0.1:11434'), 'http://127.0.0.1:11434')
  assert.equal(normalizeOllamaUrl('localhost:11434'), 'http://localhost:11434')
  assert.equal(normalizeOllamaUrl('http://[::1]:11434/api/tags'), 'http://[::1]:11434')
  assert.equal(normalizeOllamaUrl('https://127.0.0.5'), 'https://127.0.0.5')
  for (const bad of [
    'http://evil.example.com', 'http://192.168.1.5:11434', 'http://10.0.0.1', 'http://127.0.0.1.evil.com',
    'http://localhost.evil.com', 'file:///etc/passwd', 'javascript:alert(1)', 'ftp://127.0.0.1',
    'http://user:pw@127.0.0.1', '', '   ', 5, null, undefined, {}, 'x'.repeat(300)
  ]) {
    assert.equal(normalizeOllamaUrl(bad), null, String(bad))
  }
})

test('AI settings: garbage becomes defaults and numbers are clamped', () => {
  assert.deepEqual(sanitizeAiSettings(null), defaultAiSettings())
  assert.deepEqual(sanitizeAiSettings('x'), defaultAiSettings())
  const s = sanitizeAiSettings({
    enabled: false, provider: 'openai', model: '  llama3.2\u0000\n ', ollamaUrl: 'http://evil.example.com',
    contextSize: 10, sendPageContent: false, keepHistory: false
  })
  assert.equal(s.enabled, false)
  assert.equal(s.provider, 'ollama') // unknown providers are not accepted
  assert.equal(s.model, 'llama3.2')
  assert.equal(s.ollamaUrl, 'http://127.0.0.1:11434')
  assert.equal(s.contextSize, 2048)
  assert.equal(s.sendPageContent, false)
  assert.equal(s.keepHistory, false)
  assert.equal(sanitizeAiSettings({ contextSize: 1e12 }).contextSize, 131072)
  assert.equal(sanitizeAiSettings({ contextSize: NaN }).contextSize, 8192)
  assert.equal(sanitizeAiSettings({ model: 'm'.repeat(500) }).model.length, 120)
})

test('AI settings are part of the saved settings and survive a round trip', () => {
  const s = defaultSettings()
  assert.deepEqual(s.ai, defaultAiSettings())
  assert.deepEqual(sanitizeSettings(JSON.parse(JSON.stringify(s))), s)
  const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown>
  delete old.ai // settings files written before Phase 5
  assert.deepEqual(sanitizeSettings(old).ai, defaultAiSettings())
})

test('history from disk: malformed entries are dropped and sizes capped', () => {
  const out = sanitizeHistory([
    { id: 'a', role: 'user', content: 'hi', at: 1 },
    { role: 'system', content: 'x' },
    { role: 'assistant', content: 5 },
    null, 'x',
    { role: 'assistant', content: 'y'.repeat(50000), at: 'bad', contextLabel: 'Page: t' }
  ])
  assert.equal(out.length, 2)
  assert.equal(out[1]?.content.length, 20000)
  assert.equal(out[1]?.at, 0)
  assert.equal(out[1]?.contextLabel, 'Page: t')
  assert.deepEqual(sanitizeHistory('nope'), [])
  assert.equal(sanitizeHistory(Array.from({ length: 200 }, () => ({ role: 'user', content: 'q' }))).length, 60)
})

test('Ctrl+Shift+A toggles the assistant', () => {
  const key = { key: 'A', control: true, shift: true, alt: false, meta: false }
  assert.deepEqual(resolveShortcut(key), { type: 'toggle-ai' })
  assert.equal(resolveShortcut({ ...key, shift: false }), null)
})
