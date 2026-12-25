"""Draws the Claude Code mascot in 3D, in poses, from the pixels of its logo (brands/claude-code.svg: 16 x 10 cells).

    /Applications/Blender.app/Contents/MacOS/Blender -b -P clawd.py -- <out dir> [size] [pose ...]

Writes <out dir>/<pose>.png with a clear background; library/slab/scripts/objects.py gives them the shadow of the style. The
body keeps the shape and colour of the logo. The mascot is Anthropic's: it stands for Claude Code when that is the subject.
"""
import math, os, sys
import bpy, bmesh
from mathutils import Euler, Vector

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT, SIZE, WANT = (ARGS + ['.'])[0], int(ARGS[1]) if len(ARGS) > 1 else 1000, ARGS[2:]
CORAL, INK, WHITE, GREY, GLASS = '#E2704B', '#1C1C1C', '#F4F4F4', '#8C8C8C', '#BFD3DE'      # under this light the front comes out as the logo's #D97757
DEEP = 3.3                                     # how thick the body is, in cells


def colour(code):
    part = [int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in part] + [1]


def paint(code, rough=0.5, shine=0.35, clear=1.0):
    name = f'{code}-{rough}-{clear}'
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = colour(code); b.inputs['Roughness'].default_value = rough
    for key in ('Specular IOR Level', 'Specular'):
        if key in b.inputs:
            b.inputs[key].default_value = shine
    b.inputs['Alpha'].default_value = clear
    return m


def finish(ob, mat, round_=0.16, parent=None):
    ob.data.materials.append(mat)
    if round_:
        mod = ob.modifiers.new('soft', 'BEVEL'); mod.width = round_; mod.segments = 5; mod.limit_method = 'ANGLE'; mod.angle_limit = math.radians(35)
    for p in ob.data.polygons:
        p.use_smooth = True
    flat = ob.modifiers.new('flat', 'WEIGHTED_NORMAL'); flat.keep_sharp = True
    ob.parent = parent
    return ob


def at(x, y):
    """A cell of the logo, x to the right and y down, as a place in the scene."""
    return x - 8, 10 - y


def plate(points, depth, mat, y=0.0, round_=0.16, parent=None):
    """A flat shape, given in cells of the logo, with a thickness. y: how far in front its middle stands."""
    mesh = bpy.data.meshes.new('plate'); bm = bmesh.new()
    front = [bm.verts.new((at(px, py)[0], -y - depth / 2, at(px, py)[1])) for px, py in points]
    face = bm.faces.new(front)
    moved = bmesh.ops.extrude_face_region(bm, geom=[face])['geom']
    bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in moved if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(mesh); bm.free()
    ob = bpy.data.objects.new('plate', mesh); bpy.context.collection.objects.link(ob)
    return finish(ob, mat, round_, parent)


def box(x0, y0, x1, y1, depth, mat, y=0.0, round_=0.12, parent=None):
    return plate([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], depth, mat, y, round_, parent)


def block(place, w, d, h, mat, round_, parent):
    """A box in the scene's own measures: width, depth, height."""
    ob = plate([(8 - w / 2, 10 - h / 2), (8 + w / 2, 10 - h / 2), (8 + w / 2, 10 + h / 2), (8 - w / 2, 10 + h / 2)], d, mat, 0, round_, parent)
    ob.location = place
    return ob


def bar(x, y, long, thick, turn, mat, front, parent, depth=0.34):
    """A stroke of the face: its middle in cells, turned by degrees."""
    ob = box(8 - long / 2, 10 - thick / 2, 8 + long / 2, 10 + thick / 2, depth, mat, 0, 0.04, parent)
    ob.location = (at(x, y)[0], -front, at(x, y)[1]); ob.rotation_euler = (0, math.radians(turn), 0)
    return ob


def tube(kind, place, turn, mat, parent=None, **size):
    getattr(bpy.ops.mesh, f'primitive_{kind}_add')(**size)
    ob = bpy.context.object; ob.location = place; ob.rotation_euler = Euler([math.radians(a) for a in turn])
    return finish(ob, mat, 0.08 if kind == 'cylinder' else 0, parent)


LEGS = [(13, 8), (13, 10), (12, 10), (12, 8), (11, 8), (11, 10), (10, 10), (10, 8), (6, 8), (6, 10), (5, 10), (5, 8), (4, 8), (4, 10), (3, 10), (3, 8)]
RIGHT = {'down': [(14, 4), (16, 4), (16, 6), (14, 6)], 'up': [(14, 3.9), (15.1, 2.9), (15.1, 0.2), (16.9, 0.2), (16.9, 4.2), (15.2, 6), (14, 6)]}


def body(left='down', right='down', root=None):
    """The logo with its arms down or up."""
    mirror = [(16 - x, y) for x, y in reversed(RIGHT[left])]
    return plate([(2, 0), (14, 0), *RIGHT[right], (14, 8), *LEGS, (2, 8), *mirror], DEEP, paint(CORAL, 0.46), 0, 0.2, root)


def eyes(mood, root, dx=0.0, dy=0.0, only=None):
    ink, front = paint('#0B0B0B', 0.35), DEEP / 2 + 0.03
    for side, x in ((-1, 4.5), (1, 11.5)):
        if only not in (None, side):
            continue
        if mood == 'calm':
            bar(x + dx, 3 + dy, 1, 2, 0, ink, front, root)
        elif mood == 'wince':                    # > <
            for up in (-1, 1):
                bar(x, 3 + up * 0.56, 1.95, 0.52, up * side * 33, ink, front, root)
        elif mood == 'happy':                    # ^ ^
            box(x - 0.62, 2.35, x + 0.62, 2.95, 0.34, ink, front, 0.03, root)
            for s in (-1, 1):
                box(x + s * 0.95 - 0.42, 2.85, x + s * 0.95 + 0.42, 3.45, 0.34, ink, front, 0.03, root)
        elif mood == 'angry':
            bar(x, 3.3, 1, 1.7, 0, ink, front, root); bar(x, 2.0, 2.5, 0.56, -side * 22, ink, front + 0.05, root)
        elif mood == 'out':                      # x x
            for s in (-1, 1):
                bar(x, 3, 2.2, 0.52, s * 45, ink, front, root)


def shades(root):
    """The pixel sunglasses."""
    ink, front, c = paint('#0B0B0B', 0.28, 0.6), DEEP / 2 + 0.3, 0.55
    box(1.7, 1.75, 14.3, 1.75 + c, 0.6, ink, front, 0.02, root)
    for x0 in (2.9, 8.7):
        for row, (a, b) in enumerate(((0, 8), (0, 8), (1, 7), (2, 6))):
            box(x0 + a * c, 1.75 + (row + 1) * c - 0.02, x0 + b * c, 1.75 + (row + 2) * c, 0.6, ink, front, 0.02, root)
        for col, row in ((1, 1), (2, 2), (3, 1), (2, 0), (3, 3), (4, 2)):
            box(x0 + col * c, 1.75 + (row + 1) * c, x0 + (col + 1) * c, 1.75 + (row + 2) * c, 0.1, paint(WHITE, 0.4), front + 0.3, 0, root)


def hands(root, places):
    for x, y, front in places:
        box(x - 1, y - 0.8, x + 1, y + 0.8, 2.6, paint(CORAL, 0.46), front, 0.2, root)


def keyboard(root):
    group = bpy.data.objects.new('keyboard', None); bpy.context.collection.objects.link(group); group.parent = root
    block((0, 0, 0), 15.2, 5.8, 0.9, paint(INK, 0.4), 0.24, group)
    for r in range(4):
        x = -7.0
        for w in ([1.2] * 11 if r else [1.6, 1.6, 7.0, 1.6, 1.4]):
            light = (r == 3 and x < -6) or (r == 0 and w > 5) or (r, round(x)) in ((2, 6), (1, -7))
            block((x + w / 2, -1.98 + r * 1.32, 0.72), w - 0.14, 1.16, 0.7, paint(WHITE if light else '#B9B9B9', 0.45), 0.13, group); x += w + 0.06
    group.location = (0, -5.4, 2.2); group.rotation_euler = (math.radians(24), 0, 0)


def camera_prop(root):
    ink, y = paint(INK, 0.42), DEEP / 2 + 1.9
    box(4.8, 5.0, 11.2, 9.0, 2.2, ink, y, 0.22, root); box(6.7, 4.2, 9.3, 5.2, 1.8, ink, y, 0.16, root); box(9.7, 4.45, 10.7, 5.1, 1.2, paint(GREY, 0.35), y, 0.1, root)
    x, z = at(8, 7.05)
    for r, d, front, mat in ((1.62, 1.0, 1.2, paint('#2E2E2E', 0.35)), (1.3, 0.9, 1.75, ink), (0.95, 0.3, 2.2, paint(GLASS, 0.12, 0.9))):
        tube('cylinder', (x, -y - front, z), (90, 0, 0), mat, root, radius=r, depth=d, vertices=64)
    box(5.3, 5.5, 6.3, 6.1, 0.2, paint(WHITE, 0.3), y + 1.15, 0.04, root)
    hands(root, ((4.3, 7.3, y - 0.2), (11.7, 7.3, y - 0.2)))


def magnifier(root):
    x, z = at(12.1, 3.1); y = -DEEP / 2 - 1.7
    tube('torus', (x, y, z), (90, 0, 0), paint(INK, 0.38), root, major_radius=2.25, minor_radius=0.34, major_segments=80, minor_segments=20)
    tube('cylinder', (x, y, z), (90, 0, 0), paint(GLASS, 0.05, 0.9, 0.42), root, radius=2.2, depth=0.12, vertices=80)
    box(11.25, 1.75, 12.75, 4.45, 0.2, paint('#0B0B0B', 0.35), -y + 0.1, 0.05, root)               # the eye behind it, larger
    tube('cylinder', (x + 1.95, y, z - 3.1), (0, -32, 0), paint(WHITE, 0.45), root, radius=0.42, depth=3.0, vertices=40)
    hands(root, ((14.9, 6.9, DEEP / 2 + 1.4),))


def hat(root):
    ink, mid = paint('#3A3A3A', 0.7), paint('#6A6A6A', 0.7)
    box(1.2, -0.35, 14.8, 0.35, DEEP + 2.6, ink, 0.4, 0.2, root); box(3.2, -3.1, 12.8, -0.2, DEEP + 0.5, ink, 0, 0.35, root); box(3.1, -1.25, 12.9, -0.3, DEEP + 0.7, mid, 0, 0.1, root); box(6.4, -3.9, 9.6, -2.9, 1.4, ink, 0, 0.3, root)


def handset(root):
    ink, x, z = paint('#101010', 0.22, 0.7), *at(16.1, 2.6)
    line = bpy.data.curves.new('grip', 'CURVE'); line.dimensions = '3D'; line.bevel_depth = 0.62; line.bevel_resolution = 10; line.use_fill_caps = True
    s = line.splines.new('BEZIER'); s.bezier_points.add(2)
    for p, (px, pz) in zip(s.bezier_points, ((-0.75, 2.9), (0.75, 0), (-0.75, -2.9))):
        p.co = (px, 0, pz); p.handle_left_type = p.handle_right_type = 'AUTO'
    grip = bpy.data.objects.new('grip', line); bpy.context.collection.objects.link(grip); line.materials.append(ink); grip.parent = root; grip.location = (x, -DEEP / 2 - 0.9, z); grip.rotation_euler = (0, math.radians(8), 0)
    for s in (-1, 1):
        ear = tube('cylinder', (x - 1.35 + s * 0.4, -DEEP / 2 - 0.9, z + s * 2.75), (0, 90 + s * 14, 0), ink, root, radius=1.15, depth=1.25, vertices=64); ear.modifiers['soft'].width = 0.3; ear.modifiers['soft'].segments = 6


POSES = {
    'stand': lambda r: (body(root=r), eyes('calm', r)),
    'wince': lambda r: (body(root=r), eyes('wince', r)),
    'happy': lambda r: (body('up', 'up', r), eyes('happy', r)),
    'cool': lambda r: (body(root=r), shades(r)),
    'raise': lambda r: (body('down', 'up', r), eyes('calm', r)),
    'angry': lambda r: (body('down', 'up', r), eyes('angry', r)),
    'think': lambda r: (body(root=r), eyes('calm', r, 0.55, -0.75)),
    'out': lambda r: (body(root=r), eyes('out', r)),
    'detective': lambda r: (body(root=r), eyes('calm', r, only=-1), hat(r), magnifier(r)),
    'typing': lambda r: (body(root=r), eyes('calm', r, 0, 0.35), keyboard(r), hands(r, ((4.4, 6.1, 4.7), (11.6, 6.1, 4.7)))),
    'camera': lambda r: (body(root=r), eyes('calm', r, 0, -0.6), camera_prop(r)),
    'phone': lambda r: (body('down', 'up', r), eyes('calm', r), handset(r)),
}
TURN = {'typing': (0, 0, -9), 'camera': (0, 0, -12), 'out': (0, 180, 14), 'phone': (0, 0, -13)}      # degrees; the others show their right side


def light(kind, place, power, size, aim=(0, 0, 5), tint=(1, 1, 1)):
    data = bpy.data.lights.new(kind, 'AREA'); data.energy = power; data.size = size; data.color = tint
    ob = bpy.data.objects.new(kind, data); bpy.context.collection.objects.link(ob); ob.location = place
    ob.rotation_euler = (Vector(aim) - Vector(place)).to_track_quat('-Z', 'Y').to_euler()


def draw(pose):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 72; sc.cycles.use_denoising = True; sc.render.film_transparent = True
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'METAL'; prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type == 'METAL'
        sc.cycles.device = 'GPU'
    except TypeError:
        pass
    sc.render.resolution_x = sc.render.resolution_y = SIZE; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('room'); sc.world = world; world.use_nodes = True
    world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); world.node_tree.nodes['Background'].inputs[1].default_value = 0.62
    root = bpy.data.objects.new(pose, None); bpy.context.collection.objects.link(root)
    POSES[pose](root)
    x, y, z = TURN.get(pose, (0, 0, -20)); root.rotation_euler = (math.radians(x), math.radians(y), math.radians(z))
    if pose == 'out':
        root.location.z = 10
    light('key', (-17, -24, 27), 7600, 9); light('fill', (20, -26, 6), 1100, 16); light('top', (0, 4, 30), 1700, 12)
    cam = bpy.data.cameras.new('cam'); cam.lens = 95; eye = bpy.data.objects.new('cam', cam); bpy.context.collection.objects.link(eye); sc.camera = eye
    eye.location = (0, -66, 13.5); eye.rotation_euler = (Vector((0.4, 0, 5.2)) - eye.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(OUT, f'{pose}.png')
    bpy.ops.render.render(write_still=True)


for pose in WANT or POSES:
    draw(pose)
    print(f'CLAWD {pose}')
