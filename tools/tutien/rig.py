# Nhân vật Vân Ẩn Tu Tiên từ model 3DLabTools (được dùng trong game/web, KHÔNG phát tán file gốc → file gốc nằm ngoài repo, thư mục TT_SRC).
# Giữ nguyên hình; chỉ gắn xương, giảm lưới, nén.   TT_SRC=... python rig.py a|b|c|d|e|f|g|w|p
import sys, os, heapq; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../caulong3d'))
from people import *
from mathutils.kdtree import KDTree
SRC = os.environ['TT_SRC']; OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../games/tutien/assets')); os.makedirs(OUT, exist_ok=True)
# khớp theo (x, z) khi chiều cao = 1: vai, khuỷu, cổ tay, đầu ngón, chân đế cổ, đầu; an = x cổ chân, hem = gấu áo
K = dict(a=dict(n='chapsu', h=1.80, sh=(.118, .785), el=(.185, .655), wr=(.230, .570), tip=(.262, .470), nk=.840, hd=.880, an=.120, hem=.170, tris=18000),
         b=dict(n='ngoc', h=1.72, sh=(.085, .785), el=(.150, .675), wr=(.205, .575), tip=(.235, .500), nk=.825, hd=.865, an=.050, hem=.200, tris=20000),
         c=dict(n='hong', h=1.72, sh=(.085, .785), el=(.153, .667), wr=(.198, .575), tip=(.234, .508), nk=.828, hd=.868, an=.050, hem=.115, tris=20000),
         d=dict(n='hero', h=1.84, sh=(.105, .790), el=(.176, .655), wr=(.215, .570), tip=(.245, .472), nk=.835, hd=.872, an=.098, hem=.185, tris=26000),
         e=dict(n='nonla', h=1.84, sh=(.105, .775), el=(.175, .655), wr=(.220, .570), tip=(.260, .486), nk=.815, hd=.850, an=.106, hem=.100, tris=16000),
         f=dict(n='bac', h=1.72, sh=(.085, .785), el=(.140, .655), wr=(.181, .570), tip=(.230, .486), nk=.828, hd=.868, an=.075, hem=.140, tris=16000),
         g=dict(n='tongchu', h=1.84, sh=(.110, .790), el=(.180, .673), wr=(.237, .584), tip=(.287, .500), nk=.840, hd=.880, an=.095, hem=.070, tris=20000))
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def grab(k):
    bpy.ops.import_scene.gltf(filepath=f'{SRC}/{k}.glb'); O = [x for x in bpy.context.scene.objects if x.type == 'MESH']
    for o in O: o.data.transform(o.matrix_world); o.parent = None; o.matrix_world = Matrix.Identity(4)
    [bpy.data.objects.remove(x) for x in list(bpy.context.scene.objects) if x not in O]; return O
def skin(k):
    c = K[k]; o = grab(k)[0]; o.name = 'body'; weld(o); P = np.array([v.co[:] for v in o.data.vertices])
    def dep(x, z, r=.028): q = P[(abs(P[:, 0] - x) < r) & (abs(P[:, 2] - z) < r)]; return float((q[:, 1].min() + q[:, 1].max()) / 2) if len(q) else .01
    arm = lambda n: (c[n][0], dep(*c[n]), c[n][1]); wy = dep(0, .66, .05); foot = P[(P[:, 2] < .05) & (P[:, 0] > 0)]; ay = float(np.percentile(foot[:, 1], 78)) - .01
    J4 = dict(h=c['h'], sh=arm('sh'), el=arm('el'), wr=arm('wr'), tip=arm('tip'), hip=(.05, wy, .505), kn=(.05 * .35 + c['an'] * .65, (wy + ay) / 2 - .01, .285), an=(c['an'], ay, .055), toe=(c['an'] * 1.03, float(foot[:, 1].min()) + .03, .015), neck=(0, wy + .012, c['nk']), head=(0, wy + .002, c['hd'])); print(k, {a: b if isinstance(b, float) else tuple(round(x, 3) for x in b) for a, b in J4.items()})
    B = bones(J4, V((-c['tip'][0], J4['tip'][1], (c['tip'][1] + c['wr'][1]) / 2))); pt = lambda n: np.array(B[n][0])
    # lưới bọc kín: phân biệt tay áo với thân bằng đường đi trên bề mặt
    q = o.copy(); q.data = o.data.copy(); bpy.context.collection.objects.link(q); mod(q, 'DECIMATE', ratio=min(1, 200000 / len(q.data.polygons))); mod(q, 'REMESH', mode='VOXEL', voxel_size=.008); X = np.array([v.co[:] for v in q.data.vertices]); E = np.array([e.vertices[:] for e in q.data.edges]); L = np.linalg.norm(X[E[:, 0]] - X[E[:, 1]], axis=1); N = [[] for _ in X]
    for (a, b), l in zip(E.tolist(), L.tolist()): N[a].append((b, l)); N[b].append((a, l))
    def seg(X, a, b): d = b - a; t = np.clip((X - a) @ d / (d @ d), 0, 1); return np.linalg.norm(X - a - t[:, None] * d, axis=1), t
    def walk(seed):
        D = np.full(len(X), 9.); h = [(0., int(i)) for i in np.flatnonzero(seed)]; D[seed] = 0
        while h:
            d, i = heapq.heappop(h)
            if d > D[i]: continue
            for j, l in N[i]:
                if d + l < D[j]: D[j] = d + l; heapq.heappush(h, (d + l, j))
        return D
    near = np.zeros(len(X), bool)
    for s in 'LR': a = pt('arm' + s); e = pt('fore' + s); w = pt('hand' + s); t = np.array(B['hand' + s][1]); near |= (seg(X, a + (e - a) * .45, e)[0] < .05) | (seg(X, e, w)[0] < .045) | (seg(X, w, t)[0] < .05)
    near &= abs(X[:, 0]) > c['sh'][0] * 1.05; A = ss(-.05, .05, walk(abs(X[:, 0]) < .04) - walk(near)); I = np.concatenate([E, E[:, ::-1]]); deg = np.bincount(I[:, 0], minlength=len(X))
    for _ in range(14): A = A * .5 + .5 * np.bincount(I[:, 0], A[I[:, 1]], len(X)) / np.maximum(deg, 1)
    bpy.data.objects.remove(q); kd = KDTree(len(X)); [kd.insert(x, i) for i, x in enumerate(X)]; kd.balance()
    mod(o, 'DECIMATE', ratio=c['tris'] / len(o.data.polygons)); [setattr(f, 'use_smooth', True) for f in o.data.polygons]; P = np.array([v.co[:] for v in o.data.vertices]); n = len(P); W = {b: np.zeros(n) for b in PAR}; x, z = P[:, 0], P[:, 2]
    A = np.array([np.mean([A[i] for _, i, _ in kd.find_n(p, 4)]) for p in P]); T = 1 - A; hz, sz, cz, nz, kz = .530, .600, .690, c['nk'], .285; wide = (abs(x) > .065) & (z < nz + .035)
    u1 = np.clip((z - hz) / (sz - hz), 0, 1); u2 = np.clip((z - sz) / (cz - sz), 0, 1); u3 = ss(nz - .035, nz + .02, z) * ~wide; u4 = ss(nz + .005, nz + .035, z) * ~wide; up = z > hz
    W['hips'] += T * np.where(up, 1 - u1, 0); W['spine'] += T * np.where(up, u1 * (1 - u2), 0); ch = T * np.where(up, u1 * u2, 0); W['chest'] += ch * (1 - u3); W['neck'] += ch * u3 * (1 - u4); W['head'] += ch * u3 * u4
    lg = ss(hz, hz - .17, z) * .88; sh = ss(kz + .07, kz - .09, z); l = ss(-.07, .07, x); ax = np.minimum(*[seg(P, pt('shin' + s), pt('foot' + s))[0] for s in 'LR']); boot = ((ax < .06) & (z < c['hem'] + .012)) | (z < c['hem'] - .035); lg = np.where(boot, 1, lg); l = np.where(boot, x > 0, l); sh = np.where(boot, ss(kz + .03, kz - .04, z), sh); ft = np.where(boot, ss(.078, .045, z), 0); dn = T * ~up
    W['hips'] += dn * (1 - lg)
    for s, m in (('L', l), ('R', 1 - l)): W['thigh' + s] += dn * lg * m * (1 - sh); W['shin' + s] += dn * lg * m * sh * (1 - ft); W['foot' + s] += dn * lg * m * sh * ft
    for s, m in (('L', x > 0), ('R', x <= 0)):
        a, e, w = pt('arm' + s), pt('fore' + s), pt('hand' + s); d = w - a; d = d / np.linalg.norm(d); t = (P - a) @ d; te, tw = (e - a) @ d, (w - a) @ d; f = ss(te - .045, te + .045, t); dh, _ = seg(P, w, np.array(B['hand' + s][1])); h = ss(tw - .012, tw + .022, t) * ss(.085, .055, dh)
        W['arm' + s] += A * m * (1 - f); W['fore' + s] += A * m * f * (1 - h); W['hand' + s] += A * m * f * h
    H = c['h']; o.data.transform(Matrix.Scale(H, 4)); ar = bpy.data.armatures.new('rig'); ro = bpy.data.objects.new('rig', ar); bpy.context.collection.objects.link(ro); active(ro); bpy.ops.object.mode_set(mode='EDIT')
    for b, (p0, p1) in B.items(): e = ar.edit_bones.new(b); e.head = p0 * H; e.tail = p1 * H; e.parent = ar.edit_bones[PAR[b]] if PAR[b] else None; e.use_deform = b != 'grip'
    bpy.ops.object.mode_set(mode='OBJECT'); names = [b for b in PAR if b != 'grip']; M = np.stack([W[b] for b in names], 1); vg = [o.vertex_groups.new(name=b) for b in names]
    for i in range(n):
        r = M[i]; top = np.argsort(-r)[:4]; s = r[top].sum() or 1
        for j in top:
            if r[j] > .004: vg[j].add([i], float(r[j] / s), 'REPLACE')
    o.parent = ro; m = o.modifiers.new('arm', 'ARMATURE'); m.object = ro; tex(o, 1024, 1024); return [ro, o], c['n'] + '.glb'
def tex(o, base, nrm, orm=False):
    for m in o.data.materials:
        nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        if not orm:
            for s in ('Roughness', 'Metallic'): [nt.links.remove(l) for l in list(b.inputs[s].links)]
            b.inputs['Roughness'].default_value = .72; b.inputs['Metallic'].default_value = 0
    for im in bpy.data.images:
        if im.size[0] > 8: s = nrm if 'normal' in im.name.lower() else base; im.scale(s, s)
def blade():
    o = join(grab('w'), 'sword'); n = len(o.data.polygons); mod(o, 'DECIMATE', ratio=min(1, 9000 / n)); tex(o, 512, 512, True); return [o], 'kiem.glb'
def temple():
    o = grab('p')[0]; o.name = 'chua'; weld(o); mod(o, 'DECIMATE', ratio=34000 / len(o.data.polygons)); [setattr(f, 'use_smooth', True) for f in o.data.polygons]; tex(o, 2048, 1024); return [o], 'chua.glb'
if __name__ == '__main__':
    reset(); k = sys.argv[1]; obs, f = blade() if k == 'w' else temple() if k == 'p' else skin(k); bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in obs]; bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{f}', export_format='GLB', use_selection=True, export_yup=True, export_animations=False, export_skins=True, export_attributes=False, export_image_format='WEBP', export_image_quality=80, export_def_bones=False); squeeze(f'{OUT}/{f}', 'Van An Tu Tien 3D')
