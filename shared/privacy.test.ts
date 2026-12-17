import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dnsConfig, hostMatches, isThirdParty, normalizeHost, sanitizePrivacy, siteOf } from './privacy.ts'

test('garbage becomes defaults and values are limited', () => {
  assert.deepEqual(sanitizePrivacy(7), { clearOnExit: false, keepSites: [], cookies: 'allow', dns: 'off', adBlock: true, adAllow: [], customBlock: [], redirects: [] })
  const p = sanitizePrivacy({ clearOnExit: true, cookies: 'evil', dns: 'http://evil.test', keepSites: ['https://www.Example.com/x', 'example.com', 'not a host', 5] })
  assert.equal(p.clearOnExit, true)
  assert.equal(p.cookies, 'allow')
  assert.equal(p.dns, 'off')
  assert.deepEqual(p.keepSites, ['example.com'])
})

test('normalizeHost', () => {
  assert.equal(normalizeHost('https://www.github.com/a/b'), 'github.com')
  assert.equal(normalizeHost('Accounts.Google.com'), 'accounts.google.com')
  assert.equal(normalizeHost('javascript:alert(1)'), null)
  assert.equal(normalizeHost(''), null)
})

test('host matching includes subdomains but not look-alikes', () => {
  assert.ok(hostMatches('.mail.example.com', 'example.com'))
  assert.ok(hostMatches('example.com', 'example.com'))
  assert.ok(!hostMatches('badexample.com', 'example.com'))
  assert.ok(!hostMatches('example.com.evil.test', 'example.com'))
})

test('site and third-party detection', () => {
  assert.equal(siteOf('a.b.example.com'), 'example.com')
  assert.equal(siteOf('www.bbc.co.uk'), 'bbc.co.uk')
  assert.ok(!isThirdParty('https://cdn.example.com/a.js', 'https://www.example.com/'))
  assert.ok(isThirdParty('https://tracker.test/p.gif', 'https://www.example.com/'))
  assert.ok(isThirdParty('https://other.co.uk/', 'https://www.bbc.co.uk/'))
  assert.ok(!isThirdParty('https://x.test/', 'nexus://home'))
})

test('dns config uses only the fixed provider list', () => {
  assert.deepEqual(dnsConfig('off'), { secureDnsMode: 'off', secureDnsServers: [] })
  assert.deepEqual(dnsConfig('cloudflare'), { secureDnsMode: 'secure', secureDnsServers: ['https://cloudflare-dns.com/dns-query'] })
})
