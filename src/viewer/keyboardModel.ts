import { Box3, Group, Mesh, Vector3 } from 'three'
import { boards, type BoardId } from '../model/boards'
import { keycap } from '../model/geometry'
import { buildKeyboard, keycapSocket } from '../model/keyboard'
import { makeLegends } from '../model/legends'
import { assembly, spec, type LayerId } from '../model/spec'
import { addPart, finish } from '../model/switch'
import { layerHeight } from './motion'

const tinyCasters = new Set(['rotary-encoder', 'stabilizers', 'switch-housings', 'switch-stems', 'switch-springs', 'gaskets'])
const hiddenDetail = new Set(['case-fasteners', 'gasket-seats', 'isolation-feet', 'controller', 'position-index'])
const enclosedLayers = new Set<LayerId>(['stabilizers', 'switch-springs', 'acoustic-foam', 'pcb', 'gaskets'])

export function makeKeyboardModel(board: BoardId = '75') {
  const { keys, layers: layerIds } = boards[board]
  const focusKey = keys.find(key => key.label === 'F')!
  const model = buildKeyboard(board)
  const layers = Object.fromEntries(layerIds.map((id, index) => [id, model.children[index] as Group])) as Record<LayerId, Group>
  const capLayer = layers.keycaps
  capLayer.add(makeLegends(keys))
  const allCaps = [...capLayer.children]
  const closeUp = new Group()
  closeUp.name = 'keycap-inspection'
  const polymer = finish(spec.colors[focusKey.color], 0.53)
  const { x, z, profile, u } = focusKey
  addPart(closeUp, { name: 'sculpted-cap', geometry: keycap(u, profile), material: polymer, position: [x, 0, z] }).rotation.y = focusKey.angle ?? 0
  addPart(closeUp, { name: 'stem-socket', geometry: keycapSocket(true), material: polymer, position: [x, 1.5, z] }).rotation.y = focusKey.angle ?? 0
  closeUp.add(makeLegends([focusKey]))
  capLayer.add(closeUp)
  closeUp.visible = false

  const shift = new Vector3()
  const localBounds = Object.fromEntries(layerIds.map(id => [id,
    new Box3().setFromObject(layers[id]).translate(shift.set(0, -assembly[id], 0))])) as Record<LayerId, Box3>
  const closeBounds = new Box3().setFromObject(closeUp).translate(shift.set(0, -assembly.keycaps, 0))
  const bounds = new Box3(), scratch = new Box3()
  const concealed = [layers['switch-housings'].getObjectByName('switch-contacts'),
    layers['switch-housings'].getObjectByName('lower-switch-shells'), capLayer.getObjectByName('cap-stem-sockets')]

  for (const id of layerIds) layers[id].traverse(object => {
    if (!(object instanceof Mesh)) return
    if (tinyCasters.has(id) || hiddenDetail.has(object.name) || object.parent?.name === 'illustrative-switch-matrix') object.castShadow = false
  })

  return {
    model, layers, bounds, localBounds,
    update(progress: number, selected: LayerId | '', close: boolean, lowDetail: boolean) {
      const interiors = progress > 0.065 || !!selected
      bounds.makeEmpty()
      for (const id of layerIds) {
        const group = layers[id]
        group.position.y = layerHeight(id, progress)
        group.visible = selected ? selected === id : (interiors || !enclosedLayers.has(id)) && !(lowDetail && id === 'switch-springs')
        if (group.visible) bounds.union(scratch.copy(id === 'keycaps' && close ? closeBounds : localBounds[id])
          .translate(shift.set(0, group.position.y, 0)))
      }
      for (const cap of allCaps) cap.visible = !close
      for (const part of concealed) if (part) part.visible = interiors && !close
      const contacts = concealed[0]
      if (contacts && lowDetail && !selected) contacts.visible = false
      closeUp.visible = close
    },
  }
}
