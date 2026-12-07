import * as T from 'three'
import { coil, ring, slab, stemCross, taperedShell, tube } from './geometry'
import { spec } from './spec'

export type Part = { geometry: T.BufferGeometry; material: T.Material; position?: [number, number, number]; name: string }
const colors = spec.colors
export function finish(color: string, roughness: number, metalness = 0) {
  return new T.MeshStandardMaterial({ color, roughness, metalness })
}

export function switchParts(macro = false) {
  const base = finish(colors.housingBase, 0.53)
  const lid = finish(colors.housingTop, 0.33)
  const stem = finish(colors.stem, 0.38)
  const steel = finish(colors.steel, 0.25, 0.87)
  const contact = finish(colors.copper, 0.3, 0.79)
  const count = macro ? 36 : 12
  const molding = (w: number, y: number, d: number, r: number, bevel: number) => slab(w, y, d, r, bevel, macro)
  const guide = new T.CylinderGeometry(1.9, 1.9, 1.55, count, 1, true).translate(0, 2.05, 0)
  const well = new T.CylinderGeometry(1.48, 1.48, 2.65, count).translate(0, -0.65, 0)

  const lower: Part[] = [
    { name: 'floor', geometry: molding(13.65, 1.45, 13.65, 0.85, 0.2), material: base },
    { name: 'guide-walls', geometry: ring(13.65, 3.45, 13.65, 1, 0.85, 0.14, macro), material: base, position: [0, 1.25, 0] },
    { name: 'spring-guide', geometry: guide, material: base },
    { name: 'pcb-post', geometry: well, material: base },
  ]
  const top: Part[] = [
    { name: 'upper-shell', geometry: taperedShell(15.45, 15.45, 10.5, 10.5, 5.05, 6.6, 6.6, macro ? 6 : 3), material: lid, position: [0, 4.55, 0] },
  ]
  for (const side of [-1, 1]) {
    lower.push({ name: `latch-${side}`, geometry: molding(1.2, 2.2, 3.7, 0.23, 0.12), material: base, position: [side * 7, 2.2, 0] })
    top.push({ name: `clip-${side}`, geometry: molding(0.9, 2.45, 3.3, 0.2, 0.1), material: lid, position: [side * 7.1, 3.9, 0] })
  }
  const slider: Part[] = [
    { name: 'carriage', geometry: molding(7.0, 1.25, 6, 0.48, 0.12), material: stem, position: [0, 7.45, 0] },
    { name: 'collar', geometry: molding(5.95, 2, 5.95, 0.6, 0.17), material: stem, position: [0, 8.55, 0] },
    { name: 'cross-mount', geometry: stemCross(3.35, 4.05, 1.2, macro ? 3 : 1), material: stem, position: [0, 10.55, 0] },
  ]
  if (macro) {
    for (const side of [-1, 1]) {
      lower.push({ name: `guide-rail-${side}`, geometry: slab(1.05, 2.95, 3.3), material: base, position: [side * 5.35, 1.4, 0] })
      slider.push({ name: `sliding-rail-${side}`, geometry: slab(1.7, 3.9, 2.4), material: stem, position: [side * 3.1, 4.4, 0] })
    }
    slider.push({ name: 'spring-post', geometry: new T.CylinderGeometry(1.45, 1.35, 3.5, count), material: stem, position: [0, 6.4, 0] })
  }
  const spring: Part[] = [{ name: 'coil', geometry: coil(2.16, 6.05, 0.125, 7.5, macro ? 22 : 5), material: steel, position: [0, 1.26, 0] }]
  const contacts: Part[] = [
    { name: 'fixed-contact-and-pin', geometry: tube([[-3.81, -2.35, -2.1], [-3.81, 4.65, -2.1], [-3.81, 5.4, -1.15]], 0.35, macro), material: contact },
    { name: 'moving-contact-and-pin', geometry: tube([[2.54, -2.35, -5.08], [2.54, 2.2, -5.08], [1.1, 5.4, -5.08], [-3.45, 5.35, -1.15]], 0.32, macro), material: contact },
  ]
  return { lower, top, slider, spring, contacts }
}

export function addPart(group: T.Group, part: Part) {
  const mesh = new T.Mesh(part.geometry, part.material)
  mesh.name = part.name
  if (part.position) mesh.position.set(...part.position)
  mesh.castShadow = true
  mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

export const macroIds = ['lower-housing', 'contacts', 'spring', 'upper-housing', 'stem'] as const

export function buildMacroSwitch() {
  const parts = switchParts(true)
  const model = new T.Group()
  model.name = 'keyform-linear-switch'
  const ordered = [parts.lower, parts.contacts, parts.spring, parts.top, parts.slider]
  for (const [index, id] of macroIds.entries()) {
    const group = new T.Group()
    group.name = id
    ordered[index].forEach(part => addPart(group, part))
    model.add(group)
  }
  return model
}
