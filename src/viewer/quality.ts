export type QualityTier = 'low' | 'medium' | 'high'
export type QualityMode = 'auto' | QualityTier
export const qualitySettings = {
  low: { pixelRatio: 0.85, shadow: 512, shadowRadius: 2.2 },
  medium: { pixelRatio: 1.2, shadow: 1024, shadowRadius: 3.1 },
  high: { pixelRatio: 1.65, shadow: 1536, shadowRadius: 4 },
} as const

const tiers: QualityTier[] = ['low', 'medium', 'high']

export class QualityGovernor {
  private automatic: QualityTier
  private mode: QualityMode = 'auto'
  private slow = 0
  private fast = 0
  private cooldown = 0

  constructor(initial: QualityTier = 'medium') { this.automatic = initial }
  get tier(): QualityTier { return this.mode === 'auto' ? this.automatic : this.mode }

  setMode(mode: QualityMode) {
    if (this.mode === mode) return
    this.mode = mode
    this.slow = this.fast = 0
  }

  sample(interval: number) {
    if (this.mode !== 'auto' || !Number.isFinite(interval) || interval <= 0) return this.tier
    const elapsed = Math.min(interval, 170)
    this.cooldown = Math.max(0, this.cooldown - elapsed)
    this.slow = interval > 32 ? this.slow + elapsed : Math.max(0, this.slow - elapsed * 2)
    this.fast = interval < 19 ? this.fast + elapsed : 0
    const index = tiers.indexOf(this.automatic)
    if (!this.cooldown && this.slow > 650 && index > 0) this.change(tiers[index - 1])
    else if (!this.cooldown && this.fast > 2500 && index < tiers.length - 1) this.change(tiers[index + 1])
    return this.tier
  }

  private change(tier: QualityTier) {
    this.automatic = tier
    this.slow = this.fast = 0
    this.cooldown = 1600
  }
}
