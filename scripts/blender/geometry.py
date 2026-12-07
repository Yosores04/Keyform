"""Mesh primitives authored in millimetres, with a Y-up assembly convention."""

from math import cos, pi, sin

import bpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt

UNIT = 0.001


def xyz(coords):
    x, y, z = coords
    return x * UNIT, -z * UNIT, y * UNIT


def material(name, hex_color, roughness, metalness=0):
    def linear(channel):
        return channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4

    color = (*[linear(int(hex_color[i:i + 2], 16) / 255) for i in (1, 3, 5)], 1)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = color
    mat.use_nodes = True
    surface = mat.node_tree.nodes.get('Principled BSDF')
    surface.inputs['Base Color'].default_value = color
    surface.inputs['Roughness'].default_value = roughness
    surface.inputs['Metallic'].default_value = metalness
    return mat


def empty(name, parent=None, position=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.empty_display_size = 0.008
    obj.parent = parent
    obj.location = xyz(position)
    return obj


def object_from_mesh(name, mesh, parent, position=(0, 0, 0)):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = xyz(position)
    return obj


def mesh(name, vertices, faces, mat, smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata([xyz(vertex) for vertex in vertices], [], faces)
    data.update()
    data.materials.append(mat)
    if smooth:
        for face in data.polygons:
            face.use_smooth = True
        data.set_sharp_from_angle(angle=pi / 3)
    return data


def rounded(width, depth, radius=0, x=0, z=0, segments=6):
    a, b = width / 2 - radius, depth / 2 - radius
    return [(x + cx + radius * cos((corner + i / segments) * pi / 2),
             z + cz + radius * sin((corner + i / segments) * pi / 2))
            for corner, (cx, cz) in enumerate(((a, b), (-a, b), (-a, -b), (a, -b)))
            for i in range(segments + 1 if radius else 1)]


def circle(radius, x=0, z=0, segments=24):
    return [(x + radius * cos(i * 2 * pi / segments), z + radius * sin(i * 2 * pi / segments))
            for i in range(segments)]


def loft(name, loops, mat, close=False, top=None, bottom=None):
    count = len(loops[0])
    vertices = [vertex for row in loops for vertex in row]
    faces = []
    for row in range(len(loops) - (0 if close else 1)):
        below = row * count
        above = ((row + 1) % len(loops)) * count
        for i in range(count):
            j = (i + 1) % count
            faces.append((below + i, above + i, above + j, below + j))
    if top is not None:
        last = (len(loops) - 1) * count
        faces.extend((last + i, len(vertices), last + (i + 1) % count) for i in range(count))
        vertices.append(top)
    if bottom is not None:
        faces.extend((i, (i + 1) % count, len(vertices)) for i in range(count))
        vertices.append(bottom)
    return mesh(name, vertices, faces, mat, smooth=True)


def at_y(loop, y):
    return [(x, y, z) for x, z in loop]


def solid(name, width, height, depth, radius, bevel, mat):
    if not bevel:
        return panel(name, rounded(width, depth, radius), [], height, mat)
    inner = rounded(width - 2 * bevel, depth - 2 * bevel, max(0.001, radius - bevel))
    outer = rounded(width, depth, radius)
    return loft(name, [at_y(inner, 0), at_y(outer, bevel), at_y(outer, height - bevel), at_y(inner, height)],
                mat, top=(0, height, 0), bottom=(0, 0, 0))


def frame(name, width, height, depth, wall, radius, bevel, mat):
    return loft(name, [at_y(rounded(w, d, r), y) for w, d, r, y in (
        (width - 2 * bevel, depth - 2 * bevel, radius - bevel, 0),
        (width, depth, radius, bevel), (width, depth, radius, height - bevel),
        (width - 2 * bevel, depth - 2 * bevel, radius - bevel, height),
        (width - 2 * wall + 2 * bevel, depth - 2 * wall + 2 * bevel, max(0.12, radius - wall + bevel), height),
        (width - 2 * wall, depth - 2 * wall, max(0.12, radius - wall), height - bevel),
        (width - 2 * wall, depth - 2 * wall, max(0.12, radius - wall), bevel),
        (width - 2 * wall + 2 * bevel, depth - 2 * wall + 2 * bevel, max(0.12, radius - wall + bevel), 0),
    )], mat, close=True)


def contains(loop, x, z):
    inside = False
    for (ax, az), (bx, bz) in zip(loop, loop[1:] + loop[:1]):
        if (az > z) != (bz > z) and x < (bx - ax) * (z - az) / (bz - az) + ax:
            inside = not inside
    return inside


def panel(name, outer, holes, height, mat):
    """Constrain the triangulation to all edges and bridge each boundary with wall faces."""
    points, edges = [], []
    for loop in [outer, *holes]:
        offset = len(points)
        points.extend(loop)
        edges.extend((offset + i, offset + (i + 1) % len(loop)) for i in range(len(loop)))
    points_out, _, triangles, originals, _, _ = delaunay_2d_cdt([Vector(p) for p in points], edges, [], 0, 0.00001)
    remap = {origin: i for i, sources in enumerate(originals) for origin in sources}
    holes_with_bounds = [(min(x for x, _ in loop), min(z for _, z in loop),
                         max(x for x, _ in loop), max(z for _, z in loop), loop) for loop in holes]
    n = len(points_out)
    faces = []
    for face in triangles:
        x = sum(points_out[i].x for i in face) / 3
        z = sum(points_out[i].y for i in face) / 3
        if contains(outer, x, z) and not any(ax < x < bx and az < z < bz and contains(loop, x, z)
                                            for ax, az, bx, bz, loop in holes_with_bounds):
            faces.extend((tuple(face), tuple(i + n for i in reversed(face))))
    for index, (source_a, source_b) in enumerate(edges):
        a, b = remap[source_a], remap[source_b]
        faces.append((a, n + a, n + b, b) if index < len(outer) else (b, n + b, n + a, a))
    return mesh(name, [(x, y, z) for y in (0, height) for x, z in points_out], faces, mat)


def tube(name, points, radius, mat, sides=8):
    """Sweep circular wire around the sampled centreline."""
    positions = [Vector(p) for p in points]
    loops = []
    for i, point in enumerate(positions):
        tangent = (positions[min(i + 1, len(positions) - 1)] - positions[max(0, i - 1)]).normalized()
        axis = Vector((0, 1, 0)) if abs(tangent.y) < 0.94 else Vector((1, 0, 0))
        radial = tangent.cross(axis).normalized()
        bitangent = radial.cross(tangent).normalized()
        loops.append([tuple(point + radius * (radial * cos(j * 2 * pi / sides) + bitangent * sin(j * 2 * pi / sides)))
                      for j in range(sides)])
    return loft(name, loops, mat, top=points[-1], bottom=points[0])


def spring(name, mat, detail):
    turns = 7.5
    count = int(turns * (22 if detail else 5))
    return tube(name, [(2.16 * cos(i * turns * 2 * pi / count), 6.05 * i / count,
                        2.16 * sin(i * turns * 2 * pi / count)) for i in range(count + 1)],
                0.125, mat, 8 if detail else 4)
