import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Vector3 } from 'three'
import { assembly, explode, layerIds } from '../src/model/spec'
import { AssemblyMotion, layerHeight, motionSettings } from '../src/viewer/motion'
import { composeFrame, createFrame, presets } from '../src/viewer/framing'
import { QualityGovernor } from '../src/viewer/quality'

test('assembly targets reverse continuously and settle at immutable endpoints', () => {
  const motion = new AssemblyMotion()
  motion.play(1)
  motion.step(1.2)
  const middle = motion.progress
  assert.ok(middle > 0 && middle < 1)
  motion.play(0)
  assert.equal(motion.progress, middle)
  motion.step(0.2)
  assert.ok(motion.progress < middle)
  motion.play(1)
  motion.step(motionSettings.duration)
  assert.equal(motion.progress, 1)
  for (const layer of layerIds) {
    assert.equal(layerHeight(layer, 0), assembly[layer])
    assert.equal(layerHeight(layer, 1), assembly[layer] + explode[layer])
  }
})

test('button timing agrees across frame rates and scroll scrubbing is reversible', () => {
  const simulate = (steps: number) => {
    const motion = new AssemblyMotion()
    motion.play(1)
    for (let i = 0; i < steps; i++) motion.step(1.4 / steps)
    return motion.progress
  }
  assert.ok(Math.abs(simulate(24) - simulate(144)) < 1e-10)
  const motion = new AssemblyMotion()
  motion.scrub(0.7)
  motion.step(0.02)
  assert.ok(motion.progress > 0 && motion.progress < 0.7)
  motion.scrub(0.2)
  motion.step(0.02, true)
  assert.equal(motion.progress, 0.2)
  assert.equal(motion.active, false)
})

test('orthographic framing preserves usable margins at wide and narrow sizes', () => {
  const bounds = new Box3(new Vector3(-164.5, 0, -68.5), new Vector3(164.5, 138, 68.5))
  for (const [width, height] of [[950, 520], [350, 320]]) {
    const frame = composeFrame(createFrame(), bounds, presets.exploded, width, height)
    const inverse = frame.orientation.clone().invert()
    for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
      const v = new Vector3(x, y, z).sub(frame.target).applyQuaternion(inverse).multiplyScalar(frame.zoom)
      assert.ok(Math.abs(v.x) < width / 2)
      assert.ok(Math.abs(v.y) < height / 2)
    }
    assert.ok(frame.distance > bounds.getSize(new Vector3()).length() / 2)
  }
})

test('adaptive quality requires sustained slow samples and manual tiers override it', () => {
  const governor = new QualityGovernor('high')
  assert.equal(governor.sample(55), 'high')
  for (let frame = 0; frame < 28; frame++) governor.sample(55)
  assert.ok(governor.tier !== 'high')
  governor.setMode('high')
  for (let frame = 0; frame < 100; frame++) governor.sample(60)
  assert.equal(governor.tier, 'high')
})
