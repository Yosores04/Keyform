import spec from './spec.json'

export { spec }
export const { assembly, explode } = spec
export type LayerId = keyof typeof assembly
export type CapColor = 'alpha' | 'modifier' | 'accent' | 'arrow'
export const layerIds = Object.keys(assembly) as LayerId[]
export const keys = spec.rows.flatMap((row, profile) => {
  let cursor = 0
  let previousColor: CapColor = 'alpha'
  return row.map((entry, column) => {
    const [label, width, color, secondary, start] = entry as [string, number?, CapColor?, string?, number?]
    cursor = start ?? cursor
    const u = width ?? 1
    const x = (cursor + u / 2 - spec.deckUnits / 2) * spec.pitch
    cursor += u
    const shade = color ?? (profile === 0 ? previousColor : 'alpha')
    previousColor = shade
    return { id: `r${profile + 1}-${column + 1}`, label, secondary, u, color: shade, profile, x, z: spec.rowCenters[profile] }
  })
})

export const stabilizers = keys.filter(key => key.u >= 2).map(key => ({
  ...key, span: key.u === 6.25 ? 50 : 11.94,
}))
export const switchOpenings = keys.map(({ x, z }) => ({ x, z, width: spec.plate.cutout, depth: spec.plate.cutout }))
export const encoder = { x: (15.75 - spec.deckUnits / 2) * spec.pitch, ...spec.encoder }

export const layers: Record<LayerId, { name: string; detail: string }> = {
  keycaps: { name: 'Keycaps', detail: 'Six sculpted rows guide the fingers. Each cap has a shallow dish and an MX-style socket.' },
  'rotary-knob': { name: 'Rotary knob', detail: 'Fine grooves add grip to the turned metal dial.' },
  'top-case': { name: 'Top case', detail: 'The anodized aluminium bezel frames the deck and captures the gasket-mounted plate.' },
  'switch-stems': { name: 'Stems', detail: 'Each stem slides along guides inside its housing and carries the keycap on a cross mount.' },
  'switch-springs': { name: 'Springs', detail: 'A steel coil compresses on the downstroke and returns the stem when released.' },
  'switch-housings': { name: 'Switch housings', detail: 'The two-piece housing guides the stem, retains the switch in the plate, and locates it on the PCB.' },
  'rotary-encoder': { name: 'Rotary encoder', detail: 'The encoder sends step pulses as the dial turns. Firmware maps those pulses to an action such as volume.' },
  stabilizers: { name: 'Stabilizers', detail: 'Wire links the two ends of each wide key so an off-center press lowers both sides together.' },
  'mounting-plate': { name: 'Mounting plate', detail: 'The 1.5 mm plate locates 81 switches in square cutouts and rests on gasket strips.' },
  gaskets: { name: 'Gaskets', detail: 'Compliant strips support the plate at the perimeter and soften its contact with the case.' },
  pcb: { name: 'Circuit board', detail: 'The PCB carries the switch matrix and controller. Its copper traces connect each switch to the matrix.' },
  'acoustic-foam': { name: 'Acoustic foam', detail: 'A thin sheet beneath the PCB fills part of the case cavity and damps some resonances.' },
  'bottom-case': { name: 'Bottom case', detail: 'A pocketed aluminium shell supports the assembly and provides its structural base.' },
}
