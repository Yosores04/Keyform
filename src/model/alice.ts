import { spec, type CapColor } from './spec'
import { pointAt, type KeyboardKey } from './layout'

export type AliceHalf = 'left' | 'right'
type PlanPoint = [number, number]
type Entry = [label: string, units?: number, color?: CapColor, secondary?: string]
const leftRows: Entry[][] = [
  [['Esc', 1, 'modifier'], ['1', 1, 'alpha', '!'], ['2', 1, 'alpha', '@'], ['3', 1, 'alpha', '#'], ['4', 1, 'alpha', '$'], ['5', 1, 'alpha', '%'], ['6', 1, 'alpha', '^']],
  [['Tab', 1.5, 'modifier'], ['Q'], ['W'], ['E'], ['R'], ['T']],
  [['Caps', 1.75, 'modifier'], ['A'], ['S'], ['D'], ['F'], ['G']],
  [['Shift', 2.25, 'modifier'], ['Z'], ['X'], ['C'], ['V'], ['B']],
  [['Ctrl', 1.25, 'modifier'], ['Win', 1.25, 'modifier'], ['Alt', 1.25, 'modifier'], ['', 2.25, 'accent'], ['Fn', 1, 'modifier']],
]
const rightRows: Entry[][] = [
  [['7', 1, 'alpha', '&'], ['8', 1, 'alpha', '*'], ['9', 1, 'alpha', '('], ['0', 1, 'alpha', ')'], ['-', 1, 'alpha', '_'], ['=', 1, 'alpha', '+'], ['Backspace', 2, 'modifier']],
  [['Y'], ['U'], ['I'], ['O'], ['P'], ['[', 1, 'alpha', '{'], [']', 1, 'alpha', '}'], ['\\', 1.5, 'modifier', '|']],
  [['H'], ['J'], ['K'], ['L'], [';', 1, 'alpha', ':'], ["'", 1, 'alpha', '"'], ['Enter', 2.25, 'modifier']],
  [['B'], ['N'], ['M'], [',', 1, 'alpha', '<'], ['.', 1, 'alpha', '>'], ['/', 1, 'alpha', '?'], ['Shift', 1.75, 'modifier'], ['↑', 1, 'arrow']],
  [['', 2.75, 'accent'], ['Alt', 1.25, 'modifier'], ['Fn', 1.25, 'modifier'], ['←', 1, 'arrow'], ['↓', 1, 'arrow'], ['→', 1, 'arrow']],
]

export const aliceHalves = ['left', 'right'] as const
export const aliceField = {
  left: 7.25 * spec.pitch,
  right: 8.75 * spec.pitch,
  halfDepth: 2.5 * spec.pitch,
  angle: 12 * Math.PI / 180,
}
const padding = 13.2
const pivotGap = 16

function halfOrigin(half: AliceHalf) {
  const sign = half === 'left' ? -1 : 1
  return { x: sign * pivotGap, z: 0, angle: sign * aliceField.angle }
}

function rawOutline(extra: number): PlanPoint[] {
  const left = halfOrigin('left'), right = halfOrigin('right')
  const back = -aliceField.halfDepth - extra, front = aliceField.halfDepth + extra
  const toPoint = ({ x, z }: { x: number; z: number }): PlanPoint => [x, z]
  return [
    toPoint(pointAt(left, -aliceField.left - extra, back)),
    toPoint(pointAt(left, 0, back)),
    toPoint(pointAt(right, 0, back)),
    toPoint(pointAt(right, aliceField.right + extra, back)),
    toPoint(pointAt(right, aliceField.right + extra, front)),
    toPoint(pointAt(right, 0, front)),
    [0, pointAt(right, 0, front).z - 7.5],
    toPoint(pointAt(left, 0, front)),
    toPoint(pointAt(left, -aliceField.left - extra, front)),
  ]
}

const stock = rawOutline(padding)
const xs = stock.map(([x]) => x), zs = stock.map(([, z]) => z)
const centerX = (Math.max(...xs) + Math.min(...xs)) / 2
const centerZ = (Math.max(...zs) + Math.min(...zs)) / 2

export const aliceCase = { width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs), padding }

export function aliceOutline(extra: number): PlanPoint[] {
  return rawOutline(extra).map(([x, z]) => [x - centerX, z - centerZ])
}

export function aliceHalfPoint(half: AliceHalf, x: number, z: number) {
  const origin = halfOrigin(half)
  const point = pointAt(origin, x, z)
  return { x: point.x - centerX, z: point.z - centerZ, angle: origin.angle }
}

export function aliceWindow(half: AliceHalf): PlanPoint[] {
  const rows = half === 'left' ? leftRows : rightRows
  const clearance = 1.26
  const start = half === 'left' ? -aliceField.left : 0
  const left = start - clearance
  const right = rows.map(row => start + row.reduce((units, [, u = 1]) => units + u, 0) * spec.pitch + clearance)
  const back = -aliceField.halfDepth - 1.18, front = aliceField.halfDepth + 1.18
  const window: PlanPoint[] = [[left, back], [right[0], back]]
  for (let row = 1; row < right.length; row++) {
    if (right[row] === right[row - 1]) continue
    const seam = row * spec.pitch - aliceField.halfDepth
    window.push([right[row - 1], seam], [right[row], seam])
  }
  window.push([right[right.length - 1], front], [left, front])
  return window.map(([x, z]) => {
    const point = aliceHalfPoint(half, x, z)
    return [point.x, point.z]
  })
}

export const aliceKeys = aliceHalves.flatMap(half => {
  const rows = half === 'left' ? leftRows : rightRows
  return rows.flatMap((row, index) => {
    let cursor = half === 'left' ? -aliceField.left : 0
    return row.map(([label, u = 1, color = 'alpha', secondary], column): KeyboardKey & { half: AliceHalf; angle: number } => {
      const pose = aliceHalfPoint(half, cursor + u * spec.pitch / 2, (index - 2) * spec.pitch)
      cursor += u * spec.pitch
      return { id: `${half}-${index + 1}-${column + 1}`, label, u, color, secondary, profile: index + 1, half, ...pose }
    })
  })
})

export const aliceSpacebars = aliceKeys.filter(key => key.label === '')
