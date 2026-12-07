import { InstancedMesh, Material, Mesh, Object3D, Texture, type BufferGeometry } from 'three'

export function disposeModel(model: Object3D) {
  const geometries = new Set<BufferGeometry>(), materials = new Set<Material>(), textures = new Set<Texture>()
  model.traverse(object => {
    if (!(object instanceof Mesh)) return
    if (object instanceof InstancedMesh) object.dispose()
    geometries.add(object.geometry)
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
  })
  for (const material of materials) {
    for (const resource of Object.values(material)) if (resource instanceof Texture) textures.add(resource)
    material.dispose()
  }
  for (const geometry of geometries) geometry.dispose()
  for (const texture of textures) texture.dispose()
}
