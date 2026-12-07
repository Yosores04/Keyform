import { assembly, explode, type LayerId } from '../model/spec'

export const motionSettings = {
  duration: 2.9,
  shortest: 0.28,
  scrubTime: 0.115,
  cameraDuration: 1.06,
  macroDuration: 1.26,
  stopDistance: 0.0006,
} as const

export const layerWindows: Record<LayerId, readonly [number, number]> = {
  'bottom-case': [0, 1],
  'acoustic-foam': [0.43, 0.99],
  pcb: [0.32, 0.98],
  gaskets: [0.28, 0.97],
  'mounting-plate': [0.23, 0.96],
  stabilizers: [0.18, 0.95],
  'switch-housings': [0.15, 0.94],
  'switch-springs': [0.15, 0.94],
  'switch-stems': [0.15, 0.94],
  'rotary-encoder': [0.15, 0.94],
  'top-case': [0.075, 0.93],
  'rotary-knob': [0, 0.9],
  keycaps: [0, 0.9],
}

export type AssemblyStatus = 'assembled' | 'exploding' | 'exploded' | 'inspection' | 'reassembling' | 'idle'
export const unit = (value: number) => Math.min(1, Math.max(0, value))
export const ease = (t: number) => t * t * t * (10 + t * (-15 + 6 * t))

export function layerHeight(layer: LayerId, progress: number) {
  const [start, end] = layerWindows[layer]
  const t = unit((progress - start) / (end - start))
  return assembly[layer] + explode[layer] * t * t * (3 - 2 * t)
}

export class AssemblyMotion {
  progress = 0
  private destination = 0
  private origin = 0
  private elapsed = 0
  private duration: number = motionSettings.duration
  private source: 'button' | 'scroll' = 'button'

  get active() { return this.progress !== this.destination }
  get status(): AssemblyStatus {
    if (this.active) return this.destination > this.progress ? 'exploding' : 'reassembling'
    return this.progress === 0 ? 'assembled' : this.progress === 1 ? 'exploded' : 'idle'
  }

  play(to: 0 | 1) {
    if (this.source === 'button' && this.destination === to) return
    this.source = 'button'
    this.origin = this.progress
    this.destination = to
    this.elapsed = 0
    this.duration = Math.max(motionSettings.shortest, motionSettings.duration * Math.pow(Math.abs(to - this.origin), 0.72))
  }

  scrub(to: number) {
    this.source = 'scroll'
    this.destination = unit(to)
  }

  step(dt: number, reduced = false) {
    if (!this.active) return this.progress
    if (reduced) {
      this.progress = this.destination
      return this.progress
    }
    if (this.source === 'scroll') {
      const difference = this.destination - this.progress
      this.progress += difference * -Math.expm1(-dt / motionSettings.scrubTime)
      if (Math.abs(this.progress - this.destination) < motionSettings.stopDistance) this.progress = this.destination
    } else {
      this.elapsed += dt
      const time = unit(this.elapsed / this.duration)
      this.progress = time === 1 ? this.destination : this.origin + (this.destination - this.origin) * ease(time)
    }
    return this.progress
  }
}
