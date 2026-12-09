import * as T from 'three'
import { capHeight } from './geometry'
import { pointAt, type KeyboardKey } from './layout'
import { keys, spec } from './spec'

export function makeLegends(visibleKeys: readonly KeyboardKey[] = keys) {
  const marked = visibleKeys.filter(key => key.label)
  const columns = Math.min(12, Math.max(1, marked.length))
  const width = marked.length === 1 ? 192 : 96
  const height = marked.length === 1 ? 132 : 72
  const canvas = document.createElement('canvas')
  canvas.width = columns * width
  canvas.height = Math.ceil(marked.length / columns) * height
  const context = canvas.getContext('2d')!
  const vertices: number[] = [], uv: number[] = [], indices: number[] = []
  marked.forEach((key, i) => {
    const left = i % columns * width, top = Math.floor(i / columns) * height
    const color = key.color === 'modifier' || key.color === 'arrow' ? spec.colors.lightLegend : spec.colors.darkLegend
    context.textBaseline = 'middle'
    context.textAlign = 'center'
    context.fillStyle = color
    const arrow = /^[←↑↓→]$/.test(key.label)
    const scale = height / 88
    const size = (arrow ? 48 : key.label.length === 1 ? 45 : key.label.length < 5 ? 30 : 24) * scale
    context.font = `${arrow ? 700 : 600} ${size}px Arial, sans-serif`
    const u = left + width / 2, v = top + height / 2
    context.fillText(key.label, u, v + (key.secondary ? 18 * scale : 0), width - 16 * scale)
    if (key.secondary) {
      context.font = `600 ${28 * scale}px Arial, sans-serif`
      context.fillText(key.secondary, u, v - 20 * scale)
    }
    // Follow the cap dish so the atlas sits on the sculpted top at oblique angles.
    const center = key.u > 1.25 ? -(key.u - 1) * spec.pitch * 0.24 : 0
    const base = vertices.length / 3
    const ySteps = 10
    for (let row = 0; row <= ySteps; row++) {
      const fraction = row / ySteps
      const z = (fraction - 0.5) * 9.15
      const y = capHeight(key.profile, z) + 0.105
      const cellV = 1 - (top + 1 + fraction * (height - 2)) / canvas.height
      for (const side of [0, 1]) {
        const point = pointAt(key, center + (side - 0.5) * 12.75, z)
        vertices.push(point.x, y, point.z)
        uv.push((left + 1 + side * (width - 2)) / canvas.width, cellV)
      }
      if (row > 0) {
        const a = base + (row - 1) * 2
        indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3)
      }
    }
  })
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const material = new T.MeshStandardMaterial({ map, alphaToCoverage: true, depthWrite: false, alphaTest: 0.055, roughness: 0.73 })
  const ink = new T.Mesh(geometry, material)
  ink.name = 'legend-atlas'
  ink.receiveShadow = true
  return ink
}
