import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Raycaster, ShapeUtils, Vector3 } from 'three'
import { assembly, encoder, keys, layerIds, spec, stabilizers, switchOpenings } from '../src/model/spec'
import { buildKeyboard, plateShape } from '../src/model/keyboard'
import { buildMacroSwitch, macroIds } from '../src/model/switch'

test('the 75% layout keeps the arrow cluster, navigation column, and 81 unique switch positions', () => {
  assert.equal(keys.length, 81)
  assert.equal(new Set(keys.map(key => `${key.x},${key.z}`)).size, 81)
  assert.deepEqual(keys.filter(key => key.color === 'arrow').map(key => key.label), ['↑', '←', '↓', '→'])
  assert.ok(keys.every(key => Math.abs(key.x) + key.u * spec.pitch / 2 < spec.case.width / 2))
  assert.deepEqual(stabilizers.map(key => key.u), [2, 2.25, 2.25, 6.25])
})

test('the plate exposes the switch, stabilizer, and rotary footprints', () => {
  const holes = plateShape().holes
  assert.equal(holes.length, keys.length + stabilizers.length * 2 + 1)
  const square = switchOpenings[0]
  assert.equal(square.width, 14)
  assert.ok(Math.abs(Math.abs(ShapeUtils.area(holes[0].getPoints(1))) - 196) < 0.0001)
})

test('the assembled model has populated, finite and independently named component groups', () => {
  const keyboard = buildKeyboard()
  assert.deepEqual(keyboard.children.map(group => group.name), layerIds)
  for (const group of keyboard.children) {
    assert.equal(group.position.y, assembly[group.name as keyof typeof assembly])
    const bounds = new Box3().setFromObject(group)
    assert.ok(bounds.getSize(new Vector3()).length() > 0, group.name)
    assert.ok(Number.isFinite(bounds.max.y), group.name)
  }
  const bounds = new Box3().setFromObject(keyboard)
  assert.ok(Math.abs(bounds.getSize(new Vector3()).x - spec.case.width) < 0.2)
  assert.ok(bounds.max.y < 32)
})

test('the bezel pocket clears the plate and the plate opening clears the encoder body', () => {
  const keyboard = buildKeyboard()
  keyboard.updateMatrixWorld(true)
  const bezel = keyboard.getObjectByName('machined-bezel')!
  const cavity = new Raycaster(new Vector3(0, 12.8, 0), new Vector3(0, 0, 1)).intersectObject(bezel)
  assert.ok(cavity.length)
  assert.ok(Math.abs(cavity[0].distance - spec.case.pocketDepth / 2) < 0.01)
  const lip = new Raycaster(new Vector3(0, 17, 0), new Vector3(0, 0, 1)).intersectObject(bezel)
  assert.ok(lip[0].distance < spec.plate.depth / 2)

  const plate = keyboard.getObjectByName('switch-plate-cutouts')!
  const down = new Vector3(0, -1, 0)
  assert.equal(new Raycaster(new Vector3(encoder.x + 6.1, 18, encoder.z), down).intersectObject(plate).length, 0)
  assert.ok(new Raycaster(new Vector3(encoder.x + 7, 18, encoder.z), down).intersectObject(plate).length > 0)
})

test('the macro switch has five detailed groups and a compression range above coil bind', () => {
  const model = buildMacroSwitch()
  assert.deepEqual(model.children.map(group => group.name), macroIds)
  assert.ok(model.children.every(group => group.children.length > 0))
  assert.ok(6.05 - spec.switch.travel > 7.5 * 0.25)
})
