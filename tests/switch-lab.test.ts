import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Mesh, Vector3 } from 'three'
import { isActuated, switchProfiles } from '../src/model/switchProfiles'
import { makeMacroModel } from '../src/viewer/macroModel'

test('the lab separates each reference switch’s actuation from its pressure point', () => {
  assert.deepEqual(Object.values(switchProfiles).map(({ actuation, travel, actuationForce, pressurePoint }) =>
    [actuation, travel, actuationForce, pressurePoint]), [[2, 4, 45, null], [2, 4, 45, 55], [2.2, 4, 50, 60]])
  assert.equal(isActuated('linear', 2), true)
  assert.equal(isActuated('tactile', 2), true)
  assert.equal(isActuated('clicky', 2), false)
  assert.equal(isActuated('clicky', 2.2), true)
})

test('the same macro assembly exposes the tactile cam and click jacket only on their variants', () => {
  const lab = makeMacroModel(true)
  const body = lab.model.getObjectByName('upper-housing')!
  const cam = lab.model.getObjectByName('tactile-cam')!
  const jacket = lab.model.getObjectByName('click-jacket')!
  assert.equal(cam.visible, false)
  assert.equal(jacket.visible, false)
  assert.equal(lab.step(0, true, 0, true, 'tactile').changed, true)
  assert.equal(cam.visible, true)
  assert.equal(jacket.visible, false)
  assert.equal(lab.step(0, true, 0, true, 'clicky').changed, true)
  assert.equal(cam.visible, false)
  assert.equal(jacket.visible, true)
  assert.equal(lab.model.getObjectByName('upper-housing'), body)
  const lidBounds = new Box3().setFromObject(body)
  const jacketBounds = new Box3().setFromObject(jacket)
  const stemBounds = new Box3().setFromObject(lab.model.getObjectByName('stem')!)
  assert.ok(jacketBounds.min.y > lidBounds.max.y)
  assert.ok(jacketBounds.max.y < stemBounds.min.y)
  assert.ok(jacketBounds.getSize(new Vector3()).y > 0)
})

test('the click jacket slips during the stroke and the moving contact closes and reopens', () => {
  const lab = makeMacroModel(false)
  const jacket = lab.model.getObjectByName('click-jacket')!
  const contact = lab.model.getObjectByName('moving-contact-and-pin') as Mesh
  const positions = contact.geometry.getAttribute('position')
  const tip = () => positions.getX(positions.count - 1)
  lab.step(0, false, 2.1, true, 'clicky')
  const openTip = tip()
  assert.equal(jacket.position.y, -2.1)
  lab.step(0, false, 2.4, true, 'clicky')
  assert.ok(jacket.position.y < -2.9)
  assert.ok(tip() < openTip - 0.4)
  lab.step(0, false, 4, true, 'clicky')
  assert.equal(jacket.position.y, -4)
  lab.step(0, false, 0, true, 'clicky')
  assert.equal(jacket.position.y, 0)
  assert.equal(tip(), openTip)
})
