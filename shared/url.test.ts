import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isWebUrl, resolveInput } from './url.ts'

const url = (input: string) => resolveInput(input)

test('domains get https', () => {
  assert.deepEqual(url('example.com'), { kind: 'url', url: 'https://example.com/' })
  assert.equal(url('github.com/anthropics')?.url, 'https://github.com/anthropics')
  assert.equal(url('example.com:8080/path')?.url, 'https://example.com:8080/path')
})

test('explicit http(s) is kept', () => {
  assert.equal(url('http://example.com')?.url, 'http://example.com/')
  assert.equal(url('HTTP://Example.com')?.url, 'http://example.com/')
  assert.equal(url('http://localhost:3000/a')?.url, 'http://localhost:3000/a')
})

test('local hosts and IPs get http', () => {
  assert.equal(url('localhost:3000')?.url, 'http://localhost:3000/')
  assert.equal(url('192.168.1.1')?.url, 'http://192.168.1.1/')
  assert.equal(url('[::1]:3000')?.url, 'http://[::1]:3000/')
})

test('plain words and sentences are searches', () => {
  assert.equal(url('hello world')?.kind, 'search')
  assert.equal(url('hello world')?.url, 'https://duckduckgo.com/?q=hello%20world')
  assert.equal(url('node')?.kind, 'search')
  assert.equal(url('what is 1.5')?.kind, 'search')
  assert.equal(url('1.5')?.kind, 'search')
})

test('dangerous schemes are never navigated, only searched', () => {
  for (const input of ['javascript:alert(1)', 'file:///C:/Windows/win.ini', 'data:text/html,hi', 'chrome://settings', 'about:blank']) {
    const r = url(input)
    assert.equal(r?.kind, 'search', input)
    assert.ok(r?.url.startsWith('https://duckduckgo.com/'), input)
  }
})

test('empty input is ignored', () => {
  assert.equal(url(''), null)
  assert.equal(url('   '), null)
})

test('isWebUrl', () => {
  assert.equal(isWebUrl('https://a.com'), true)
  assert.equal(isWebUrl('http://a.com'), true)
  assert.equal(isWebUrl('file:///x'), false)
  assert.equal(isWebUrl('javascript:1'), false)
  assert.equal(isWebUrl('nonsense'), false)
})
