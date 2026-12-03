import assert from 'node:assert/strict'
import { test } from 'node:test'
import { signalFor } from './signal'

test('normal states get no mark: the word says it (UI-155)', () => {
  for (const t of ['ok', 'neutral', 'accent', 'medium', 'low', 'negligible', undefined] as const) assert.equal(signalFor(t), null)
})

test('each abnormal state gets its own shape, not one shape in different colours (UI-153)', () => {
  const kinds = (['bad', 'warn', 'busy', 'critical', 'high'] as const).map(signalFor)
  assert.deepEqual(kinds, ['warning', 'caution', 'running', 'critical', 'high'])
  assert.equal(new Set(kinds).size, kinds.length)
})
