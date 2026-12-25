"""
Builds one set in Blender, follows its light and writes what the page loads:
  public/sets/<set>.bin            shapes, small whole numbers
  public/sets/<set>.json           what is in it
  public/sets/<set>-<part>-<layer>.webp   light and colour, for the ground and for the things on it
Everything is made here from plain numbers; no models or pictures are loaded.
Run by studio/make.mjs.
"""
import gzip
import json
import math
import os
import subprocess
import sys

import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import letters  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:]
plan = json.load(open(argv[0]))
QUICK = '--quick' in argv
ONLY = '--only-look' in argv
LOOK = ONLY or '--look' in argv
OUT = os.path.join(HERE, '..', 'public', 'sets')
name = plan['id']


def b(p):
    """The page's axes to Blender's."""
    return Vector((p[0], -p[2], p[1]))


def linear(hex_):
    c = [int(hex_[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
for kind in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'NONE'):
    try:
        prefs.compute_device_type = kind
    except TypeError:
        continue
    prefs.get_devices()
    cards = [d for d in prefs.devices if d.type == kind]
    if cards:
        for d in prefs.devices:
            d.use = d.type == kind
        break
scene.cycles.device = 'GPU' if kind != 'NONE' else 'CPU'
scene.cycles.samples = 32 if QUICK else 224
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 6
scene.cycles.sample_clamp_indirect = 6

sizes = plan.get('pixels') or {'ground': 2048, 'things': 2048}
if QUICK:
    sizes = {k: v // 2 for k, v in sizes.items()}


# ---------------------------------------------------------------- shapes

def material(color, image=None):
    m = bpy.data.materials.new('m')
    m.use_nodes = True
    n = m.node_tree.nodes
    n.clear()
    out = n.new('ShaderNodeOutputMaterial')
    d = n.new('ShaderNodeBsdfDiffuse')
    d.inputs['Color'].default_value = (*linear(color), 1)
    m.node_tree.links.new(d.outputs[0], out.inputs[0])
    if image:
        t = n.new('ShaderNodeTexImage')
        t.image = image
        n.active = t
    return m


def linked(o):
    scene.collection.objects.link(o)
    return o


def only(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def apply_all(o):
    only([o])
    bpy.ops.object.convert(target='MESH')
    return bpy.context.view_layer.objects.active


def plate(shapes, deep, bevel, wide):
    """A flat outline made solid, with a rounded edge. Stands on y = 0, its middle at x = 0, z = 0."""
    c = bpy.data.curves.new('plate', 'CURVE')
    c.dimensions = '2D'
    c.fill_mode = 'BOTH'
    c.extrude = deep / 2 - bevel
    c.bevel_depth = bevel
    c.bevel_resolution = 3
    c.offset = -bevel
    for s in shapes:
        line = c.splines.new('POLY')
        line.points.add(len(s) - 1)
        for p, (x, y) in zip(line.points, s):
            p.co = (x - wide / 2, y, 0, 1)
        line.use_cyclic_u = True
    o = apply_all(linked(bpy.data.objects.new('plate', c)))
    # Upright: the outline's y becomes up.
    o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    return o


def bevelled(o, size, steps=4):
    m = o.modifiers.new('b', 'BEVEL')
    m.width = size
    m.segments = steps
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(40)
    return apply_all(o)


def shape(t):
    kind = t['kind']
    if kind == 'letter':
        wide, shapes = letters.outlines(t['char'])
        return plate(shapes, t.get('deep', .42), .014, wide)
    w, h, d = t['size']
    if kind == 'box':
        bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
        o = bpy.context.object
        o.data.transform(Matrix.Diagonal((w, d, h, 1)) @ Matrix.Translation((0, 0, .5)))
        return bevelled(o, min(.014, min(w, h, d) * .2), 3)
    if kind == 'cylinder':
        bpy.ops.mesh.primitive_cylinder_add(vertices=112, radius=.5, depth=1, location=(0, 0, 0))
        o = bpy.context.object
        o.data.transform(Matrix.Diagonal((w, d, h, 1)) @ Matrix.Translation((0, 0, .5)))
        return bevelled(o, min(.014, min(w, h, d) * .2), 3)
    if kind == 'cup':
        # A plain cup with a handle, its wall turned round the upright axis.
        r, thick = w / 2, w * .055
        side = [(0, 0), (r * .62, 0), (r * .78, h * .05), (r * .95, h * .35), (r, h), (r - thick, h), (r * .95 - thick, h * .37), (r * .72, h * .1), (0, h * .08)]
        n = 72
        verts = [(math.cos(2 * math.pi * i / n) * q, math.sin(2 * math.pi * i / n) * q, z) for q, z in side for i in range(n)]
        faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(side) - 1) for i in range(n)]
        me = bpy.data.meshes.new('cup')
        me.from_pydata(verts, [], faces)
        o = linked(bpy.data.objects.new('cup', me))
        bpy.ops.mesh.primitive_torus_add(major_radius=h * .27, minor_radius=w * .045, major_segments=40, minor_segments=14)
        ear = bpy.context.object
        ear.data.transform(Matrix.Translation((r * 1.02, 0, h * .54)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        only([o, ear])
        bpy.ops.object.join()
        return o
    if kind == 'leaves':
        # Twigs that hang into the light from above, flat and upright, their middle at the origin. Only seen as shadow.
        chance = np.random.default_rng(7)
        verts, faces = [], []

        def leaf(x, y, turn, long):
            wide = long * .17
            n = 7
            start = len(verts)
            for i in range(n + 1):
                k = i / n
                out = math.sin(math.pi * k ** .8) * wide
                for s in (-1, 1):
                    u, v = k * long, s * out
                    verts.append((x + u * math.cos(turn) - v * math.sin(turn), 0, y + u * math.sin(turn) + v * math.cos(turn)))
            faces.extend((start + 2 * i, start + 2 * i + 1, start + 2 * i + 3, start + 2 * i + 2) for i in range(n))

        for twig in range(7):
            x, y = w * (twig / 6 - .5) + chance.uniform(-.3, .3), h * chance.uniform(.42, .6)
            turn = math.radians(-78 + chance.uniform(-34, 34))
            for i in range(int(h * chance.uniform(3.6, 5.6))):
                step = .16
                nx, ny = x + math.cos(turn) * step, y + math.sin(turn) * step
                start = len(verts)
                verts.extend([(x - .012, 0, y), (x + .012, 0, y), (nx + .012, 0, ny), (nx - .012, 0, ny)])
                faces.append((start, start + 1, start + 2, start + 3))
                x, y = nx, ny
                turn += chance.uniform(-.13, .13)
                leaf(x, y, turn + (1 if i % 2 else -1) * chance.uniform(.5, 1.05), chance.uniform(.42, .74))
        me = bpy.data.meshes.new('leaves')
        me.from_pydata(verts, [], faces)
        return linked(bpy.data.objects.new('leaves', me))
    if kind == 'window':
        # A wall with panes cut out, to throw their light on the set.
        big = 14
        shapes = [[(-big, -big), (w + big, -big), (w + big, h + big), (-big, h + big)]]
        nx, ny, bar = 3, 4, .07 * w
        pw, ph = (w - bar * (nx - 1)) / nx, (h - bar * (ny - 1)) / ny
        for i in range(nx):
            for j in range(ny):
                x, y = i * (pw + bar), j * (ph + bar)
                shapes.append([(x, y), (x + pw, y), (x + pw, y + ph), (x, y + ph)])
        return plate(shapes, d, .004, w)
    if kind == 'sector':
        # A quarter of a round floor, its middle towards the viewer.
        n = 48
        pts = [(0, 0)] + [(math.cos(math.pi * (.25 + .5 * i / n)) * w, math.sin(math.pi * (.25 + .5 * i / n)) * w) for i in range(n + 1)]
        c = bpy.data.curves.new('sector', 'CURVE')
        c.dimensions = '2D'
        c.fill_mode = 'BOTH'
        c.extrude = h / 2 - .012
        c.bevel_depth = .012
        c.offset = -.012
        line = c.splines.new('POLY')
        line.points.add(len(pts) - 1)
        for p, (x, y) in zip(line.points, pts):
            p.co = (x, -y, 0, 1)
        line.use_cyclic_u = True
        o = apply_all(linked(bpy.data.objects.new('sector', c)))
        o.data.transform(Matrix.Translation((0, 0, h / 2)))
        return o
    if kind == 'curtain':
        n = int(w * 26)
        rows = 10
        me = bpy.data.meshes.new('curtain')
        verts, faces = [], []
        for j in range(rows + 1):
            for i in range(n + 1):
                x = w * (i / n - .5)
                k = j / rows
                fold = math.sin(x * 7.3 + math.sin(x * 1.7) * 1.4) * d * .5 * (1 - .25 * k) + math.sin(x * 17 + 1) * d * .06
                verts.append((x, -fold, h * k))
        for j in range(rows):
            for i in range(n):
                q = j * (n + 1) + i
                faces.append((q, q + 1, q + n + 2, q + n + 1))
        me.from_pydata(verts, [], faces)
        return linked(bpy.data.objects.new('curtain', me))
    raise ValueError(kind)


things = []
unseen = []
for t in plan['things']:
    o = shape(t)
    o.name = t['id']
    at = t.get('at') or [t.get('x', 0), t.get('y', 0), t.get('z', 0)]
    if t['kind'] == 'leaves':
        lamp = next(l for l in plan['lamps'] if l['id'] == t['lamp'])
        t['yaw'] = math.degrees(math.atan2(lamp['at'][0] - lamp['to'][0], lamp['at'][2] - lamp['to'][2]))
        t['pitch'] = -math.degrees(math.atan2(lamp['at'][1] - lamp['to'][1], math.hypot(lamp['at'][0] - lamp['to'][0], lamp['at'][2] - lamp['to'][2])))
    turn = Matrix.Rotation(math.radians(t.get('yaw', 0)), 4, 'Z') @ Matrix.Rotation(math.radians(-t.get('pitch', 0)), 4, 'X') @ Matrix.Rotation(math.radians(-t.get('roll', 0)), 4, 'Y')
    o.data.transform(Matrix.Translation(b(at)) @ turn)
    o['letter'] = t['kind'] == 'letter'
    o['color'] = t['color']
    o['made'] = t.get('made', 'plaster')
    o['at'] = at
    (unseen if t.get('unseen') else things).append(o)

# The ground: floor, bend and wall in one piece. Its picture has most of its points where things stand.
g = plan['ground']
COLS, near = 96, 7.5


def spread(u, wide):
    """-1..1 to a place: even in the middle, then ever wider."""
    k = .72
    a = abs(u)
    x = a / k * near if a < k else near + ((a - k) / (1 - k)) ** 2 * (wide / 2 - near)
    return math.copysign(x, u)


line = []
steps = 60
for i in range(steps + 1):
    k = i / steps
    line.append((0, g['front'] + (4 - g['front']) * (1 - (1 - k) ** 2)))
bend = g['bend']
for i in range(1, 41):
    line.append((0, 4 + (g['back'] + bend - 4) * i / 40))
for i in range(1, 33):
    a = i / 32 * math.pi / 2
    line.append((bend * (1 - math.cos(a)), g['back'] + bend - bend * math.sin(a)))
for i in range(1, 25):
    line.append((bend + (g['high'] - bend) * (i / 24) ** 1.4, g['back']))
verts, faces, uvs = [], [], []
# How much of the picture's height each part gets.
marks = [0, steps, steps + 40, steps + 72, steps + 96]
share = [0, .12, .6, .82, 1]


def v_of(i):
    for (m0, m1), (s0, s1) in zip(zip(marks, marks[1:]), zip(share, share[1:])):
        if i <= m1:
            return s0 + (s1 - s0) * (i - m0) / (m1 - m0)


for i, (y, z) in enumerate(line):
    for c in range(COLS + 1):
        u = c / COLS * 2 - 1
        verts.append(b((spread(u, g['wide']), y, z)))
        uvs.append((c / COLS, v_of(i)))
for i in range(len(line) - 1):
    for c in range(COLS):
        q = i * (COLS + 1) + c
        faces.append((q, q + 1, q + COLS + 2, q + COLS + 1))
me = bpy.data.meshes.new('ground')
me.from_pydata(verts, [], faces)
layer = me.uv_layers.new(name='uv')
for loop in me.loops:
    layer.data[loop.index].uv = uvs[loop.vertex_index]
ground = linked(bpy.data.objects.new('ground', me))
for p in me.polygons:
    p.use_smooth = True
# The wall may have another colour: it runs from one to the other along the bend.
col = me.color_attributes.new('tone', 'FLOAT_COLOR', 'POINT')
lo, hi = np.array(linear(g['floor'])), np.array(linear(g['wall']))
for i in range(len(line)):
    k = min(1, max(0, (i - marks[2]) / (marks[3] - marks[2])))
    for c in range(COLS + 1):
        col.data[i * (COLS + 1) + c].color = (*(lo + (hi - lo) * k), 1)

for o in things:
    only([o])
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))

# Devices, only for the shadows they throw and the light they give back.
devices = []
for d in plan['devices']:
    for part, color in (('body', '#1a1a1c'), ('screen', d['tone'])):
        pts = np.array(d[part], dtype=np.float64).reshape(-1, 3)
        me = bpy.data.meshes.new('device')
        me.from_pydata([b(p) for p in pts], [], [(i, i + 1, i + 2) for i in range(0, len(pts), 3)])
        o = linked(bpy.data.objects.new(f"{d['id']}-{part}", me))
        o.data.materials.append(material(color))
        devices.append(o)

# ---------------------------------------------------------------- where each point is in the picture

if things and not ONLY:
    only(things)
    for o in things:
        while o.data.uv_layers:
            o.data.uv_layers.remove(o.data.uv_layers[0])
        o.data.uv_layers.new(name='uv')
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.0015, area_weight=.3, correct_aspect=True, scale_to_bounds=False)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(rotate=True, margin=.0025)
    bpy.ops.object.mode_set(mode='OBJECT')


def picture(part):
    return bpy.data.images.new(part, sizes[part], sizes[part], alpha=False, float_buffer=True)


images = {'ground': picture('ground')}
gm = material('#ffffff', images['ground'])
tone = gm.node_tree.nodes.new('ShaderNodeVertexColor')
tone.layer_name = 'tone'
gm.node_tree.links.new(tone.outputs[0], next(n for n in gm.node_tree.nodes if n.type == 'BSDF_DIFFUSE').inputs[0])
ground.data.materials.append(gm)
if things:
    images['things'] = picture('things')
for o in things + unseen:
    o.data.materials.clear()
    o.data.materials.append(material(o['color'], images.get('things')))

# ---------------------------------------------------------------- lamps

world = bpy.data.worlds.new('w')
world.use_nodes = True
scene.world = world
air = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
air.inputs[0].default_value = (*linear(plan['sky']['color']), 1)
lamps = {}
for l in plan['lamps']:
    at, to = b(l['at']), b(l['to'])
    far = (to - at).length
    panel = isinstance(l['size'], list)
    if l.get('cone'):
        d = bpy.data.lights.new(l['id'], 'SPOT')
        d.spot_size = math.radians(l['cone'] * 2)
        d.spot_blend = 1
        d.shadow_soft_size = l['size'] / 2
        # Light on paper facing it = power / (4 pi^2 far^2) for a point lamp.
        d.energy = l['power'] * 4 * math.pi ** 2 * far ** 2
    elif l.get('sun'):
        d = bpy.data.lights.new(l['id'], 'SUN')
        d.angle = l['size']
        d.energy = l['power'] * math.pi
    else:
        d = bpy.data.lights.new(l['id'], 'AREA')
        d.shape = 'RECTANGLE'
        d.size, d.size_y = l['size']
        # A panel's light on paper facing it = watts / (pi^2 far^2) from far enough.
        d.energy = l['power'] * math.pi ** 2 * far ** 2
    d.color = linear(l.get('color', '#ffffff'))
    o = linked(bpy.data.objects.new(l['id'], d))
    o.location = at
    o.rotation_euler = (to - at).to_track_quat('-Z', 'Y').to_euler()
    lamps[l['id']] = o

# Panes stand in front of one lamp only. Nothing else sees them, or they would shade the whole set.
for t, o in zip([t for t in plan['things'] if t.get('unseen')], unseen):
    o.visible_camera = o.visible_diffuse = o.visible_glossy = False
    group = bpy.data.collections.new(o.name + '-out')
    group.objects.link(o)
    group.collection_objects[0].light_linking.link_state = 'EXCLUDE'
    for k, l in lamps.items():
        if k != t['lamp']:
            l.light_linking.blocker_collection = group

# ---------------------------------------------------------------- baking


def denoise(a):
    """Cleans a baked picture with the denoiser that comes with Blender."""
    size = a.shape[0]
    src = bpy.data.images.new('noisy', size, size, alpha=False, float_buffer=True)
    src.pixels.foreach_set(a.astype(np.float32).ravel())
    tree = bpy.data.node_groups.new('clean', 'CompositorNodeTree')
    tree.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    i = tree.nodes.new('CompositorNodeImage')
    i.image = src
    d = tree.nodes.new('CompositorNodeDenoise')
    out = tree.nodes.new('NodeGroupOutput')
    tree.links.new(i.outputs[0], d.inputs[0])
    tree.links.new(d.outputs[0], out.inputs[0])
    s2 = bpy.data.scenes.new('clean')
    s2.compositing_node_group = tree
    s2.render.resolution_x = s2.render.resolution_y = size
    s2.render.resolution_percentage = 100
    s2.render.image_settings.file_format = 'OPEN_EXR'
    s2.render.image_settings.color_depth = '32'
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c'))
    s2.collection.objects.link(cam)
    s2.camera = cam
    s2.view_settings.view_transform = 'Raw'
    path = os.path.join(HERE, 'out', f'{name}-clean.exr')
    s2.render.filepath = path
    bpy.ops.render.render(scene=s2.name, write_still=True)
    done = bpy.data.images.load(path, check_existing=False)
    got = np.empty(size * size * done.channels, dtype=np.float32)
    done.pixels.foreach_get(got)
    got = got.reshape(size, size, done.channels)[..., :3]
    bpy.data.images.remove(done)
    bpy.data.images.remove(src)
    bpy.data.scenes.remove(s2)
    os.remove(path)
    return np.concatenate([got, np.ones((size, size, 1), np.float32)], 2)


baked = {}
for lay in [] if ONLY else plan['layers']:
    gone = set(lay.get('without', []))
    for o in things:
        o.hide_render = o.name in gone or (o['letter'] and 'letters' in gone)
    for o in devices:
        o.hide_render = 'devices' in gone or o.name.rsplit('-', 1)[0] in gone
    on = lay.get('lamps')
    for k, o in lamps.items():
        o.hide_render = on is not None and k not in on
    air.inputs[1].default_value = lay.get('sky', plan['sky']['power'])
    # The ground first: the pieces are hidden while their copy is baked.
    for part, objects in (('ground', [ground]), ('things', [o for o in things if not o.hide_render])):
        if not objects:
            continue
        whole_ = None
        if len(objects) > 1:
            # In one piece: Blender goes over the whole picture once for every object.
            copies = []
            for o in objects:
                c = linked(o.copy())
                c.data = o.data.copy()
                o.hide_render = True
                copies.append(c)
            only(copies)
            bpy.ops.object.join()
            whole_ = bpy.context.view_layer.objects.active
            objects = [whole_]
        only(objects)
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT', 'COLOR'}, margin=12, margin_type='EXTEND', use_clear=True)
        im = images[part]
        a = np.empty(im.size[0] * im.size[1] * 4, dtype=np.float32)
        im.pixels.foreach_get(a)
        a = a.reshape(im.size[1], im.size[0], 4)
        baked[part, lay['id']] = denoise(a)[..., :3]
        if whole_:
            bpy.data.objects.remove(whole_)

# One exposure for the whole set, so that its layers can be mixed.
first = plan['layers'][0]['id']
if ONLY:
    whole = None
elif any(l.get('lamps') for l in plan['layers']):
    whole = sum(a for (p, l), a in baked.items() if p == 'things')
else:
    whole = baked.get(('things', first), baked['ground', first])
gain = plan.get('expose', 1)
if not ONLY:
    print(f">> {name}: brightest {np.percentile(whole.max(2), 99.5):.2f}, middle {np.median(baked['ground', first].max(2)):.2f}, gain {gain}")


def shoulder(x):
    """Leaves light as it is up to .8 and rolls it off above, so that nothing burns out."""
    k = .8
    return np.where(x < k, x, 1 - (1 - k) * np.exp(-(x - k) / (1 - k)))


files = []
for (part, lay), a in baked.items():
    x = shoulder(np.clip(a * gain, 0, None))
    s = np.where(x <= .0031308, x * 12.92, 1.055 * np.power(np.clip(x, 1e-9, None), 1 / 2.4) - .055)
    # A little noise hides the steps between shades.
    s = np.clip(s + (np.random.default_rng(1).random(s.shape[:2] + (1,)) - .5) / 255, 0, 1)
    size = a.shape[0]
    im = bpy.data.images.new('save', size, size, alpha=False)
    im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(np.concatenate([s, np.ones((size, size, 1))], 2).astype(np.float32).ravel())
    png = os.path.join(HERE, 'out', f'{name}-{part}-{lay}.png')
    im.filepath_raw = png
    im.file_format = 'PNG'
    im.save()
    webp = os.path.join(OUT, f'{name}-{part}-{lay}.webp')
    subprocess.run(['magick', png, '-quality', '90', '-define', 'webp:method=6', webp], check=True)
    files.append(os.path.getsize(webp))

# ---------------------------------------------------------------- shapes for the page

chunks, entries, offset = [], [], 0


def push(a):
    global offset
    data = a.tobytes()
    data += b'\0' * (-len(data) % 4)
    at = offset
    chunks.append(data)
    offset += len(data)
    return at


for o in [] if ONLY else [ground, *things]:
    me = o.data
    me.calc_loop_triangles()
    n = len(me.loops)
    co = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', co)
    vi = np.empty(n, np.int32)
    me.loops.foreach_get('vertex_index', vi)
    pos = co.reshape(-1, 3)[vi]
    pos = np.stack([pos[:, 0], pos[:, 2], -pos[:, 1]], 1)
    no = np.empty(n * 3, np.float32)
    me.corner_normals.foreach_get('vector', no)
    no = no.reshape(-1, 3)
    no = np.stack([no[:, 0], no[:, 2], -no[:, 1]], 1)
    uv = np.empty(n * 2, np.float32)
    me.uv_layers[0].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2)
    # The page reads pictures from their top.
    uv[:, 1] = 1 - uv[:, 1]
    tri = np.empty(len(me.loop_triangles) * 3, np.int32)
    me.loop_triangles.foreach_get('loops', tri)
    low, high = pos.min(0), pos.max(0)
    span = np.maximum(high - low, 1e-6)
    q = np.concatenate([np.round((pos - low) / span * 65535), np.round(uv * 65535), np.round(no * 127) + 128], 1).astype(np.int64)
    q[:, :5] = np.clip(q[:, :5], 0, 65535)
    seen, first_at, back = np.unique(q, axis=0, return_index=True, return_inverse=True)
    index = back.reshape(-1)[tri]
    wide = len(seen) > 65535
    entries.append({
        'id': o.name, 'letter': bool(o.get('letter', False)), 'made': o['made'] if 'made' in o else plan['ground']['made'], 'at': list(o['at']) if 'at' in o else [0, 0, 0],
        'low': [round(float(x), 5) for x in low], 'span': [round(float(x), 5) for x in span],
        'count': len(seen), 'index': len(index), 'wide': wide,
        'position': push(np.concatenate([seen[:, :3], np.zeros((len(seen), 1), np.int64)], 1).astype(np.uint16)),
        'uv': push(seen[:, 3:5].astype(np.uint16)),
        'normal': push(np.concatenate([seen[:, 5:8] - 128, np.zeros((len(seen), 1), np.int64)], 1).astype(np.int8)),
        'indices': push(index.astype(np.uint32 if wide else np.uint16)),
    })
if not ONLY:
    open(os.path.join(OUT, f'{name}.pack'), 'wb').write(gzip.compress(b''.join(chunks), 9, mtime=0))
    json.dump({'layers': [l['id'] for l in plan['layers']], 'parts': entries}, open(os.path.join(OUT, f'{name}.json'), 'w'), separators=(',', ':'))
    print(f">> {name}: {offset / 1024:.0f} KB of shapes, {sum(files) / 1024:.0f} KB of light")

if LOOK:
    for o in things + devices:
        o.hide_render = False
    for o in lamps.values():
        o.hide_render = False
    cam = linked(bpy.data.objects.new('cam', bpy.data.cameras.new('cam')))
    cam.data.sensor_fit = 'AUTO'
    cam.data.angle = math.radians(38)
    tall = name.endswith('tall')
    v = plan.get('view') or {'from': [1.6, 2.6, 21 if tall else 13], 'to': [0, 2.4 if tall else 1.5, 0]}
    eye, to = b(v['from']), b(v['to'])
    cam.location = eye
    cam.rotation_euler = (to - eye).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = (720, 1280) if tall else (1440, 810)
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.exposure = math.log2(gain)
    scene.render.filepath = os.path.join(HERE, 'out', f'{name}-look.png')
    air.inputs[1].default_value = plan['sky']['power']
    bpy.ops.render.render(write_still=True)
