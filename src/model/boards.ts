import { aliceCase, aliceKeys } from './alice'
import type { KeyboardKey } from './layout'
import { keys, layerIds, spec, type LayerId } from './spec'

export const boardIds = ['75', 'alice'] as const
export type BoardId = (typeof boardIds)[number]

type Board = {
  name: string
  label: string
  code: string
  finish: string
  form: string
  width: number
  depth: number
  keys: readonly KeyboardKey[]
  layers: readonly LayerId[]
}

export const boards: Record<BoardId, Board> = {
  '75': {
    name: 'KEYFORM 75', label: '75%', code: 'KF–75', finish: 'Blush / Charcoal', form: '75%',
    width: spec.case.width, depth: spec.case.depth, keys, layers: layerIds,
  },
  alice: {
    name: 'KEYFORM Alice', label: 'Alice', code: 'KF–Alice', finish: 'Charcoal / Mint', form: 'Compact Alice',
    width: aliceCase.width, depth: aliceCase.depth, keys: aliceKeys,
    layers: layerIds.filter(id => id !== 'rotary-encoder' && id !== 'rotary-knob'),
  },
}
