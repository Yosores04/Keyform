export const switchKinds = ['linear', 'tactile', 'clicky'] as const
export type SwitchKind = (typeof switchKinds)[number]

type SwitchProfile = {
  label: string
  mechanism: string
  description: string
  reference: string
  source: string
  color: string
  travel: number
  actuation: number
  actuationForce: number
  pressurePoint: number | null
}

export const switchProfiles: Record<SwitchKind, SwitchProfile> = {
  linear: {
    label: 'Linear', mechanism: 'Straight stem',
    description: 'The stem moves against the spring in one smooth stroke. The contacts close partway through its travel.',
    reference: 'CHERRY MX2A Red', source: 'https://www.cherry.de/en-us/product/mx2a-red',
    color: '#b97754', travel: 4, actuation: 2, actuationForce: 45, pressurePoint: null,
  },
  tactile: {
    label: 'Tactile', mechanism: 'Molded stem bump',
    description: 'A bump on the stem pushes against the moving contact leaf. Resistance rises and falls as the leaf passes the bump.',
    reference: 'CHERRY MX2A Brown', source: 'https://www.cherry.de/en-us/product/mx2a-brown',
    color: '#80543d', travel: 4, actuation: 2, actuationForce: 45, pressurePoint: 55,
  },
  clicky: {
    label: 'Clicky', mechanism: 'Two-piece click jacket',
    description: 'A separate jacket slips down the stem and strikes the housing. That snap creates the click as the switch actuates.',
    reference: 'CHERRY MX2A Blue', source: 'https://www.cherry.de/en-us/product/mx2a-blue',
    color: '#4a70b2', travel: 4, actuation: 2.2, actuationForce: 50, pressurePoint: 60,
  },
}

export function isActuated(kind: SwitchKind, displacement: number) {
  return displacement >= switchProfiles[kind].actuation
}
