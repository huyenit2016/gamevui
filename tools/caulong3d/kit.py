# Đồ nghề Blender (bpy) cho Cầu Lông 3D: ống uốn (loft), khối cầu nặn, remesh, vật liệu, gán trọng số xương, nướng AO, xuất GLB.
import bpy, bmesh, math, os, sys
from mathutils import Vector as V, Matrix, Quaternion, noise
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../games/caulong3d/assets'))
TMP = os.environ.get('CL_TMP', '/tmp/caulong3d'); os.makedirs(TMP, exist_ok=True); os.makedirs(OUT, exist_ok=True)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = True; s.view_settings.view_transform = 'AgX'
    if not s.world: s.world = bpy.data.worlds.new('w')
    return s
def srgb(h): h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return tuple((x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4) for x in c) + (1,)
def mat(name, color, rough=.6, metal=0, emit=0, **k):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c = srgb(color) if isinstance(color, str) else color
    b.inputs['Base Color'].default_value = c; b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = c; b.inputs['Emission Strength'].default_value = emit
    for a, v in k.items(): b.inputs[a.replace('_', ' ')].default_value = v
    return m
def obj(name, bm, mats, smooth=True):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for m in (mats if isinstance(mats, (list, tuple)) else [mats]): me.materials.append(m)
    for p in me.polygons: p.use_smooth = smooth
    return o
def loft(path, n=18, cap=True, bm=None, mi=0, close=False):
    """path: [(tâm, rx, ry)] – rx theo trục ngang, ry theo trục trước/sau của ống"""
    bm = bm or bmesh.new(); rings = []; P = [V(p[0]) for p in path]
    for i, (c, rx, ry) in enumerate(path):
        d = ((P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)])).normalized(); up = V((0, -1, 0)) if abs(d.y) < .8 else V((0, 0, 1)); x = d.cross(up).normalized(); y = x.cross(d).normalized()
        rings.append([bm.verts.new(P[i] + x * math.cos(a) * rx + y * math.sin(a) * ry) for a in [2 * math.pi * k / n for k in range(n)]])
    for a, b in zip(rings, rings[1:]):
        for k in range(n): f = bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k])); f.material_index = mi
    if cap: bm.faces.new(rings[0][::-1]).material_index = mi; bm.faces.new(rings[-1]).material_index = mi
    return bm
def smoothpath(keys, steps=5):
    """nội suy Catmull-Rom các vòng"""
    out = []; n = len(keys); g = lambda i: keys[max(0, min(n - 1, i))]
    for i in range(n - 1):
        for s in range(steps):
            t = s / steps; A, B, C, D = [list(g(i + k)[0]) + list(g(i + k)[1:]) for k in (-1, 0, 1, 2)]
            q = [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(A, B, C, D)]; out.append((q[:3], max(q[3], .001), max(q[4], .001)))
    k = keys[-1]; out.append((list(k[0]), k[1], k[2])); return out
def tube(name, keys, m, n=18, steps=5, cap=True): return obj(name, loft(smoothpath(keys, steps), n, cap), m)
def sphere(name, c, r, m, u=20, v=14, f=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1); r = r if isinstance(r, (tuple, list)) else (r, r, r)
    for w in bm.verts: p = V((w.co.x * r[0], w.co.y * r[1], w.co.z * r[2])); w.co = V(c) + (f(p, w.co) if f else p)
    return obj(name, bm, m)
def box(name, c, s, m, bevel=0, rot=None, seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for w in bm.verts: w.co = V((w.co.x * s[0], w.co.y * s[1], w.co.z * s[2]))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, affect='EDGES', profile=.5)
    R = rot.to_matrix() if rot else Matrix.Identity(3)
    for w in bm.verts: w.co = R @ w.co + V(c)
    o = obj(name, bm, m, bool(bevel)); return o
def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; return o
def active(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def mod(o, t, **k):
    active(o); m = o.modifiers.new('m', t)
    for a, v in k.items(): setattr(m, a, v)
    bpy.ops.object.modifier_apply(modifier=m.name); return o
def remesh(o, size, smooth=6, tris=None, factor=.6):
    mod(o, 'REMESH', mode='VOXEL', voxel_size=size, use_smooth_shade=True); mod(o, 'SMOOTH', factor=factor, iterations=smooth)
    if tris: n = sum(len(p.vertices) - 2 for p in o.data.polygons); mod(o, 'DECIMATE', ratio=min(1, tris / n))
    for p in o.data.polygons: p.use_smooth = True
    return o
def ao(objs, samples=48, dist=.35, lo=.45):
    """nướng bóng khuất vào màu đỉnh"""
    s = bpy.context.scene; s.cycles.samples = samples; s.world.light_settings.distance = dist; bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        a = o.data.color_attributes.get('Col') or o.data.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER'); o.data.color_attributes.active_color = a; o.data.color_attributes.render_color_index = 0; o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; s.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='AO')
    for o in objs:
        for d in o.data.color_attributes['Col'].data: v = lo + (1 - lo) * min(1, d.color[0] * 1.15); d.color = (v, v, v, 1)
def export(objs, file, **k):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, file), export_format='GLB', use_selection=True, export_apply=False, export_yup=True, **k); print('XUẤT', file, os.path.getsize(os.path.join(OUT, file)) // 1024, 'KB')
def look(cam, to): cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (V(to) - cam.location).to_track_quat('-Z', 'Y')
def camera(loc, to, lens=50): c = bpy.data.cameras.new('c'); c.lens = lens; o = bpy.data.objects.new('cam', c); bpy.context.collection.objects.link(o); o.location = loc; look(o, to); bpy.context.scene.camera = o; return o
def area(loc, to, size, power, color='#ffffff'):
    l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = srgb(color)[:3]; o = bpy.data.objects.new('a', l); bpy.context.collection.objects.link(o); o.location = loc; look(o, to); return o
def render(path, w, h, samples=48, transparent=False, fmt='PNG'):
    s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100; s.cycles.samples = samples; s.render.film_transparent = transparent; s.render.image_settings.file_format = fmt; s.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'; s.render.filepath = path; bpy.ops.render.render(write_still=True)
