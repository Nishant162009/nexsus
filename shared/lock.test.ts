import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseAvailability, parseVerification, sanitizeLock } from './lock.ts'

test('only an exact "Verified" unlocks', () => {
  assert.equal(parseVerification('Verified\r\n'), 'verified')
  assert.equal(parseVerification('Canceled'), 'cancelled')
  assert.equal(parseVerification('RetriesExhausted'), 'failed')
  assert.equal(parseVerification(''), 'failed')
  assert.equal(parseVerification('NotVerified'), 'failed')
  assert.equal(parseVerification('Verified but not really'), 'failed')
  assert.equal(parseVerification('NotConfiguredForUser'), 'unavailable')
})

test('availability needs the exact word', () => {
  assert.equal(parseAvailability('Available\n'), true)
  assert.equal(parseAvailability('DeviceNotPresent'), false)
  assert.equal(parseAvailability(''), false)
})

test('lock settings: defaults, valid values, junk', () => {
  assert.deepEqual(sanitizeLock(undefined), { enabled: false, idleMinutes: 5, onSystemLock: true })
  assert.deepEqual(sanitizeLock({ enabled: true, idleMinutes: 15, onSystemLock: false }), { enabled: true, idleMinutes: 15, onSystemLock: false })
  assert.equal(sanitizeLock({ enabled: 'yes', idleMinutes: 7 }).enabled, false)
  assert.equal(sanitizeLock({ idleMinutes: 7 }).idleMinutes, 5)
})
