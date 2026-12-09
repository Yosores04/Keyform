import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { assembly, encoder, spec, type LayerId } from './spec'
import { aliceCase, aliceHalfPoint, aliceHalves, aliceKeys } from './alice'
import { aliceBezel, aliceMounts, alicePanel, alicePocket } from './aliceGeometry'
import { boards, type BoardId } from './boards'
import { drilled, extrude, keycap, opening, panelShape, ring, slab, stemCross, tube, turnedKnob, upperBezel } from './geometry'
import { pointAt, type KeyboardKey, type KeyPose } from './layout'
import { addPart, finish, switchParts, type Part } from './switch'

function wideKeys(keys: readonly KeyboardKey[]) {
  return keys.filter(key => key.u >= 2).map(key => ({ ...key, span: key.u === 6.25 ? 50 : 11.94 }))
}

function stabilizerEnds(keys: readonly KeyboardKey[], z = 0) {
  return wideKeys(keys).flatMap(key => [-1, 1].map(side => ({
    ...pointAt(key, key.span * side, z), angle: key.angle, tint: spec.colors[key.color],
  })))
}

export function plateShape(board: BoardId = '75') {
  const { keys } = boards[board]
  const { width, depth, cutout } = spec.plate
  const shape = board === 'alice' ? alicePanel(5.5) : panelShape(width, depth, 3)
  for (const key of keys) opening(shape, key.x, key.z, cutout, cutout, 0, 6, key.angle)
  for (const { x, z, angle } of stabilizerEnds(keys, 0.5)) opening(shape, x, z, 6.65, 13.25, 0.35, 6, angle)
  if (board === '75') opening(shape, encoder.x, encoder.z, encoder.cutout, encoder.cutout, 0.4)
  return shape
}

type Location = KeyPose & { y?: number; tint?: string }
function batch(group: T.Group, part: Part, locations: readonly Location[], cast = true) {
  const mesh = new T.InstancedMesh(part.geometry, part.material, locations.length)
  const matrix = new T.Matrix4()
  const [x, y, z] = part.position ?? [0, 0, 0]
  locations.forEach((at, i) => {
    const position = pointAt(at, x, z)
    mesh.setMatrixAt(i, matrix.makeRotationY(at.angle ?? 0).setPosition(position.x, y + (at.y ?? 0), position.z))
    if (at.tint) mesh.setColorAt(i, new T.Color(at.tint))
  })
  mesh.name = part.name
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
  mesh.castShadow = cast
  mesh.receiveShadow = true
  group.add(mesh)
}

function batchMoldings(group: T.Group, name: string, moldings: Part[], keys: readonly KeyboardKey[]) {
  const shapes = moldings.map(part => {
    const geometry = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone()
    geometry.deleteAttribute('uv')
    if (part.position) geometry.translate(...part.position)
    part.geometry.dispose()
    return geometry
  })
  const merged = mergeGeometries(shapes)
  shapes.forEach(shape => shape.dispose())
  batch(group, { name, geometry: merged, material: moldings[0].material }, keys, false)
}

const originalMounts = {
  screws: [-145, 0, 145].flatMap(x => [-61, 61].map(z => ({ x, z }))),
  gaskets: [-107, -36, 36, 107].flatMap(x => [-1, 1].map(side => ({ x, z: side * 63.6 }))),
  feet: [-113, 113].flatMap(x => [-55, 55].map(z => ({ x, z }))),
}

function envelope(group: T.Group, top: boolean, board: BoardId) {
  const { width, depth, radius, pocketHeight, rimHeight } = spec.case
  const alice = board === 'alice'
  const material = new T.MeshPhysicalMaterial({
    color: alice ? (top ? '#3c3b40' : '#24262b') : (top ? spec.colors.caseTop : spec.colors.caseBottom),
    metalness: 0.56, anisotropy: top && !alice ? 0.34 : 0,
    roughness: top ? 0.39 : 0.46, clearcoat: 0.16, clearcoatRoughness: 0.47,
  })
  if (top) {
    addPart(group, { name: 'machined-bezel', geometry: alice ? aliceBezel(rimHeight - assembly['top-case'] - pocketHeight) : upperBezel(),
      position: [0, alice ? pocketHeight : 0, 0], material })
    if (alice) addPart(group, { name: 'bezel-pocket', geometry: alicePocket(aliceCase.padding - 0.55, pocketHeight, 0.45), material })
    return
  }
  const mounts = alice ? aliceMounts : originalMounts
  const floor = alice ? extrude(alicePanel(aliceCase.padding - 0.85, 5), 3.25, 0.85) : slab(width - 0.9, 3.25, depth - 0.9, radius, 0.85)
  const walls = alice ? alicePocket(aliceCase.padding - 0.66, 5.84, 0.5) : ring(width - 0.65, 5.84, depth - 0.65, 4.2, radius, 0.55)
  addPart(group, { name: 'case-floor', geometry: floor, material })
  addPart(group, { name: 'case-walls', geometry: walls, position: [0, 3.16, 0], material })
  const seat = alice ? slab(22, 1.75, 7.8, 0.72, 0.12) : slab(22, 1.55, 5.1, 0.72, 0.12)
  batch(group, { name: 'gasket-seats', geometry: seat, position: [0, alice ? 8.8 : 9, 0], material }, mounts.gaskets)
  const steel = finish(spec.colors.steel, 0.35, 0.78)
  batch(group, { name: 'case-fasteners', geometry: new T.CylinderGeometry(1.7, 1.7, 0.65, 24), position: [0, 3.4, 0], material: steel }, mounts.screws)
  batch(group, { name: 'isolation-feet', geometry: slab(33, 0.95, 6.3, 2.7, 0.27), position: [0, -0.85, 0], material: finish('#242b26', 0.88) }, mounts.feet)
}

function circuitBoard(group: T.Group, id: BoardId) {
  const { keys } = boards[id]
  const { width, depth, thickness } = spec.pcb
  const board = id === 'alice' ? alicePanel(5) : panelShape(width, depth, 3)
  const pads = keys.flatMap(key => [[-3.81, -2.1], [2.54, -5.08]].map(([x, z]) => ({ ...pointAt(key, x, z), angle: key.angle })))
  for (const { x, z } of keys) drilled(board, x, z, 2.01)
  for (const { x, z } of pads) drilled(board, x, z, 0.67)
  addPart(group, { name: 'solder-masked-fr4', geometry: extrude(board, thickness), material: finish(spec.colors.pcb, 0.46) })
  const plating = new T.RingGeometry(0.67, 1.25, 16).rotateX(-Math.PI / 2).translate(0, thickness + 0.02, 0)
  const copper = finish(spec.colors.copper, 0.38, 0.66)
  batch(group, { name: 'contact-annuli', geometry: plating, material: copper }, pads, false)
  const traces = new T.Group()
  traces.name = 'illustrative-switch-matrix'
  if (id === 'alice') {
    for (const half of aliceHalves) for (let row = 1; row <= 5; row++) {
      const rowKeys = aliceKeys.filter(key => key.half === half && key.profile === row)
      const first = rowKeys[0], last = rowKeys[rowKeys.length - 1]
      const length = Math.hypot(last.x - first.x, last.z - first.z)
      const { x, z } = pointAt(first, length / 2, 5.3)
      addPart(traces, { name: `row-bus-${half}-${row}`, geometry: slab(length + 10, 0.035, 0.24, 0, 0), material: copper, position: [x, thickness, z] }).rotation.y = first.angle
    }
  } else {
    for (const [index, z] of spec.rowCenters.entries()) {
      addPart(traces, { name: `row-bus-${index + 1}`, geometry: slab(index === 5 ? 285 : 303, 0.035, 0.24, 0, 0), material: copper, position: [-1.5, thickness, z + 5.3] })
    }
  }
  batch(traces, { name: 'matrix-branches', geometry: slab(0.21, 0.035, 7.4, 0, 0), material: copper, position: [0, thickness, 3.1] }, pads.filter((_, index) => index % 2 === 0), false)
  group.add(traces)
  const controller = id === 'alice' ? aliceHalfPoint('right', -14, 22) : { x: 124, z: 47 }
  addPart(group, { name: 'controller', geometry: slab(7, 0.85, 7, 0.35, 0.1), material: finish('#263029', 0.53), position: [controller.x, thickness, controller.z] })
}

function sculptedCaps(group: T.Group, keys: readonly KeyboardKey[]) {
  const polymer = finish('#ffffff', 0.53)
  const batches = new Map<string, KeyboardKey[]>()
  for (const key of keys) {
    const id = `${key.profile === 1 ? 0 : key.profile}-${key.u}${key.label ? '' : '-bar'}`
    const instances = batches.get(id) ?? []
    instances.push(key)
    batches.set(id, instances)
  }
  for (const [id, instances] of batches) {
    const { u, profile, label } = instances[0]
    batch(group, { name: `sculpted-r${id}`, geometry: keycap(u, profile, false, !label), material: polymer }, instances.map(k => ({ ...k, tint: spec.colors[k.color] })))
  }
  const sockets = [...keys.map(k => ({ ...k, tint: spec.colors[k.color] })),
    ...stabilizerEnds(keys)]
  batch(group, { name: 'cap-stem-sockets', geometry: keycapSocket(false), position: [0, 1.5, 0], material: polymer }, sockets, false)
}

export function keycapSocket(fullDetail: boolean) {
  const segments = fullDetail ? 6 : 2
  const socket = panelShape(6.3, 6.3, 1.1, segments)
  opening(socket, 0, 0, 4.32, 4.32, 0.25, segments)
  return extrude(socket, 6.3, 0.16, fullDetail ? 3 : 1)
}

export function buildKeyboard(board: BoardId = '75') {
  const { keys, layers } = boards[board]
  const mounts = board === 'alice' ? aliceMounts : originalMounts
  const keyboard = new T.Group()
  keyboard.name = `keyform-${board}`
  const group = (id: LayerId) => {
    const node = new T.Group()
    node.name = id
    node.position.y = assembly[id]
    keyboard.add(node)
    return node
  }
  const parts = Object.fromEntries(layers.map(id => [id, group(id)])) as Record<LayerId, T.Group>
  envelope(parts['bottom-case'], false, board)
  envelope(parts['top-case'], true, board)
  const foam = board === 'alice' ? alicePanel(4.5) : panelShape(314, 121, 4.2)
  if (board === '75') for (const { x, z } of mounts.screws.filter(at => at.x !== 0)) opening(foam, x, z / 1.11, 4, 4, 1)
  addPart(parts['acoustic-foam'], { name: 'die-cut-case-liner', geometry: extrude(foam, 2.7, 0.18), material: finish(spec.colors.foam, 0.97) })
  circuitBoard(parts.pcb, board)
  batch(parts.gaskets, { name: 'perimeter-elastomer', geometry: slab(21, 1.55, 4.7, 0.9, 0.21), material: finish(spec.colors.gasket, 0.94) },
    mounts.gaskets.flatMap(location => [location, { ...location, y: 3.05 }]))
  const plate = finish(spec.colors.plate, 0.37, 0.72)
  addPart(parts['mounting-plate'], { name: 'switch-plate-cutouts', geometry: extrude(plateShape(board), spec.plate.thickness), material: plate })
  batch(parts['mounting-plate'], { name: 'gasket-support-tabs', geometry: slab(22, spec.plate.thickness, 4.5, 0.7, 0.09), material: plate }, mounts.gaskets)

  const switchGeometry = switchParts()
  batchMoldings(parts['switch-housings'], 'lower-switch-shells', switchGeometry.lower, keys)
  batchMoldings(parts['switch-housings'], 'upper-switch-shells', switchGeometry.top, keys)
  batchMoldings(parts['switch-housings'], 'switch-contacts', switchGeometry.contacts, keys)
  batchMoldings(parts['switch-stems'], 'switch-sliders', switchGeometry.slider, keys)
  for (const part of switchGeometry.spring) batch(parts['switch-springs'], part, keys, false)

  const stabPlastic = finish('#424d45', 0.54)
  const steel = finish(spec.colors.steel, 0.28, 0.83)
  const stabEnds = stabilizerEnds(keys).map(({ x, z, angle }) => ({ x, z, angle }))
  batch(parts.stabilizers, { name: 'stabilizer-slider-guides', geometry: ring(6.3, 4.55, 11.1, 0.85, 1.15, 0.16), position: [0, -0.8, 0.5], material: stabPlastic }, stabEnds)
  batch(parts.stabilizers, { name: 'stabilizer-plungers', geometry: slab(4.25, 5.0, 4.95), position: [0, 1.1, 0], material: stabPlastic }, stabEnds)
  batch(parts.stabilizers, { name: 'stabilizer-cross-mounts', geometry: stemCross(2.8), position: [0, 6.1, 0], material: stabPlastic }, stabEnds)
  for (const key of wideKeys(keys)) {
    const s = key.span
    const path = [[-s, 2.2, 0.95], [-s, 0, 3.6], [-s + 0.7, -0.45, 5.6], [s - 0.7, -0.45, 5.6], [s, 0, 3.6], [s, 2.2, 0.95]]
    addPart(parts.stabilizers, { name: `formed-wire-${key.id}`, geometry: tube(path, 0.55), position: [key.x, 0, key.z], material: steel }).rotation.y = key.angle ?? 0
  }
  if (board === '75') {
    addPart(parts['rotary-encoder'], { name: 'encoder-body', geometry: slab(12.5, 5.8, 12.5, 1.05, 0.27), position: [encoder.x, 0, encoder.z], material: finish('#4d5449', 0.56) })
    addPart(parts['rotary-encoder'], { name: 'encoder-shaft', geometry: new T.CylinderGeometry(2.95, 2.95, 7, 24), position: [encoder.x, 9.15, encoder.z], material: steel })
    const dial = new T.MeshPhysicalMaterial({ color: spec.colors.knob, metalness: 0.79, roughness: 0.36, anisotropy: 0.45 })
    addPart(parts['rotary-knob'], { name: 'fluted-aluminium-dial', geometry: turnedKnob(encoder.knobDiameter / 2, 8.4), position: [encoder.x, 0, encoder.z], material: dial })
    addPart(parts['rotary-knob'], { name: 'position-index', geometry: slab(0.75, 0.07, 3, 0.22, 0.025), position: [encoder.x, 8.45, encoder.z - 4.4], material: finish('#564431', 0.46, 0.38) })
  }
  sculptedCaps(parts.keycaps, keys)
  return keyboard
}
