import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allRows, checkedLine, clockAndDay, groupRows, headline, refreshWaitLine, signalCount, rowFact, serverRow, tally } from './status'
import type { Reach, StatusResponse, StatusRow } from './status'

const r = (key: string, state: StatusRow['state'], extra: Partial<StatusRow> = {}): StatusRow =>
  ({ key, name: key, purpose: '', state, summary: state === 'up' ? 'Working' : 'Getting old', fact: null, at: null, ...extra })

const data = (rows: StatusRow[]): StatusResponse => ({ checked_at: '2026-11-30T14:28:05', recheck_seconds: 300, refresh_wait_seconds: 0, rows })
const ok = (rows: StatusRow[]): Reach => ({ kind: 'ok', data: data(rows), latencyMs: 120 })

test('the server row is measured from the browser, and an unreachable server says nothing else was checked', () => {
  assert.equal(serverRow(ok([])).fact, '120 ms from your browser')
  assert.equal(serverRow({ kind: 'unreachable' }).state, 'down')
  assert.equal(serverRow({ kind: 'checking' }).state, 'unknown')
  assert.equal(allRows({ kind: 'unreachable' }).length, 1)
})

test('groups put problems first and leave empty groups out', () => {
  const groups = groupRows([r('a', 'up'), r('b', 'not_set_up'), r('c', 'degraded'), r('d', 'down')])
  assert.deepEqual(groups.map((g) => g.key), ['attention', 'working', 'not_set_up'])
  assert.deepEqual(groups[0].rows.map((x) => x.key), ['d', 'c'])
})

test('headline: all fine, with optional parts named but not counted', () => {
  const h = headline(ok([r('Catalog database', 'up'), r('Ask ORCA AI answers', 'not_set_up')]))
  assert.equal(h.tone, 'ok')
  assert.equal(h.title, 'All parts of ORCA are working')
  assert.equal(h.detail, '2 of 2 parts working. Ask ORCA AI answers is not set up.')
})

test('headline: one degraded part is named; ORCA still works', () => {
  const h = headline(ok([r('Orbit data age', 'degraded'), r('Catalog database', 'up')]))
  assert.equal(h.tone, 'warn')
  assert.equal(h.title, 'Orbit data age: getting old')
  assert.match(h.detail, /^ORCA still works\. 2 of 3 parts working\.$/)
})

test('headline: down outranks degraded; unreachable and old servers are their own answers', () => {
  const h = headline(ok([r('Sign-in', 'down', { summary: 'Not set up' }), r('Orbit data age', 'degraded')]))
  assert.equal(h.tone, 'bad')
  assert.equal(h.title, 'Sign-in: not set up')
  assert.equal(headline({ kind: 'unreachable' }).tone, 'bad')
  assert.equal(headline({ kind: 'old', latencyMs: 90 }).tone, 'neutral')
})

test('times are written out in UTC and unreadable ones say so in words', () => {
  assert.equal(clockAndDay('2026-11-30T14:28:05'), '14:28 UTC, 30 Nov 2026')
  assert.equal(clockAndDay('nonsense'), 'an unknown time')
  assert.equal(clockAndDay(null), 'an unknown time')
  assert.equal(checkedLine(data([])), 'Checked 14:28 UTC, 30 Nov 2026. Checked again every 5 minutes.')
  assert.equal(checkedLine(null), 'Not checked yet.')
  assert.equal(checkedLine(null, '2026-11-30T14:56:20Z'), 'Tried at 14:56 UTC, 30 Nov 2026. Trying again every 5 minutes.')
})

test('row facts: a figure, a moment, or both as sentences', () => {
  assert.equal(rowFact(r('x', 'up', { fact: '15,977 objects' })), '15,977 objects')
  assert.equal(rowFact(r('x', 'up', { at: '2026-11-17T09:28:35' })), 'At 09:28 UTC, 17 Nov 2026')
  assert.equal(rowFact(r('x', 'degraded', { at: '2026-11-20T06:31:45', fact: 'The stored data is still used' })),
    'Tried at 06:31 UTC, 20 Nov 2026. The stored data is still used.')
  assert.equal(rowFact(r('x', 'up')), null)
})

test('refresh wait counts seconds and disappears at zero', () => {
  assert.equal(refreshWaitLine(42), 'You can refresh again in 42 seconds.')
  assert.equal(refreshWaitLine(1), 'You can refresh again in 1 second.')
  assert.equal(refreshWaitLine(0), null)
})

test('the ground track counts exactly like the headline, and says "off" rather than a score when the server is down', () => {
  const live = ok([r('Catalog database', 'up'), r('Orbit data age', 'degraded'), r('Sign-in', 'up'), r('AI', 'not_set_up')])
  assert.equal(signalCount(live).count, '3/4')
  assert.match(headline(live).detail, /3 of 4 parts working/)
  assert.deepEqual(signalCount({ kind: 'unreachable' }), { count: 'off', unit: 'server' })
  assert.deepEqual(signalCount({ kind: 'checking' }), { count: '…', unit: 'checking' })
  assert.deepEqual(tally(allRows(live)), { up: 3, counted: 4 })
})
