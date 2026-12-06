import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pausedSince } from './paused'

test('a date pauses the app; null runs it', () => {
  assert.equal(pausedSince('2026-12-06', undefined), '2026-12-06')
  assert.equal(pausedSince(null, undefined), null)
})

test('the build flag 0 runs the app even while paused (local development)', () => {
  assert.equal(pausedSince('2026-12-06', '0'), null)
  assert.equal(pausedSince('2026-12-06', '1'), '2026-12-06')
})

test('a malformed date does not pause the app by accident', () => {
  assert.equal(pausedSince('6 Dec', undefined), null)
  assert.equal(pausedSince('', undefined), null)
})
