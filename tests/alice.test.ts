import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, InstancedMesh, Matrix4, Raycaster, Vector3 } from 'three'
import { aliceCase, aliceField, aliceHalfPoint, aliceKeys, aliceOutline, aliceSpacebars } from '../src/model/alice'
import { pointAt } from '../src/model/layout'
import { spec } from '../src/model/spec'
import { buildKeyboard, plateShape } from '../src/model/keyboard'
import { useViewer } from '../src/viewer/store'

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

test('the Alice assembly has its own case and shares transforms between the switches and their bores', () => {
  const model = buildKeyboard('alice')
  model.updateMatrixWorld(true)
  assert.equal(model.name, 'keyform-alice')
  assert.equal(model.children.length, 11)
  assert.equal(model.getObjectByName('rotary-knob'), undefined)
  const housing = model.getObjectByName('lower-switch-shells') as InstancedMesh
  assert.equal(housing.count, 66)
  const matrix = new Matrix4()
  const key = aliceKeys[0]
  housing.getMatrixAt(0, matrix)
  const position = new Vector3().setFromMatrixPosition(matrix)
  assert.ok(Math.abs(position.x - key.x) < 0.001 && Math.abs(position.z - key.z) < 0.001)
  assert.ok(matrix.elements[2] > 0.2)

  const plate = model.getObjectByName('switch-plate-cutouts')!
  const pcb = model.getObjectByName('solder-masked-fr4')!
  const plateRay = (x: number, z: number) => new Raycaster(new Vector3(x, 22, z), new Vector3(0, -1, 0))
  for (const key of aliceKeys) {
    assert.equal(plateRay(key.x, key.z).intersectObject(plate).length, 0, key.id)
    const pad = pointAt(key, -3.81, -2.1)
    assert.equal(plateRay(pad.x, pad.z).intersectObject(pcb).length, 0, key.id)
  }
  const corner = pointAt(key, 6.75, 6.75)
  assert.equal(plateRay(corner.x, corner.z).intersectObject(plate).length, 0)
  const outside = pointAt(key, 7.5, 6.75)
  assert.ok(plateRay(outside.x, outside.z).intersectObject(plate).length > 0)
  assert.ok(new Box3().setFromObject(model).getSize(new Vector3()).x > 340)
})

test('each Alice spacebar has its own stabilizer and matching plate cutouts', () => {
  const model = buildKeyboard('alice')
  for (const key of aliceSpacebars) {
    const wire = model.getObjectByName(`formed-wire-${key.id}`)!
    assert.equal(wire.rotation.y, key.angle)
  }
  const wideKeys = aliceKeys.filter(key => key.u >= 2).length
  assert.equal(plateShape('alice').holes.length, 66 + wideKeys * 2)
})

test('the Alice bezel follows the key fields and leaves clearance for every cap', () => {
  const model = buildKeyboard('alice')
  model.updateMatrixWorld(true)
  const bezel = model.getObjectByName('machined-bezel')!
  const inspect = (x: number, z: number) => new Raycaster(new Vector3(x, 30, z), new Vector3(0, -1, 0)).intersectObject(bezel)
  for (const key of aliceKeys) for (const edge of [-1, 1]) for (const side of [-1, 1]) {
    const { x, z } = pointAt(key, side * (key.u * spec.pitch - spec.cap.gap) / 2, edge * spec.cap.depth / 2)
    assert.equal(inspect(x, z).length, 0, key.id)
  }
  const spare = aliceHalfPoint('right', aliceField.right - spec.pitch * 0.3, -2 * spec.pitch)
  assert.ok(inspect(spare.x, spare.z).length > 0, 'unused end of the top row is covered by the bezel')
})

test('Alice gasket seats overlap their supporting lower case wall', () => {
  const model = buildKeyboard('alice')
  model.updateMatrixWorld(true)
  const wall = model.getObjectByName('case-walls')!
  const seats = model.getObjectByName('gasket-seats') as InstancedMesh
  const matrix = new Matrix4()
  for (let index = 0; index < seats.count; index++) {
    seats.getMatrixAt(index, matrix)
    const direction = index % 2 === 0 ? -1 : 1
    const edge = new Vector3(0, 0, 3.6 * direction).applyMatrix4(matrix).applyMatrix4(seats.matrixWorld)
    const ray = new Raycaster(new Vector3(edge.x, 15, edge.z), new Vector3(0, -1, 0))
    assert.ok(ray.intersectObject(seats).some(hit => hit.instanceId === index), 'seat reaches the wall')
    assert.ok(ray.intersectObject(wall).some(hit => hit.point.y > edge.y), 'wall reaches above the seat base')
  }
})

test('changing boards keeps shared inspection and scrub state and clears unavailable components', () => {
  const store = useViewer.getState()
  store.setView('exploded')
  store.setLayer('rotary-knob')
  store.setBoard('alice')
  assert.equal(useViewer.getState().layer, '')
  assert.equal(useViewer.getState().view, 'exploded')
  store.setLayer('rotary-encoder')
  assert.equal(useViewer.getState().layer, '')
  store.setLayer('keycaps')
  store.setKeycapFocus(true)
  store.setBoard('75')
  assert.equal(useViewer.getState().layer, 'keycaps')
  assert.equal(useViewer.getState().keycapFocus, true)
  store.setScrollStudy(true)
  store.setScrollProgress(0.48)
  store.setBoard('alice')
  assert.equal(useViewer.getState().scrollStudy, true)
  assert.equal(useViewer.getState().scrollProgress, 0.48)
})
