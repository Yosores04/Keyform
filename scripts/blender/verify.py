"""Round-trip the distributed GLBs and check their hierarchy and clearances."""

import json
from pathlib import Path
import struct

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
MODELS = ROOT / 'assets/models'
SPEC = json.loads((ROOT / 'src/model/spec.json').read_text(encoding='utf-8'))


def inspect(name):
    path = MODELS / f'{name}.glb'
    data = path.read_bytes()
    magic, version, length, json_length = struct.unpack_from('<4sIII', data)
    assert (magic, version, length) == (b'glTF', 2, len(data)), path
    metadata = json.loads(data[20:20 + json_length])
    assert 'KHR_draco_mesh_compression' in metadata['extensionsRequired'], path
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    root = bpy.data.objects[name]
    assert all(abs(value - 1) < 1e-5 for value in root.scale), name
    assert root.location.length < 1e-5, name
    print(f'{name}: {len(data):,} bytes, {len(root.children)} controllable groups')
    return root, metadata


keyboard, info = inspect('keyform-75')
assert 'EXT_mesh_gpu_instancing' in info['extensionsUsed']
assert {obj.name for obj in keyboard.children} == set(SPEC['assembly'])
for obj in keyboard.children:
    assert abs(obj.location.z - SPEC['assembly'][obj.name] / 1000) < 1e-6, obj.name
    assert obj.type == 'MESH' or any(child.type == 'MESH' for child in obj.children_recursive), obj.name

bezel = bpy.data.objects['machined-bezel']
assert abs(bezel.dimensions.x - 0.329) < 1e-5
assert abs(bezel.dimensions.y - 0.137) < 1e-5
hit, position, *_ = bezel.ray_cast(Vector((0, 0, 0.0038)), Vector((0, -1, 0)))
assert hit and abs(position.y + 0.0664) < 1e-5

plate = bpy.data.objects['switch-plate-cutouts']
x = (15.75 - SPEC['deckUnits'] / 2) * SPEC['pitch'] / 1000
y = -SPEC['encoder']['z'] / 1000
assert not plate.ray_cast(Vector((x + 0.0061, y, 0.005)), Vector((0, 0, -1)))[0]
assert plate.ray_cast(Vector((x + 0.007, y, 0.005)), Vector((0, 0, -1)))[0]

switch, _ = inspect('keyform-linear-switch')
assert {obj.name for obj in switch.children} == {'upper-housing', 'lower-housing', 'contacts', 'stem', 'spring'}
assert bpy.data.objects['coil'].data.polygons and bpy.data.objects['cross-mount'].data.polygons
print('Both assets round-trip with intact components, scale, and checked clearances.')
