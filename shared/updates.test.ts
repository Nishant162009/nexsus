import { test } from 'node:test'
import assert from 'node:assert/strict'
import { friendlyUpdateError, initialUpdateState, NO_UPDATE_CONFIG_MESSAGE } from './updates.ts'

test('updater starts unsupported when running from source', () => {
  assert.equal(initialUpdateState(false).status, 'unsupported')
  assert.equal(initialUpdateState(true).status, 'idle')
})

test('update errors are short sentences without paths', () => {
  const e = friendlyUpdateError('Cannot find latest.yml in the latest release artifacts (https://github.com/x/y/releases/download/v1/latest.yml): HttpError: 404 C:\\Users\\Nishant\\secret')
  assert.equal(e, 'No published release was found yet.')
  assert.match(friendlyUpdateError('net::ERR_INTERNET_DISCONNECTED'), /internet/)
  assert.ok(!friendlyUpdateError('boom C:\\Users\\x').includes('C:'))
})

test('a timed-out or dropped check reads as a connection problem', () => {
  assert.match(friendlyUpdateError('update check timeout'), /internet/)
  assert.match(friendlyUpdateError('read ECONNRESET'), /internet/)
  assert.match(friendlyUpdateError('getaddrinfo ENETUNREACH'), /internet/)
})

test('the missing-update-config message is a short plain sentence', () => {
  assert.ok(NO_UPDATE_CONFIG_MESSAGE.length < 120)
  assert.ok(!NO_UPDATE_CONFIG_MESSAGE.includes('\\'))
})
