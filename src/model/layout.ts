import type { CapColor } from './spec'

export type KeyPose = { x: number; z: number; angle?: number }
export type KeyboardKey = KeyPose & {
  id: string
  label: string
  secondary?: string
  u: number
  color: CapColor
  profile: number
}

export function pointAt(pose: KeyPose, x: number, z: number) {
  const angle = pose.angle ?? 0
  const c = Math.cos(angle), s = Math.sin(angle)
  return { x: pose.x + x * c + z * s, z: pose.z - x * s + z * c }
}
