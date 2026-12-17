import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isDnsFailureCode, isNetworkErrorCode } from './network.ts'

test('network errors are retryable, page errors are not', () => {
  assert.ok(isNetworkErrorCode(-106))
  assert.ok(isNetworkErrorCode(-105))
  assert.ok(!isNetworkErrorCode(-3)) // aborted
  assert.ok(!isNetworkErrorCode(-200)) // certificate error
  assert.ok(!isNetworkErrorCode(-1000)) // crashed page
})

test('only name-resolution failures point at DNS', () => {
  assert.ok(isDnsFailureCode(-105))
  assert.ok(!isDnsFailureCode(-106))
})
