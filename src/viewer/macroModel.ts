import { Box3, Mesh, MeshStandardMaterial, TubeGeometry } from 'three'
import { buildSwitchLab } from '../model/switchLab'
import { isActuated, switchProfiles, type SwitchKind } from '../model/switchProfiles'
import { ease, unit } from './motion'

const spacing: Record<string, number> = { 'lower-housing': 0, contacts: 1.5, spring: 5.4, 'upper-housing': 9.3, 'click-jacket': 13.65, stem: 16.8 }

export function makeMacroModel(initiallyOpen: boolean, initialKind: SwitchKind = 'linear') {
  const { model, stemFinish, cam, jacket } = buildSwitchLab()
  const coil = model.getObjectByName('coil') as Mesh<TubeGeometry>
  const positions = coil.geometry.getAttribute('position')
  const { radialSegments, tubularSegments } = coil.geometry.parameters
  const rest = positions.array.slice()
  const fractions = new Float32Array(positions.count)
  for (let i = 0; i < positions.count; i++) fractions[i] = Math.floor(i / (radialSegments + 1)) / tubularSegments
  const lid = model.getObjectByName('upper-housing')!
  const lidMeshes = lid.children.filter((part): part is Mesh<TubeGeometry, MeshStandardMaterial> => part instanceof Mesh)
  const contact = (model.getObjectByName('moving-contact-and-pin') as Mesh<TubeGeometry>).geometry
  const contactPositions = contact.getAttribute('position')
  const contactRest = contactPositions.array.slice()
  const contactWeights = new Float32Array(contactPositions.count)
  for (let i = 0; i < contactPositions.count; i++) {
    const segment = Math.floor(i / (contact.parameters.radialSegments + 1))
    contactWeights[i] = unit((segment / contact.parameters.tubularSegments - 0.45) / 0.55) ** 2
  }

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
  let kind = initialKind
  let contactsClosed = false

  function applyPositions() {
    for (const part of model.children) part.position.y = spacing[part.name] * spread - (part.name === 'stem' ? travel : 0)
    if (kind === 'clicky') {
      const profile = switchProfiles.clicky
      const slip = 0.76 * ease(unit((travel - profile.actuation) / 0.14))
      jacket.position.y -= Math.min(profile.travel, travel + slip)
    }
    bounds.min.copy(closedBox.min).lerp(openBox.min, spread)
    bounds.max.copy(closedBox.max).lerp(openBox.max, spread)
  }

  function applyKind() {
    stemFinish.color.set(switchProfiles[kind].color)
    cam.visible = kind === 'tactile'
    jacket.visible = kind === 'clicky'
  }

  function moveContact(closed: boolean) {
    for (let i = 0; i < contactPositions.count; i++) {
      contactPositions.setX(i, contactRest[i * 3] + (closed ? 0 : 0.65) * contactWeights[i])
    }
    contactPositions.needsUpdate = true
    contact.computeVertexNormals()
    contact.computeBoundingSphere()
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
  applyKind()
  moveContact(false)

  return {
    model, bounds,
    step(dt: number, open: boolean, position: number, reduced: boolean, selected: SwitchKind = 'linear') {
      const kindChanged = kind !== selected
      if (kindChanged) {
        kind = selected
        applyKind()
      }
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
      const closed = isActuated(kind, travel)
      if (contactsClosed !== closed) {
        contactsClosed = closed
        moveContact(closed)
      }
      const solidLid = spread > 0.14
      if (settledOpen !== solidLid) {
        settledOpen = solidLid
        applyLid(solidLid)
      }
      const changed = kindChanged || previousSpread !== spread || previousTravel !== travel
      if (changed) applyPositions()
      return { changed, active: time < 1 || travel !== targetTravel }
    },
  }
}
