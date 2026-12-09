import * as T from 'three'
import { spec } from './spec'
import { pointAt } from './layout'

type Point = [number, number]

export function outline(width: number, depth: number, radius: number, segments = 6): Point[] {
  const x = width / 2 - radius
  const z = depth / 2 - radius
  return ([[x, z], [-x, z], [-x, -z], [x, -z]] as Point[]).flatMap(([cx, cz], corner) =>
    Array.from({ length: radius ? segments + 1 : 1 }, (_, i): Point => {
      const angle = (corner + i / segments) * Math.PI / 2
      return [cx + Math.cos(angle) * radius, cz + Math.sin(angle) * radius]
    }),
  )
}

export function panelShape(width: number, depth: number, radius = 0, segments = 6) {
  return new T.Shape(outline(width, depth, radius, segments).map(([x, z]) => new T.Vector2(x, -z)))
}

export function opening(shape: T.Shape, x: number, z: number, width: number, depth: number, radius = 0, segments = 6, angle = 0) {
  const points = outline(width, depth, radius, segments).reverse().map(([px, pz]) => {
    const point = pointAt({ x, z, angle }, px, pz)
    return new T.Vector2(point.x, -point.z)
  })
  shape.holes.push(new T.Path(points))
}

export function drilled(shape: T.Shape, x: number, z: number, radius: number) {
  const path = new T.Path()
  path.absarc(x, -z, radius, 0, Math.PI * 2, false)
  shape.holes.push(path)
}

export function extrude(shape: T.Shape, height: number, bevel = 0, bevelSegments = 3) {
  const geometry = new T.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel, steps: 1, curveSegments: 10, bevelEnabled: bevel > 0,
    bevelThickness: bevel, bevelSize: bevel, bevelSegments,
  })
  geometry.rotateX(-Math.PI / 2)
  geometry.translate(0, bevel, 0)
  return geometry
}

export function slab(width: number, height: number, depth: number, radius = 0.4, bevel = 0.15, detail = true) {
  return extrude(panelShape(width - 2 * bevel, depth - 2 * bevel, Math.max(0, radius - bevel), detail ? 6 : 2), height, bevel, detail ? 3 : 1)
}

export function ring(width: number, height: number, depth: number, wall: number, radius: number, bevel = 0.25, detail = true) {
  const segments = detail ? 6 : 2
  const shape = panelShape(width - bevel * 2, depth - bevel * 2, radius - bevel, segments)
  opening(shape, 0, 0, width - wall * 2 + bevel * 2, depth - wall * 2 + bevel * 2, Math.max(0, radius - wall + bevel), segments)
  return extrude(shape, height, bevel, detail ? 3 : 1)
}

export function taperedShell(width: number, depth: number, topWidth: number, topDepth: number, height: number, innerWidth: number, innerDepth: number, segments = 6) {
  const levels = [
    [width, depth, 0, 1.05], [width, depth, 0.6, 1.05],
    [topWidth + 0.35, topDepth + 0.35, height - 0.32, 0.7], [topWidth, topDepth, height, 0.58],
    [innerWidth, innerDepth, height, 0.42], [innerWidth, innerDepth, height - 0.65, 0.42],
    [width - 1.6, depth - 1.6, 0, 0.65],
  ]
  return loft(levels.map(([w, d, y, r]) => outline(w, d, r, segments).map(([x, z]) => [x, y, z])), true)
}

export function upperBezel() {
  const { width: w, depth: d, radius: r, pocketWidth: pw, pocketDepth: pd, pocketHeight: p } = spec.case
  const h = spec.case.rimHeight - spec.assembly['top-case']
  const wInside = w - 16.1, dInside = d - 16.1
  const levels = [
    [w - 1.1, d - 1.1, r - 0.55, 0], [w, d, r, 0.55], [w, d, r, h - 0.85],
    [w - 1.7, d - 1.7, r - 0.85, h], [wInside + 1.7, dInside + 1.7, 1.1, h],
    [wInside, dInside, 0.4, h - 0.85], [wInside, dInside, 0.4, p + 0.23],
    [wInside + 0.46, dInside + 0.46, 0.63, p], [pw - 0.46, pd - 0.46, 2.03, p],
    [pw, pd, 2.26, p - 0.23], [pw, pd, 2.26, 0.32], [pw + 0.64, pd + 0.64, 2.58, 0],
  ]
  const loops = levels.map(([width, depth, radius, height]) => outline(width, depth, radius).map(([x, z]) => [x, height, z]))
  return perimeterTangents(loft(loops, true), loops.length, loops[0].length)
}

function loft(loops: number[][][], close = false, topCenter?: number[], bottomCenter?: number[]) {
  const count = loops[0].length
  const positions = loops.flat(2)
  const indices: number[] = []
  for (let row = 0; row < loops.length - (close ? 0 : 1); row++) {
    const nextRow = (row + 1) % loops.length
    for (let i = 0; i < count; i++) {
      const a = row * count + i, b = row * count + (i + 1) % count
      const c = nextRow * count + (i + 1) % count, d = nextRow * count + i
      indices.push(a, d, c, a, c, b)
    }
  }
  if (topCenter) {
    const center = positions.length / 3
    positions.push(...topCenter)
    const offset = (loops.length - 1) * count
    for (let i = 0; i < count; i++) indices.push(offset + i, center, offset + (i + 1) % count)
  }
  if (bottomCenter) {
    const center = positions.length / 3
    positions.push(...bottomCenter)
    for (let i = 0; i < count; i++) indices.push(i, (i + 1) % count, center)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function perimeterTangents(geometry: T.BufferGeometry, rows: number, count: number) {
  const positions = geometry.getAttribute('position'), normals = geometry.getAttribute('normal')
  const tangents: number[] = []
  const direction = new T.Vector3(), previous = new T.Vector3(), normal = new T.Vector3()
  for (let i = 0; i < rows * count; i++) {
    const rowStart = i - i % count
    const before = rowStart + (i % count + count - 1) % count
    const after = rowStart + (i % count + 1) % count
    direction.fromBufferAttribute(positions, after).sub(previous.fromBufferAttribute(positions, before))
    normal.fromBufferAttribute(normals, i)
    direction.addScaledVector(normal, -direction.dot(normal)).normalize()
    tangents.push(direction.x, direction.y, direction.z, 1)
  }
  // End-cap centers have no meaningful perimeter direction.
  for (let i = rows * count; i < positions.count; i++) tangents.push(1, 0, 0, 1)
  geometry.setAttribute('tangent', new T.Float32BufferAttribute(tangents, 4))
  return geometry
}

export function capHeight(profile: number, z: number, spacebar = false) {
  const { height, slope, inset } = spec.profiles[profile]
  const half = spec.cap.depth / 2 - inset
  const curve = (z / half) ** 2
  return height + z * slope + (spacebar ? 0.34 * (1 - curve) : spec.cap.dish * (curve - 1))
}

export function keycap(u: number, profile: number, detail = true, spacebar = u >= 6) {
  const width = u * spec.pitch - spec.cap.gap
  const depth = spec.cap.depth
  const { inset } = spec.profiles[profile]
  const surface = (z: number) => capHeight(profile, z, spacebar)
  const loop = (w: number, d: number, r: number, fn: (z: number) => number) => outline(w, d, r, detail ? 6 : 4).map(([x, z]) => [x, fn(z), z])
  const crown = (detail ? [1, 0.91, 0.73, 0.52, 0.28, 0.13] : [1, 0.87, 0.61, 0.31, 0.13]).map(scale =>
    loop((width - 2 * inset) * scale, (depth - 2 * inset) * scale, 1.7 * scale, surface),
  )
  const wall = spec.cap.wall
  return loft([
    loop(width - 2 * inset - wall * 2, depth - 2 * inset - wall * 2, 1.1, z => surface(z) - 1.7),
    loop(width - wall * 2, depth - wall * 2, 0.9, () => 0.16),
    loop(width - 0.76, depth - 0.76, 1.15, () => 0),
    loop(width, depth, 1.35, () => 0.48),
    loop(width - 2 * inset + 1.05, depth - 2 * inset + 1.05, 2.02, z => surface(z) - 0.72),
    ...crown,
  ], false, [0, surface(0), 0], [0, surface(0) - 1.7, 0])
}

export function stemCross(height: number, outer = 4.05, bar = 1.2, bevelSegments = 3) {
  const a = outer / 2, b = bar / 2
  const points = [[-b,-a],[b,-a],[b,-b],[a,-b],[a,b],[b,b],[b,a],[-b,a],[-b,b],[-a,b],[-a,-b],[-b,-b]]
  return extrude(new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z))), height, 0.06, bevelSegments)
}

export function coil(radius: number, height: number, wire: number, turns: number, detail = 10) {
  const helix = new class extends T.Curve<T.Vector3> {
    constructor() { super() }
    getPoint(t: number, result = new T.Vector3()) {
      const theta = t * Math.PI * 2 * turns
      return result.set(Math.cos(theta) * radius, height * t, Math.sin(theta) * radius)
    }
  }()
  return new T.TubeGeometry(helix, Math.ceil(turns * detail), wire, detail > 12 ? 8 : 4, false)
}

export function tube(points: number[][], radius: number, detail = true) {
  return new T.TubeGeometry(new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z))), points.length * (detail ? 6 : 3), radius, detail ? 8 : 4)
}

export function turnedKnob(radius: number, height: number, grooves = 72) {
  const radial = grooves * 3
  const rings = [[radius - 0.4, 0], [radius, 0.45], [radius, height - 0.55], [radius - 0.52, height], [radius - 1.05, height + 0.05]]
  const loops = rings.map(([r, y], ringIndex) => Array.from({ length: radial }, (_, i) => {
    const angle = i * 2 * Math.PI / radial
    const root = r - (ringIndex === 1 || ringIndex === 2 ? (i % 3 === 0 ? 0.21 : 0) : 0)
    return [Math.cos(angle) * root, y, Math.sin(angle) * root]
  }))
  return perimeterTangents(loft(loops, false, [0, height + 0.05, 0], [0, 0, 0]), loops.length, radial)
}
