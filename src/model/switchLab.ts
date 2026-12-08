import { ExtrudeGeometry, Group, Mesh, MeshStandardMaterial, Shape } from 'three'
import { ring, slab } from './geometry'
import { addPart, buildMacroSwitch, finish } from './switch'

export function buildSwitchLab() {
  const model = buildMacroSwitch()
  model.name = 'keyform-switch-lab'
  const stem = model.getObjectByName('stem') as Group
  const stemFinish = (stem.getObjectByName('cross-mount') as Mesh<ExtrudeGeometry, MeshStandardMaterial>).material

  // The raised cam is molded into the leg that runs against the contact leaf.
  const profile = new Shape()
  profile.moveTo(-3.05, 4.45)
  profile.lineTo(-3.65, 4.45)
  profile.quadraticCurveTo(-4.05, 4.65, -4.12, 5.12)
  profile.quadraticCurveTo(-4.65, 5.96, -3.76, 6.62)
  profile.lineTo(-3.64, 7.2)
  profile.lineTo(-3.05, 7.2)
  const camGeometry = new ExtrudeGeometry(profile, { depth: 1.35, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2 })
  camGeometry.translate(0, 0, -1.48)
  const cam = addPart(stem, { name: 'tactile-cam', geometry: camGeometry, material: stemFinish })

  // The click jacket slides around the post independently from the upper stem.
  const jacket = new Group()
  jacket.name = 'click-jacket'
  const jacketFinish = finish('#eee1c9', 0.42)
  addPart(jacket, { name: 'jacket-sleeve', geometry: ring(6.35, 1.15, 6.15, 0.65, 0.8, 0.12), position: [0, 5.55, 0], material: jacketFinish })
  addPart(jacket, { name: 'jacket-cam', geometry: slab(1.55, 1.18, 1.55, 0.32, 0.12), position: [-3.08, 5.53, -0.8], material: jacketFinish })
  model.add(jacket)
  return { model, stemFinish, cam, jacket }
}
