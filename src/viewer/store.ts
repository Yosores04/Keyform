import { create } from 'zustand'
import { boards, type BoardId } from '../model/boards'
import type { LayerId } from '../model/spec'
import { switchProfiles, type SwitchKind } from '../model/switchProfiles'
import type { QualityMode } from './quality'

export type View = 'assembled' | 'exploded' | 'switch'
type State = {
  view: View
  board: BoardId
  layer: LayerId | ''
  switchKind: SwitchKind
  travel: number
  openSwitch: boolean
  resetCount: number
  keycapFocus: boolean
  scrollStudy: boolean
  scrollProgress: number
  quality: QualityMode
  setView: (view: View) => void
  setBoard: (board: BoardId) => void
  setLayer: (layer: State['layer']) => void
  setTravel: (travel: number) => void
  setSwitchKind: (switchKind: SwitchKind) => void
  setOpenSwitch: (openSwitch: boolean) => void
  resetCamera: () => void
  setKeycapFocus: (keycapFocus: boolean) => void
  setScrollStudy: (scrollStudy: boolean) => void
  setScrollProgress: (scrollProgress: number) => void
  setQuality: (quality: QualityMode) => void
}

export const useViewer = create<State>(set => ({
  view: 'assembled', board: '75', layer: '', switchKind: 'linear', travel: 0, openSwitch: true, resetCount: 0,
  keycapFocus: false, scrollStudy: false, scrollProgress: 0, quality: 'auto',
  setView: view => set(state => state.view === view && !state.layer && !state.scrollStudy ? state :
    { view, layer: '', travel: 0, openSwitch: true, keycapFocus: false, scrollStudy: false }),
  setBoard: board => set(state => {
    if (state.board === board) return state
    const layer = state.layer && boards[board].layers.includes(state.layer) ? state.layer : ''
    return { board, layer, keycapFocus: layer === 'keycaps' && state.keycapFocus }
  }),
  setLayer: layer => set(state => layer && !boards[state.board].layers.includes(layer) ? state :
    { layer, view: state.view === 'switch' ? 'exploded' : state.view, keycapFocus: false, scrollStudy: false }),
  setTravel: travel => set(state => ({ travel: Math.max(0, Math.min(travel, switchProfiles[state.switchKind].travel)) })),
  setSwitchKind: switchKind => set(state => switchKind === state.switchKind ? state :
    { switchKind, travel: Math.min(state.travel, switchProfiles[switchKind].travel) }),
  setOpenSwitch: openSwitch => set(state => state.openSwitch === openSwitch ? state : { openSwitch, travel: 0 }),
  resetCamera: () => set(state => ({ resetCount: state.resetCount + 1 })),
  setKeycapFocus: keycapFocus => set({ keycapFocus }),
  setScrollStudy: scrollStudy => set({ scrollStudy, scrollProgress: 0, view: 'assembled', layer: '', keycapFocus: false }),
  setScrollProgress: scrollProgress => set(state => state.scrollStudy && state.scrollProgress !== scrollProgress ? { scrollProgress } : state),
  setQuality: quality => set({ quality }),
}))
