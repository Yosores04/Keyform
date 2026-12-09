import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aliceCase, aliceKeys, aliceOutline, aliceSpacebars } from '../src/model/alice'
import { pointAt } from '../src/model/layout'
import { spec } from '../src/model/spec'

test('the Alice model has two splayed, clear key fields and two stabilized spacebars', () => {
  assert.equal(aliceKeys.length, 66)
  assert.equal(new Set(aliceKeys.map(key => key.id)).size, 66)
  assert.equal(new Set(aliceKeys.map(key => key.angle)).size, 2)
  assert.deepEqual(aliceSpacebars.map(key => key.u), [2.25, 2.75])
  for (const key of aliceSpacebars) assert.equal(key.color, 'accent')

  const corners = aliceKeys.map(key => ({ key, corners: [-1, 1].flatMap(x => [-1, 1].map(z =>
    pointAt(key, (key.u * spec.pitch - spec.cap.gap) * x / 2, spec.cap.depth * z / 2))) }))
  const rightmostLeft = Math.max(...corners.filter(({ key }) => key.half === 'left').flatMap(({ corners }) => corners.map(point => point.x)))
  const leftmostRight = Math.min(...corners.filter(({ key }) => key.half === 'right').flatMap(({ corners }) => corners.map(point => point.x)))
  assert.ok(leftmostRight - rightmostLeft > 4)
})

test('the Alice outline is centered and uses a recessed front bridge', () => {
  const outline = aliceOutline(aliceCase.padding)
  const xs = outline.map(([x]) => x), zs = outline.map(([, z]) => z)
  const close = (a: number, b: number) => Math.abs(a - b) < 0.00001
  assert.ok(close(Math.min(...xs), -Math.max(...xs)))
  assert.ok(close(Math.min(...zs), -Math.max(...zs)))
  assert.ok(close(aliceCase.width, Math.max(...xs) - Math.min(...xs)))
  assert.ok(close(aliceCase.depth, Math.max(...zs) - Math.min(...zs)))
  assert.ok(outline[6][1] < outline[5][1] && outline[6][1] < outline[7][1])
})
