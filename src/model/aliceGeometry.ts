import { Path, Shape, Vector2 } from 'three'
import { aliceCase, aliceField, aliceHalfPoint, aliceHalves, aliceOutline, aliceWindow } from './alice'
import { extrude } from './geometry'

function traceOutline(path: Path, outline: [number, number][], radius: number, reversed = false) {
  const points = outline.map(([x, z]) => new Vector2(x, -z))
  if (reversed) points.reverse()
  points.forEach((point, index) => {
    const previous = points[(index + points.length - 1) % points.length]
    const next = points[(index + 1) % points.length]
    const before = point.clone().lerp(previous, Math.min(0.42, radius / point.distanceTo(previous)))
    const after = point.clone().lerp(next, Math.min(0.42, radius / point.distanceTo(next)))
    if (index === 0) path.moveTo(before.x, before.y)
    else path.lineTo(before.x, before.y)
    path.quadraticCurveTo(point.x, point.y, after.x, after.y)
  })
  path.closePath()
}

export function alicePanel(extra: number, radius = 3) {
  const shape = new Shape()
  traceOutline(shape, aliceOutline(extra), radius)
  return shape
}

export function alicePocket(extra: number, height: number, bevel: number) {
  const shape = alicePanel(extra, 5)
  const cavity = new Path()
  traceOutline(cavity, aliceOutline(10.55), 3.2, true)
  shape.holes.push(cavity)
  return extrude(shape, height, bevel)
}

export function aliceBezel(height: number) {
  const lip = alicePanel(aliceCase.padding - 0.32, 5)
  for (const half of aliceHalves) {
    const cutout = new Path()
    traceOutline(cutout, aliceWindow(half), 0.38, true)
    lip.holes.push(cutout)
  }
  return extrude(lip, height, 0.24)
}

function wingLocations(fractions: number[], offset: number) {
  return aliceHalves.flatMap(half => {
    const sign = half === 'left' ? -1 : 1
    return fractions.flatMap(fraction => [-1, 1].map(edge =>
      aliceHalfPoint(half, sign * aliceField[half] * fraction, edge * (aliceField.halfDepth + offset))))
  })
}

export const aliceMounts = {
  gaskets: wingLocations([0.23, 0.72], 7.24),
  screws: wingLocations([0.1, 0.92], 8.3),
  feet: wingLocations([0.65], -9),
}
