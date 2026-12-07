import { Box3, Mesh, MeshStandardMaterial, TubeGeometry } from 'three'
import { buildMacroSwitch } from '../model/switch'
import { ease, unit } from './motion'

const spacing: Record<string, number> = { 'lower-housing': 0, contacts: 1.5, spring: 5.4, 'upper-housing': 9.3, stem: 16.8 }

export function makeMacroModel(initiallyOpen: boolean) {
  const model = buildMacroSwitch()
  const coil = model.getObjectByName('coil') as Mesh<TubeGeometry>
  const positions = coil.geometry.getAttribute('position')
  const { radialSegments, tubularSegments } = coil.geometry.parameters
  const rest = positions.array.slice()
  const fractions = new Float32Array(positions.count)
  for (let i = 0; i < positions.count; i++) fractions[i] = Math.floor(i / (radialSegments + 1)) / tubularSegments
  const lid = model.getObjectByName('upper-housing')!
  const lidMeshes = lid.children.filter((part): part is Mesh<TubeGeometry, MeshStandardMaterial> => part instanceof Mesh)

  const closedBox = new Box3().setFromObject(model)
  for (const part of model.children) part.position.y = spacing[part.name]
  const openBox = new Box3().setFromObject(model)
  const bounds = new Box3()
  let wanted = initiallyOpen
  let settledOpen = initiallyOpen
  let travel = 0
  let spread = initiallyOpen ? 1 : 0
  let from = spread
  let time = 1

  function applyPositions() {
    for (const part of model.children) part.position.y = spacing[part.name] * spread - (part.name === 'stem' ? travel : 0)
    bounds.min.copy(closedBox.min).lerp(openBox.min, spread)
    bounds.max.copy(closedBox.max).lerp(openBox.max, spread)
  }

  function applyLid(open: boolean) {
    for (const part of lidMeshes) {
      part.material.transparent = !open
      part.material.depthWrite = open
      part.material.opacity = open ? 1 : 0.26
      part.material.needsUpdate = true
      part.castShadow = open
    }
  }
  applyPositions()
  applyLid(initiallyOpen)

  return {
    model, bounds,
    step(dt: number, open: boolean, position: number, reduced: boolean) {
      if (wanted !== open) {
        wanted = open
        from = spread
        time = 0
      }
      const previousSpread = spread
      const previousTravel = travel
      const targetTravel = open ? 0 : position
      time = reduced ? 1 : unit(time + dt / 0.72)
      spread = from + ((open ? 1 : 0) - from) * ease(time)
      travel = reduced ? targetTravel : travel + (targetTravel - travel) * -Math.expm1(-dt * 14)
      if (Math.abs(targetTravel - travel) < 0.004) travel = targetTravel
      if (travel !== previousTravel) {
        for (let i = 0; i < positions.count; i++) positions.setY(i, rest[i * 3 + 1] - travel * fractions[i])
        positions.needsUpdate = true
        coil.geometry.computeVertexNormals()
      }
      const solidLid = spread > 0.14
      if (settledOpen !== solidLid) {
        settledOpen = solidLid
        applyLid(solidLid)
      }
      const changed = previousSpread !== spread || previousTravel !== travel
      if (changed) applyPositions()
      return { changed, active: time < 1 || travel !== targetTravel }
    },
  }
}
