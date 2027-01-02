# Vận động viên từ model của 3DLabTools (3DLabTools Original Content License: được dùng trong game/web, KHÔNG phát tán file gốc → file gốc nằm ngoài repo, thư mục CL_SRC).
# Giữ nguyên mặt/tóc/dáng; chỉ gắn xương, uốn tay phải nắm vợt, nhuộm đồ xám, thay chân trần bằng giày tất, giảm lưới, nén.   python people.py 0|1|2|3|racket
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
import numpy as np, glob
SRC = os.environ.get('CL_SRC', TMP + '/src')
# khớp (đơn vị: chiều cao = 1; x = trái nhân vật, y âm = phía trước): vai, khuỷu, cổ tay, đầu ngón, hông, gối, cổ chân, mũi chân, cổ, đầu
P4 = [dict(src='efa887d1', h=1.80, sh=(.150, .045, .775), el=(.190, .038, .645), wr=(.266, -.003, .528), tip=(.296, -.030, .440), hip=(.065, .015, .505), kn=(.085, .018, .285), an=(.104, .036, .055), toe=(.108, -.045, .015), neck=(0, .026, .832), head=(0, .006, .878), tint=dict(split=.508, lo=.400, hi=.862, top='#d8232f', bot='#1c2747'), shoe=(1.10, 1.34), kn0=.44, fr=.0105, th=.024),
      dict(src='62d8b127', h=1.82, sh=(.142, .040, .775), el=(.166, .024, .655), wr=(.224, -.020, .528), tip=(.238, -.045, .440), hip=(.058, .015, .505), kn=(.064, .015, .285), an=(.075, .036, .055), toe=(.085, -.060, .015), neck=(0, .024, .835), head=(0, .004, .878)),
      dict(src='c6a327f8', h=1.70, sh=(.115, .034, .785), el=(.157, .025, .655), wr=(.229, .001, .528), tip=(.256, -.008, .445), hip=(.055, .002, .505), kn=(.046, .003, .285), an=(.055, .024, .070), toe=(.056, -.055, .015), neck=(0, .024, .835), head=(0, .004, .875)),
      dict(src='a15a7f8f', h=1.74, sh=(.108, .022, .775), el=(.154, .019, .650), wr=(.236, -.026, .528), tip=(.260, -.035, .445), hip=(.060, .005, .505), kn=(.073, .008, .285), an=(.091, .028, .055), toe=(.095, -.040, .015), neck=(0, .020, .812), head=(0, .000, .855), tint=dict(split=.568, lo=.452, hi=.835, top='#12936a', bot='#1b2430'), shoe=(1.0, 1.10))]
PAR = {'hips': None, 'spine': 'hips', 'chest': 'spine', 'neck': 'chest', 'head': 'neck', 'armL': 'chest', 'foreL': 'armL', 'handL': 'foreL', 'armR': 'chest', 'foreR': 'armR', 'handR': 'foreR', 'grip': 'handR', 'thighL': 'hips', 'shinL': 'thighL', 'footL': 'shinL', 'thighR': 'hips', 'shinR': 'thighR', 'footR': 'shinR'}
def weld(o): # glTF tách đỉnh ở đường may UV: hàn lại để giảm lưới không hở khe
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bm.to_mesh(o.data); bm.free()
    a = o.data.attributes.get('custom_normal'); a and o.data.attributes.remove(a); [setattr(f, 'use_smooth', True) for f in o.data.polygons]
def load(i):
    before = set(bpy.context.scene.objects); bpy.ops.import_scene.gltf(filepath=glob.glob(f'{SRC}/{P4[i]["src"]}*.glb')[0]); new = set(bpy.context.scene.objects) - before; o = [x for x in new if x.type == 'MESH'][0]
    o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix.Identity(4); [bpy.data.objects.remove(x) for x in new if x != o]; weld(o); return o
def basetex(o): return next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and 'basecolor' in n.image.name)
def zmap(o, W, H):
    """bản đồ độ cao z của từng điểm ảnh trong texture"""
    me = o.data; me.calc_loop_triangles(); uv = np.array([d.uv[:] for d in me.uv_layers.active.data]); co = np.array([v.co[:] for v in me.vertices]); Z = np.full((H, W), np.nan)
    for t in me.loop_triangles:
        p = uv[list(t.loops)] * (W, H); z = co[list(t.vertices)][:, 2]; x0, y0 = np.floor(p.min(0) - 1).astype(int); x1, y1 = np.ceil(p.max(0) + 1).astype(int); x0 = max(x0, 0); y0 = max(y0, 0); x1 = min(x1, W - 1); y1 = min(y1, H - 1)
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); a, b, c = p; d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9: continue
        u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d; v = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d; w = 1 - u - v; ok = (u > -.35) & (v > -.35) & (w > -.35); s = Z[y0:y1 + 1, x0:x1 + 1]; s[ok] = (u * z[0] + v * z[1] + w * z[2])[ok]
    return Z
def tint(o, T):
    im = basetex(o); W, H = im.size; a = np.array(im.pixels[:], dtype=np.float32).reshape(H, W, 4); Z = zmap(o, W, H); rgb = a[..., :3]; mx = rgb.max(-1); mn = rgb.min(-1); sat = (mx - mn) / np.maximum(mx, .02); warm = rgb[..., 0] - rgb[..., 2]
    m = np.clip((.27 - sat) / .07, 0, 1) * np.clip((.17 - warm) / .05, 0, 1) * (np.nan_to_num(Z, nan=0) > T['lo']) * (np.nan_to_num(Z, nan=9) < T['hi']); L = rgb @ np.array([.3, .59, .11], dtype=np.float32); m = m * np.where(np.nan_to_num(Z, nan=0) > .80, L > .22, 1)
    hx = lambda h: np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32); ref = np.median(L[(m > .9)]); up = (np.nan_to_num(Z, nan=0) > T['split'])[..., None]; c = np.where(up, hx(T['top']), hx(T['bot'])); k = (L / ref)[..., None] ** 1.15
    a[..., :3] = rgb * (1 - m[..., None]) + np.clip(c * k, 0, 1) * m[..., None]; im.pixels[:] = a.ravel(); im.update(); im.pack()
def cut(o, keep):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES'); bm.to_mesh(o.data); bm.free()
def shoes(i, o):
    """giày + tất của cô gái (mẫu 2) đặt vào chân mẫu i"""
    K, G = P4[i], P4[2]; foot, top = K['shoe']; s = load(2); cut(s, lambda c: c.z < .172); im = basetex(s)
    for v in s.data.vertices:
        sg = 1 if v.co.x > 0 else -1; t = max(0, min(1, (v.co.z - .055) / .10)); f = foot + (top - foot) * t; lk = lambda A, z: V(A['an']).lerp(V(A['kn']), max(0, (z - A['an'][2]) / (A['kn'][2] - A['an'][2]))); a = lk(G, v.co.z); b = lk(K, v.co.z)
        v.co = V((sg * (b.x + (v.co.x * sg - a.x) * f), b.y + (v.co.y - a.y) * f, v.co.z * (1.02 if foot > 1 else 1)))
    for m in s.data.materials:
        m.name = 'shoes'
        for n in m.node_tree.nodes:
            if n.type == 'TEX_IMAGE': n.image.scale(512, 512)
    cut(o, lambda c: c.z > .150); return s
def fist(o, K):
    w = V(K['wr']); w.x *= -1; tp = V(K['tip']); tp.x *= -1; t = (tp - w).normalized(); l = V((0, -1, 0)); l = (l - t * l.dot(t)).normalized(); n = l.cross(t).normalized(); n = n if n.x > 0 else -n; s0 = (tp - w).length * K.get('kn0', .50); r = K.get('fr', .0125)
    for v in o.data.vertices:
        d = v.co - w; s = d.dot(t); la = d.dot(l); dn = d.dot(n)
        if v.co.x > -.15 or v.co.z > w.z + .02 or s < 0: continue
        if la > K.get('th', .017) and s < s0 * 1.75: # ngón cái: gập ôm vào
            k = max(0, min(1, (la - .017) / .012)); v.co += n * (.010 * k) + t * (.010 * k) - l * (.006 * k); continue
        if s > s0: a = (s - s0) / r; v.co = w + t * s0 + l * (la * (1 - .06 * min(a, 3))) + t * (math.sin(a) * (r - dn)) + n * (r - (r - dn) * math.cos(a))
    return w + t * s0 + n * r, t, l
def bones(K, grip):
    J = {}; m = lambda k, s: V((K[k][0] * s, K[k][1], K[k][2])); hp = V((0, K['hip'][1], .530)); nk, hd = V(K['neck']), V(K['head']); sp, ch = V((0, .016, .600)), V((0, .022, .690))
    J.update(hips=(hp, sp), spine=(sp, ch), chest=(ch, nk), neck=(nk, hd), head=(hd, hd + V((0, 0, .11))))
    for s, k in ((1, 'L'), (-1, 'R')): J.update({'arm' + k: (m('sh', s), m('el', s)), 'fore' + k: (m('el', s), m('wr', s)), 'hand' + k: (m('wr', s), m('tip', s)), 'thigh' + k: (m('hip', s), m('kn', s)), 'shin' + k: (m('kn', s), m('an', s)), 'foot' + k: (m('an', s), m('toe', s))})
    J['grip'] = (grip, grip + V((0, -.05, 0))); return J
def build(i, tris=19000):
    """→ (khung xương, [thân, giày?]) tỉ lệ mét, tư thế gốc chữ A"""
    K = P4[i]; o = load(i); o.name = 'body'; parts = [o]
    if 'tint' in K: tint(o, K['tint'])
    if 'shoe' in K: parts.append(shoes(i, o)); parts[1].name = 'shoes'
    grip, t, l = fist(o, K); J = {k: (a * K['h'], b * K['h']) for k, (a, b) in bones(K, grip).items()}
    for p in parts: p.data.transform(Matrix.Scale(K['h'], 4))
    arm = bpy.data.armatures.new('rig'); ro = bpy.data.objects.new('rig', arm); bpy.context.collection.objects.link(ro); active(ro); bpy.ops.object.mode_set(mode='EDIT')
    for n, (a, b) in J.items(): e = arm.edit_bones.new(n); e.head = a; e.tail = b; e.parent = arm.edit_bones[PAR[n]] if PAR[n] else None; e.use_deform = n != 'grip'
    bpy.ops.object.mode_set(mode='OBJECT')
    # trọng số: tính nhiệt trên lưới bọc kín rồi chép sang lưới thật
    bpy.ops.object.select_all(action='DESELECT'); D = []
    for p in parts: q = p.copy(); q.data = p.data.copy(); bpy.context.collection.objects.link(q); D.append(q)
    px = join(D, 'px') if len(D) > 1 else D[0]; px.data.materials.clear(); mod(px, 'REMESH', mode='VOXEL', voxel_size=.014); active(px); ro.select_set(True); bpy.context.view_layer.objects.active = ro; bpy.ops.object.parent_set(type='ARMATURE_AUTO'); near = lambda c: min((n for n in J if n != 'grip'), key=lambda n: (c - (J[n][0] + (J[n][1] - J[n][0]) * max(0, min(1, (c - J[n][0]).dot(J[n][1] - J[n][0]) / (J[n][1] - J[n][0]).length_squared)))).length)
    for v in px.data.vertices: # đầu ngón tay nhiệt không tới: lấy xương gần nhất
        if sum(g.weight for g in v.groups) < .05: px.vertex_groups[near(v.co)].add([v.index], 1, 'REPLACE')
    for p in parts:
        for n in PAR:
            if n != 'grip': p.vertex_groups.new(name=n)
        n = len(p.data.polygons); share = tris if p is o else 3800
        if n > share: mod(p, 'DECIMATE', ratio=share / n)
        mod(p, 'DATA_TRANSFER', object=px, use_vert_data=True, data_types_verts={'VGROUP_WEIGHTS'}, vert_mapping='POLYINTERP_NEAREST', layers_vgroup_select_src='ALL', layers_vgroup_select_dst='NAME')
        G = {g.index: g.name for g in p.vertex_groups}
        for v in p.data.vertices:
            w = sorted(((g.weight, g.group) for g in v.groups if g.weight > .01), reverse=True)[:4]; s = sum(x for x, _ in w) or 1
            for g in list(v.groups): p.vertex_groups[g.group].remove([v.index])
            if not w: w = [(1, p.vertex_groups[near(v.co)].index)]
            for x, g in w: p.vertex_groups[g].add([v.index], x / s, 'REPLACE')
        for f in p.data.polygons: f.use_smooth = True
        p.parent = ro; m = p.modifiers.new('arm', 'ARMATURE'); m.object = ro
    bpy.data.objects.remove(px); return ro, parts
def racket():
    """vợt: cán ở gốc toạ độ, hướng -x, mặt vợt nhìn theo y"""
    grip = mat('grip', '#f2f2f2', .85); frame = mat('frame', '#ffffff', .25, .5); shaft = mat('shaft', '#20242c', .2, .8); string = mat('string', '#f6ffd0', .4, emit=.15); R = []
    R.append(tube('g', [((.085, 0, 0), .0165, .0165), ((.05, 0, 0), .0145, .0145), ((-.09, 0, 0), .0140, .0140), ((-.10, 0, 0), .009, .009)], grip, 10, 2))
    for i in range(9): R.append(tube('w', [((.055 - i * .016, 0, 0), .0151, .0151), ((.048 - i * .016, 0, 0), .0151, .0151)], shaft if i % 3 == 0 else grip, 10, 1, False))
    R.append(tube('s', [((-.09, 0, 0), .0048, .0048), ((-.285, 0, 0), .0046, .0046)], shaft, 8, 1)); cx = -.415; a, b = .132, .108
    R.append(obj('r', loft([((cx + a * math.cos(t), 0, b * math.sin(t)), .0062, .0062) for t in [i * math.tau / 40 for i in range(41)]], 7, False), frame)); R.append(tube('t', [((-.275, 0, 0), .006, .006), ((-.292, 0, 0), .008, .012)], frame, 8, 1))
    for i in range(-6, 7): t = i * .0158; h = a * math.sqrt(max(0, 1 - (t / b) ** 2)); R.append(box('x', (cx, 0, t), (2 * h, .0012, .0012), string))
    for i in range(-7, 8): t = i * .0164; h = b * math.sqrt(max(0, 1 - (t / a) ** 2)); R.append(box('y', (cx + t, 0, 0), (.0012, .0012, 2 * h), string))
    return join(R, 'racket')
def cached(i):
    c = f'{TMP}/p{i}.blend'
    if not os.path.exists(c) or os.path.getmtime(c) < os.path.getmtime(__file__): ro, ps = build(i); bpy.data.libraries.write(c, {ro, *ps}); return ro, ps
    with bpy.data.libraries.load(c) as (a, b): b.objects = [n for n in a.objects if n.split('.')[0] in ('rig', 'body', 'shoes')]
    [bpy.context.collection.objects.link(o) for o in b.objects]; return next(o for o in b.objects if o.type == 'ARMATURE'), [o for o in b.objects if o.type == 'MESH']
def squeeze(path, game='Cau Long 3D'):
    """nén đỉnh GLB (KHR_mesh_quantization): pháp tuyến/trọng số 8 bit, uv 16 bit"""
    import json, struct
    d = open(path, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; J = json.loads(d[20:20 + n]); bn = d[28 + n:]; BV, AC = J['bufferViews'], J['accessors']; out = bytearray(); nv = []; CT = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def put(b, **k):
        while len(out) % 4: out.append(0)
        nv.append(dict(buffer=0, byteOffset=len(out), byteLength=len(b), **k)); out.extend(b); return len(nv) - 1
    rd = lambda a: np.frombuffer(bn, CT[a['componentType']], a['count'] * NC[a['type']], BV[a['bufferView']].get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], -1); done = {}
    for m in J['meshes']:
        for p in m['primitives']:
            for k, i in p['attributes'].items():
                if i in done: continue
                a = AC[i]; x = rd(a); done[i] = 1
                if k == 'NORMAL': y = np.zeros((len(x), 4), np.int8); y[:, :3] = np.round(x * 127); a.update(componentType=5120, normalized=True); a['bufferView'] = put(y.tobytes(), byteStride=4, target=34962)
                elif k == 'TEXCOORD_0' and x.min() >= 0 and x.max() <= 1: y = np.round(x * 65535).astype(np.uint16); a.update(componentType=5123, normalized=True); a['bufferView'] = put(y.tobytes(), byteStride=4, target=34962); a.pop('min', 0); a.pop('max', 0)
                elif k == 'WEIGHTS_0': y = np.floor(x * 255 + 1e-4).astype(int); y[np.arange(len(y)), y.argmax(1)] += 255 - y.sum(1); a.update(componentType=5121, normalized=True); a['bufferView'] = put(y.astype(np.uint8).tobytes(), byteStride=4, target=34962)
                else: a['bufferView'] = put(x.tobytes(), target=34962)
                a.pop('byteOffset', 0)
    for i, a in enumerate(AC):
        if i not in done: a['bufferView'] = put(rd(a).tobytes()); a.pop('byteOffset', 0)
    for im in J.get('images', []): b = BV[im['bufferView']]; o = b.get('byteOffset', 0); im['bufferView'] = put(bn[o:o + b['byteLength']])
    J['bufferViews'] = nv; J['buffers'] = [{'byteLength': len(out)}]; J['extensionsUsed'] = sorted(set(J.get('extensionsUsed', [])) | {'KHR_mesh_quantization'}); J['extensionsRequired'] = sorted(set(J.get('extensionsRequired', [])) | {'KHR_mesh_quantization'})
    J['asset']['copyright'] = f'Model goc (c) 3DLabTools, 3DLabTools Original Content License; ban da gan xuong rieng cho game {game}, khong duoc tach ra phat tan'
    while len(out) % 4: out.append(0)
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x4E4942) + bytes(out)); print('NÉN', os.path.basename(path), os.path.getsize(path) // 1024, 'KB')
if __name__ == '__main__':
    reset(); a = sys.argv[1]
    if a == 'racket': export([racket()], 'racket.glb', export_animations=False, export_attributes=False)
    else: ro, ps = cached(int(a)); export([ro] + ps, f'p{a}.glb', export_animations=False, export_skins=True, export_attributes=False, export_image_format='WEBP', export_image_quality=82, export_def_bones=False); squeeze(OUT + f'/p{a}.glb')
