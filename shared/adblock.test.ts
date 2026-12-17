import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isBlockedHost, parseHostList, redirectFor, sanitizeRedirects } from './adblock.ts'
import { sanitizePrivacy } from './privacy.ts'

const set = parseHostList('# comment\nads.example.com\n\ntracker.test\n')

test('host list parsing and matching', () => {
  assert.ok(isBlockedHost('tracker.test', set))
  assert.ok(isBlockedHost('cdn.tracker.test', set))
  assert.ok(isBlockedHost('ADS.example.com', set))
  assert.ok(!isBlockedHost('example.com', set), 'the parent of a blocked host is not blocked')
  assert.ok(!isBlockedHost('nottracker.test', set))
  assert.ok(!isBlockedHost('com', new Set(['com'])), 'a bare TLD is never matched')
})

test('redirect rules are cleaned: no loops, chains or junk', () => {
  const rules = sanitizeRedirects([
    { from: 'https://www.Reddit.com/x', to: 'old.reddit.com' },
    { from: 'a.test', to: 'b.test' },
    { from: 'b.test', to: 'a.test' },
    { from: 'same.test', to: 'same.test' },
    { from: 'javascript:alert(1)', to: 'x.test' },
    'nope'
  ])
  assert.deepEqual(rules, [{ from: 'reddit.com', to: 'old.reddit.com' }])
})

test('redirect keeps path, query and hash, and only matches the exact host or www', () => {
  const rules = [{ from: 'reddit.com', to: 'old.reddit.com' }]
  assert.equal(redirectFor('https://www.reddit.com/r/rust/?sort=new#top', rules), 'https://old.reddit.com/r/rust/?sort=new#top')
  assert.equal(redirectFor('http://reddit.com/', rules), 'https://old.reddit.com/')
  assert.equal(redirectFor('https://old.reddit.com/r/rust', rules), null, 'the target is not redirected again')
  assert.equal(redirectFor('https://notreddit.com/', rules), null)
  assert.equal(redirectFor('file:///etc/passwd', rules), null)
})

test('ad blocker settings default on and are cleaned', () => {
  const p = sanitizePrivacy({ adBlock: false, adAllow: ['https://News.site/a', 'bad host'], customBlock: ['x.test', 5] })
  assert.equal(p.adBlock, false)
  assert.deepEqual(p.adAllow, ['news.site'])
  assert.deepEqual(p.customBlock, ['x.test'])
  assert.equal(sanitizePrivacy({}).adBlock, true)
})
