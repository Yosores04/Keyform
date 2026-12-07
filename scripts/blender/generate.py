"""Generate the KEYFORM 75 and a high-detail linear switch with Blender 4.5+."""

import argparse
import json
from math import cos, pi, sin
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from geometry import (UNIT, at_y, circle, empty, frame, loft, material, mesh,
                      object_from_mesh, panel, rounded, solid, spring, tube)

ROOT = Path(__file__).resolve().parents[2]
SPEC = json.loads((ROOT / 'src/model/spec.json').read_text(encoding='utf-8'))
COLORS = SPEC['colors']


def layout():
    for row, entries in enumerate(SPEC['rows']):
        cursor, previous = 0, 'alpha'
        for column, entry in enumerate(entries):
            label, u, color, secondary, start = (entry + [None] * 5)[:5]
            u = u or 1
            cursor = start if start is not None else cursor
            x = (cursor + u / 2 - SPEC['deckUnits'] / 2) * SPEC['pitch']
            previous = color or (previous if row == 0 else 'alpha')
            yield (f'r{row + 1}-{column + 1:02d}', row, x, SPEC['rowCenters'][row], u, previous, label, secondary)
            cursor += u


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'
    specs = {
        'alpha': (0.53, 0), 'modifier': (0.53, 0), 'arrow': (0.53, 0), 'accent': (0.53, 0),
        'caseTop': (0.39, 0.56), 'caseBottom': (0.46, 0.56), 'plate': (0.37, 0.72),
        'pcb': (0.46, 0), 'foam': (0.97, 0), 'gasket': (0.94, 0), 'housingTop': (0.33, 0),
        'housingBase': (0.53, 0), 'stem': (0.38, 0), 'steel': (0.25, 0.87),
        'copper': (0.34, 0.79), 'knob': (0.36, 0.79),
    }
    mats = {key: material(key, COLORS[key], *surface) for key, surface in specs.items()}
    mats['dark-ink'] = material('dark-ink', COLORS['darkLegend'], 0.64)
    mats['light-ink'] = material('light-ink', COLORS['lightLegend'], 0.64)
    return mats


def cap_height(row, z, space):
    profile = SPEC['profiles'][row]
    half = SPEC['cap']['depth'] / 2 - profile['inset']
    curve = (z / half) ** 2
    return profile['height'] + z * profile['slope'] + (0.34 * (1 - curve) if space else SPEC['cap']['dish'] * (curve - 1))


def cap_mesh(u, row, mat):
    w = u * SPEC['pitch'] - SPEC['cap']['gap']
    d = SPEC['cap']['depth']
    inset = SPEC['profiles'][row]['inset']
    wall = SPEC['cap']['wall']

    def surface(z):
        return cap_height(row, z, u >= 6)

    def loop(width, depth, radius, height):
        return [(x, height(z), z) for x, z in rounded(width, depth, radius)]

    loops = [loop(w - 2 * inset - 2 * wall, d - 2 * inset - 2 * wall, 1.1, lambda z: surface(z) - 1.7),
             at_y(rounded(w - wall * 2, d - wall * 2, 0.9), 0.16),
             at_y(rounded(w - 0.76, d - 0.76, 1.15), 0), at_y(rounded(w, d, 1.35), 0.48),
             loop(w - 2 * inset + 1.05, d - 2 * inset + 1.05, 2.02, lambda z: surface(z) - 0.72)]
    loops.extend(loop((w - 2 * inset) * s, (d - 2 * inset) * s, 1.7 * s, surface)
                 for s in (1, 0.91, 0.73, 0.52, 0.28, 0.13))
    return loft(f'cap-row-{row + 1}-{u:g}u', loops, mat, top=(0, surface(0), 0), bottom=(0, surface(0) - 1.7, 0))


def legends(keys, parent, mats, font):
    """Tessellate the font and conform the ink to each cap's dish."""
    vertices = {'light-ink': [], 'dark-ink': []}
    faces = {'light-ink': [], 'dark-ink': []}
    for _, row, x, z, u, tint, label, secondary in keys:
        if not label:
            continue
        ink = 'light-ink' if tint in ('modifier', 'arrow') else 'dark-ink'
        arrow = label in ('↑', '←', '↓', '→')
        if arrow:
            angle = {'→': 0, '↑': -pi / 2, '←': pi, '↓': pi / 2}[label]
            outline = [(-1.8, -0.26), (0.82, -0.26), (0.19, -0.95), (0.55, -1.23),
                       (1.78, 0), (0.55, 1.23), (0.19, 0.95), (0.82, 0.26), (-1.8, 0.26)]
            base = len(vertices[ink])
            for tx, tz in outline:
                dx, dz = tx * cos(angle) - tz * sin(angle), tx * sin(angle) + tz * cos(angle)
                vertices[ink].append((x + dx, cap_height(row, dz, False) + 0.10, z + dz))
            faces[ink].append(tuple(base + i for i in reversed(range(len(outline)))))
            continue
        glyphs = [(label, 3.7 if len(label) == 1 else (2.55 if len(label) < 6 else 2.3), 0.35 if not secondary else 2.9)]
        if secondary:
            glyphs.append((secondary, 2.55, -1.5))
        for text, size, baseline in glyphs:
            curve = bpy.data.curves.new('legend-source', 'FONT')
            curve.body, curve.size, curve.align_x, curve.resolution_u = text, size * UNIT, 'CENTER', 5
            if font:
                curve.font = font
            obj = bpy.data.objects.new('legend-source', curve)
            bpy.context.collection.objects.link(obj)
            data = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            base = len(vertices[ink])
            anchor = -0.1 if u < 1.5 else -(u * SPEC['pitch'] - 19.05) * 0.24
            for vertex in data.vertices:
                vx, vy, _ = vertex.co
                zz = baseline - vy / UNIT
                vertices[ink].append((x + anchor + vx / UNIT, cap_height(row, zz, False) + 0.10, z + zz))
            faces[ink].extend(tuple(base + index for index in poly.vertices) for poly in data.polygons)
            bpy.data.meshes.remove(data)
            bpy.data.objects.remove(obj, do_unlink=True)
            bpy.data.curves.remove(curve)
    for ink, points in vertices.items():
        if points:
            object_from_mesh(f'legends-{ink}', mesh(ink, points, faces[ink], mats[ink]), parent)


def switch_parts(mats, detail=False):
    base, top, slider = (mats[k] for k in ('housingBase', 'housingTop', 'stem'))
    count = 36 if detail else 12
    parts = {
        'lower-housing': [
            ('floor', solid('switch-floor', 13.65, 1.45, 13.65, 0.85, 0.2, base), (0, 0, 0)),
            ('guide-walls', frame('switch-walls', 13.65, 3.45, 13.65, 1, 0.85, 0.14, base), (0, 1.25, 0)),
            ('pcb-post', panel('pcb-post', circle(1.48, segments=count), [], 2.65, base), (0, -1.97, 0)),
            ('spring-guide', panel('spring-guide', circle(1.9, segments=count), [circle(1.5, segments=count)], 1.55, base), (0, 1.27, 0)),
        ],
        'upper-housing': [],
        'stem': [],
        'spring': [('coil', spring('coil', mats['steel'], detail), (0, 1.26, 0))],
        'contacts': [
            ('fixed-leaf', tube('fixed-leaf', [(-3.81, -2.35, -2.1), (-3.81, 4.65, -2.1), (-3.81, 5.4, -1.15)], 0.35, mats['copper']), (0, 0, 0)),
            ('moving-leaf', tube('moving-leaf', [(2.54, -2.35, -5.08), (2.54, 2.2, -5.08), (1.1, 5.4, -5.08), (-3.45, 5.35, -1.15)], 0.32, mats['copper']), (0, 0, 0)),
        ],
    }
    shell = loft('upper-shell', [at_y(rounded(w, d, r), y) for w, d, r, y in (
        (15.45, 15.45, 1.05, 0), (15.45, 15.45, 1.05, 0.6), (10.85, 10.85, 0.7, 4.73),
        (10.5, 10.5, 0.58, 5.05), (6.6, 6.6, 0.42, 5.05), (6.6, 6.6, 0.42, 4.4), (13.85, 13.85, 0.65, 0),
    )], top, close=True)
    parts['upper-housing'].append(('upper-shell', shell, (0, 4.55, 0)))
    for side in (-1, 1):
        parts['lower-housing'].append((f'latch-{side}', solid('latch', 1.2, 2.2, 3.7, 0.23, 0.12, base), (side * 7, 2.2, 0)))
        parts['upper-housing'].append((f'clip-{side}', solid('clip', 0.9, 2.45, 3.3, 0.2, 0.1, top), (side * 7.1, 3.9, 0)))
        if detail:
            parts['lower-housing'].append((f'guide-rail-{side}', solid('guide-rail', 1.05, 2.95, 3.3, 0.25, 0.1, base), (side * 5.35, 1.4, 0)))
            parts['stem'].append((f'sliding-rail-{side}', solid('sliding-rail', 1.7, 3.9, 2.4, 0.27, 0.12, slider), (side * 3.1, 4.4, 0)))
    cross = [(0.6, -2.025), (0.6, -0.6), (2.025, -0.6), (2.025, 0.6), (0.6, 0.6), (0.6, 2.025),
             (-0.6, 2.025), (-0.6, 0.6), (-2.025, 0.6), (-2.025, -0.6), (-0.6, -0.6), (-0.6, -2.025)]
    parts['stem'].extend([
        ('carriage', solid('carriage', 7, 1.25, 6, 0.48, 0.12, slider), (0, 7.45, 0)),
        ('collar', solid('collar', 5.95, 2, 5.95, 0.6, 0.17, slider), (0, 8.55, 0)),
        ('cross-mount', panel('cross-mount', cross, [], 3.35, slider), (0, 10.55, 0)),
    ])
    if detail:
        parts['stem'].append(('spring-post', panel('spring-post', circle(1.45, segments=count), [], 3.5, slider), (0, 4.65, 0)))
    return parts


def build_keyboard(mats, font_path):
    root = empty('keyform-75')
    layers = {name: empty(name, root, (0, height, 0)) for name, height in SPEC['assembly'].items()}
    for name, layer in layers.items():
        layer['explode_mm'] = SPEC['explode'][name]
    keys = list(layout())
    stabs = [(name, x, z, 50 if u == 6.25 else 11.94) for name, _, x, z, u, *_ in keys if u >= 2]
    pitch = SPEC['pitch']
    rx, rz = (15.75 - SPEC['deckUnits'] / 2) * pitch, SPEC['encoder']['z']
    case = SPEC['case']
    width, depth, radius, rim = (case[k] for k in ('width', 'depth', 'radius', 'rimHeight'))

    def add(layer, name, data, position=(0, 0, 0)):
        return object_from_mesh(name, data, layers[layer], position)

    add('bottom-case', 'case-floor', solid('case-floor', width - 0.9, 3.25, depth - 0.9, radius, 0.85, mats['caseBottom']))
    add('bottom-case', 'case-walls', frame('case-walls', width - 0.65, 5.84, depth - 0.65, 4.2, radius, 0.55, mats['caseBottom']), (0, 3.16, 0))
    h = rim - SPEC['assembly']['top-case']
    p, pw, pd = (case[k] for k in ('pocketHeight', 'pocketWidth', 'pocketDepth'))
    wi, di = width - 16.1, depth - 16.1
    bezel = loft('machined-bezel', [at_y(rounded(w, d, r), y) for w, d, r, y in (
        (width - 1.1, depth - 1.1, radius - 0.55, 0), (width, depth, radius, 0.55),
        (width, depth, radius, h - 0.85), (width - 1.7, depth - 1.7, radius - 0.85, h),
        (wi + 1.7, di + 1.7, 1.1, h), (wi, di, 0.4, h - 0.85), (wi, di, 0.4, p + 0.23),
        (wi + 0.46, di + 0.46, 0.63, p), (pw - 0.46, pd - 0.46, 2.03, p),
        (pw, pd, 2.26, p - 0.23), (pw, pd, 2.26, 0.32), (pw + 0.64, pd + 0.64, 2.58, 0),
    )], mats['caseTop'], close=True)
    add('top-case', 'machined-bezel', bezel)
    screws = [(x, z) for x in (-145, 0, 145) for z in (-61, 61)]
    fastener = panel('case-screw', circle(1.7), [circle(0.62, segments=6)], 0.65, mats['steel'])
    for i, (x, z) in enumerate(screws):
        add('bottom-case', f'case-fastener-{i:02d}', fastener, (x, 3.2, z))
    foot = solid('silicone-foot', 33, 0.95, 6.3, 2.7, 0.27, mats['gasket'])
    for x in (-113, 113):
        for z in (-55, 55):
            add('bottom-case', f'isolation-foot-{x}-{z}', foot, (x, -0.85, z))
    add('acoustic-foam', 'die-cut-case-liner', panel('case-liner', rounded(314, 121, 4.2),
        [rounded(4, 4, 1, x, z / 1.11) for x, z in screws if x], 2.7, mats['foam']))

    cutouts = [rounded(SPEC['plate']['cutout'], SPEC['plate']['cutout'], 0, x, z) for _, _, x, z, *_ in keys]
    cutouts.extend(rounded(6.65, 13.25, 0.35, x + side * span, z + 0.5) for _, x, z, span in stabs for side in (-1, 1))
    opening_size = SPEC['encoder']['cutout']
    cutouts.append(rounded(opening_size, opening_size, 0.4, rx, rz))
    plate = SPEC['plate']
    add('mounting-plate', 'switch-plate-cutouts', panel('switch-plate', rounded(plate['width'], plate['depth'], 3),
        cutouts, plate['thickness'], mats['plate']))
    gasket = solid('perimeter-gasket', 21, 1.55, 4.7, 0.9, 0.21, mats['gasket'])
    tab = solid('gasket-support-tab', 22, plate['thickness'], 4.5, 0.7, 0.09, mats['plate'])
    seat = solid('gasket-seat', 22, 1.55, 5.1, 0.72, 0.12, mats['caseBottom'])
    for x in (-107, -36, 36, 107):
        for z in (-63.6, 63.6):
            add('gaskets', f'gasket-lower-{x}-{z}', gasket, (x, 0, z))
            add('gaskets', f'gasket-upper-{x}-{z}', gasket, (x, 3.05, z))
            add('bottom-case', f'gasket-seat-{x}-{z}', seat, (x, 9, z))
            add('mounting-plate', f'tab-{x}-{z}', tab, (x, 0, z))

    pcb = SPEC['pcb']
    pads = [(x + dx, z + dz) for _, _, x, z, *_ in keys for dx, dz in ((-3.81, -2.1), (2.54, -5.08))]
    holes = [circle(2.01, x, z, 12) for _, _, x, z, *_ in keys]
    holes.extend(circle(0.67, x, z, 12) for x, z in pads)
    add('pcb', 'solder-masked-fr4', panel('solder-masked-fr4', rounded(pcb['width'], pcb['depth'], 3), holes, pcb['thickness'], mats['pcb']))
    annulus = panel('contact-annulus', circle(1.25, segments=16), [circle(0.67, segments=12)], 0.045, mats['copper'])
    trace = solid('matrix-branch', 0.21, 0.035, 7.4, 0, 0, mats['copper'])
    for i, (x, z) in enumerate(pads):
        add('pcb', f'contact-annulus-{i:03d}', annulus, (x, pcb['thickness'], z))
        if i % 2 == 0:
            add('pcb', f'matrix-branch-{i:03d}', trace, (x, pcb['thickness'], z + 3.1))
    for i, z in enumerate(SPEC['rowCenters']):
        add('pcb', f'matrix-row-{i + 1}', solid('matrix-row', 285 if i == 5 else 303, 0.035, 0.24, 0, 0, mats['copper']),
            (-1.5, pcb['thickness'], z + 5.3))
    add('pcb', 'controller', solid('controller', 7, 0.85, 7, 0.35, 0.1, mats['housingBase']), (124, pcb['thickness'], 47))

    switches = switch_parts(mats)
    mapping = {'lower-housing': 'switch-housings', 'upper-housing': 'switch-housings', 'contacts': 'switch-housings',
               'stem': 'switch-stems', 'spring': 'switch-springs'}
    caps, sockets = {}, {}
    for name, row, x, z, u, tint, *_ in keys:
        cap_id = (row, u, tint)
        if cap_id not in caps:
            caps[cap_id] = cap_mesh(u, row, mats[tint])
        if tint not in sockets:
            sockets[tint] = frame('cap-socket', 6.3, 6.3, 6.3, 0.99, 1.1, 0.16, mats[tint])
        add('keycaps', f'{name}-cap', caps[cap_id], (x, 0, z))
        add('keycaps', f'{name}-socket', sockets[tint], (x, 1.5, z))
        if u >= 2:
            span = 50 if u == 6.25 else 11.94
            for side in (-1, 1):
                add('keycaps', f'{name}-stabilizer-socket-{side}', sockets[tint], (x + side * span, 1.5, z))
        for group, parts in switches.items():
            for part, data, (px, py, pz) in parts:
                add(mapping[group], f'{name}-{part}', data, (x + px, py, z + pz))
    legends(keys, layers['keycaps'], mats, bpy.data.fonts.load(str(font_path)) if font_path else None)

    guide = frame('stabilizer-guide', 6.3, 4.55, 11.1, 0.85, 1.15, 0.16, mats['housingBase'])
    plunger = solid('stabilizer-plunger', 4.25, 5, 4.95, 0.4, 0.15, mats['housingBase'])
    cross_mount = next(data for name, data, _ in switches['stem'] if name == 'cross-mount').copy()
    cross_mount.materials[0] = mats['housingBase']
    for name, x, z, span in stabs:
        for side in (-1, 1):
            add('stabilizers', f'{name}-guide-{side}', guide, (x + span * side, -0.8, z + 0.5))
            add('stabilizers', f'{name}-plunger-{side}', plunger, (x + span * side, 1.1, z))
            add('stabilizers', f'{name}-cross-mount-{side}', cross_mount, (x + span * side, 6.1, z))
        path = [(-span, 2.2, 0.95), (-span, 0, 3.6), (-span + 0.7, -0.45, 5.6),
                (span - 0.7, -0.45, 5.6), (span, 0, 3.6), (span, 2.2, 0.95)]
        add('stabilizers', f'{name}-formed-wire', tube('formed-wire', path, 0.55, mats['steel']), (x, 0, z))

    add('rotary-encoder', 'encoder-body', solid('encoder-body', 12.5, 5.8, 12.5, 1.05, 0.27, mats['housingBase']), (rx, 0, rz))
    add('rotary-encoder', 'encoder-shaft', panel('encoder-shaft', circle(2.95), [], 7, mats['steel']), (rx, 5.65, rz))
    radius = SPEC['encoder']['knobDiameter'] / 2
    knob = loft('fluted-dial', [[(cos(i * pi / 108) * (r - (0.21 if grooved and not i % 3 else 0)), y,
                                  sin(i * pi / 108) * (r - (0.21 if grooved and not i % 3 else 0))) for i in range(216)]
                                for r, y, grooved in ((radius - 0.4, 0, False), (radius, 0.45, True),
                                (radius, 7.85, True), (radius - 0.52, 8.4, False), (radius - 1.05, 8.45, False))],
                mats['knob'], top=(0, 8.45, 0), bottom=(0, 0, 0))
    add('rotary-knob', 'fluted-aluminium-dial', knob, (rx, 0, rz))
    add('rotary-knob', 'position-index', solid('position-index', 0.75, 0.07, 3, 0.22, 0.025, mats['dark-ink']), (rx, 8.45, rz - 4.4))


def build_switch(mats):
    root = empty('keyform-linear-switch')
    root['travel_mm'] = SPEC['switch']['travel']
    root['actuation_mm'] = SPEC['switch']['actuation']
    for group, parts in switch_parts(mats, detail=True).items():
        parent = empty(group, root)
        for name, data, position in parts:
            object_from_mesh(name, data, parent, position)


def export(stem, args):
    if args.blend:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.out / f'{stem}.blend'))
    bpy.ops.export_scene.gltf(filepath=str(args.out / f'{stem}.glb'), export_format='GLB',
                             export_extras=True, export_yup=True, export_gpu_instances=True,
                             export_draco_mesh_compression_enable=not args.raw,
                             export_draco_mesh_compression_level=6, export_texcoords=False,
                             export_draco_position_quantization=16)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'assets/models')
    parser.add_argument('--asset', choices=('all', 'keyboard', 'switch'), default='all')
    parser.add_argument('--font', type=Path, help='Optional TTF font for keycap legends')
    parser.add_argument('--blend', action='store_true', help='Also write editable Blender source files')
    parser.add_argument('--raw', action='store_true', help='Disable Draco compression for basic glTF viewers')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    args.out = args.out.resolve()
    args.out.mkdir(parents=True, exist_ok=True)
    if args.asset in ('all', 'keyboard'):
        build_keyboard(setup(), args.font)
        export('keyform-75', args)
    if args.asset in ('all', 'switch'):
        build_switch(setup())
        export('keyform-linear-switch', args)


if __name__ == '__main__':
    main()
