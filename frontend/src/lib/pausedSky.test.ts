import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CATALOG, distance, pairPlace, place } from './pausedSky/orbit'

test('the followed pair is closest at angle 0 and apart elsewhere on the lap', () => {
  const closest = distance(pairPlace(0, 0), pairPlace(1, 0))
  assert.ok(closest < 0.2, `closest gap ${closest}`)
  for (const a of [-1.1, -0.6, 0.6, 1.5, 3]) assert.ok(distance(pairPlace(0, a), pairPlace(1, a)) > closest)
})

test('the sky is the same on every visit (seeded)', () => {
  assert.equal(CATALOG.length, 230)
  assert.deepEqual(place(CATALOG[0], 0).map((x) => +x.toFixed(6)), place(CATALOG[0], 0).map((x) => +x.toFixed(6)))
  assert.ok(CATALOG.every((b) => b.radius > 1.1 && b.radius < 2.2), 'every orbit is above the globe and inside the picture')
})
