import { Box3, Matrix4, Quaternion, Vector3 } from 'three'
import type { LayerId } from '../model/spec'

type Shot = { direction: readonly [number, number, number]; fill: readonly [number, number] }

export const presets = {
  hero: { direction: [0.46, 0.62, 0.87], fill: [0.89, 0.78] },
  exploded: { direction: [0.32, 0.51, 1], fill: [0.88, 0.79] },
  keycap: { direction: [0.44, 0.56, 1], fill: [0.64, 0.67] },
  macro: { direction: [0.62, 0.37, 1], fill: [0.57, 0.77] },
  switch: { direction: [0.32, 0.72, 1], fill: [0.84, 0.76] },
  plate: { direction: [0.28, 1.05, 1], fill: [0.89, 0.77] },
  pcb: { direction: [0.19, 1.24, 1], fill: [0.9, 0.78] },
  case: { direction: [0.64, 0.54, 1], fill: [0.87, 0.74] },
  dial: { direction: [0.67, 0.55, 1], fill: [0.55, 0.62] },
} as const satisfies Record<string, Shot>

export type Frame = { target: Vector3; orientation: Quaternion; distance: number; zoom: number }
export const createFrame = (): Frame => ({ target: new Vector3(), orientation: new Quaternion(), distance: 530, zoom: 1 })

export function layerPreset(layer: LayerId, keycap: boolean): Shot {
  if (layer === 'keycaps' && keycap) return presets.keycap
  if (layer === 'mounting-plate') return presets.plate
  if (layer === 'pcb' || layer === 'acoustic-foam') return presets.pcb
  if (layer === 'rotary-knob' || layer === 'rotary-encoder') return presets.dial
  if (layer.startsWith('switch')) return presets.switch
  return presets.case
}

export function createFramer() {
  const half = new Vector3(), right = new Vector3(), up = new Vector3(), direction = new Vector3()
  const vertical = new Vector3(0, 1, 0), matrix = new Matrix4(), origin = new Vector3()
  const projected = (axis: Vector3) => Math.abs(axis.x) * half.x + Math.abs(axis.y) * half.y + Math.abs(axis.z) * half.z

  return (frame: Frame, bounds: Box3, preset: Shot, width: number, height: number, blend = 0) => {
    bounds.getCenter(frame.target)
    bounds.getSize(half).multiplyScalar(0.5)
    direction.set(...preset.direction)
    if (blend) {
      const goal = presets.exploded.direction
      direction.set(direction.x + (goal[0] - direction.x) * blend,
        direction.y + (goal[1] - direction.y) * blend, direction.z + (goal[2] - direction.z) * blend)
    }
    frame.orientation.setFromRotationMatrix(matrix.lookAt(direction, origin, vertical))
    right.set(1, 0, 0).applyQuaternion(frame.orientation)
    up.set(0, 1, 0).applyQuaternion(frame.orientation)
    frame.zoom = Math.min(width * preset.fill[0] / Math.max(2, 2 * projected(right)),
      height * preset.fill[1] / Math.max(2, 2 * projected(up)))
    frame.distance = Math.max(530, half.length() + 210)
    return frame
  }
}

export const composeFrame = createFramer()
