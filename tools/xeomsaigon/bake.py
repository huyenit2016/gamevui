# Dựng mặt tiền nhà phố Sài Gòn bằng Blender Cycles rồi chụp thẳng thành texture cho games/xeomsaigon.
# Chạy: v/bin/python bake.py shop 0 out/   (shop 0-7, wall 0-7, leaf) ; ghép atlas: bake.py pack out/ ../../games/xeomsaigon/img
import sys, math, random, os
kind = sys.argv[1]
if kind == 'pack':
    from PIL import Image
    o, dst = sys.argv[2], sys.argv[3]
    for n, w, h in (('shop', 1024, 512), ('wall', 1024, 1024), ('gate', 512, 512)):
        for m in ('d', 'n') if n != 'gate' else ('d',):
            k = 1 if m == 'd' else 2; A = Image.new('RGB', (4 * w // k, (2 if n != 'gate' else 1) * h // k))
            for i in range(8 if n != 'gate' else 4): A.paste(Image.open(f'{o}/{n}{i}{m}.png').convert('RGB').resize((w // k, h // k), Image.LANCZOS), (i % 4 * w // k, i // 4 * h // k))
            A.save(f'{dst}/{n}-{m}.webp', quality=82 if m == 'd' else 74, method=6)
    L = Image.open(f'{o}/leaf.png').convert('RGBA'); L.resize((512, 512), Image.LANCZOS).save(f'{dst}/leaf.webp', quality=88, method=6); sys.exit()
import bpy
idx, out = (int(sys.argv[2]), sys.argv[3]) if kind != 'leaf' else (0, sys.argv[2]); R = random.Random(40 + idx * 7 + (100 if kind == 'wall' else 0))
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = int(os.environ.get('SPP', '40')); S.cycles.use_denoising = True; S.cycles.max_bounces = 5; S.view_settings.view_transform = 'Standard'; S.render.threads_mode = 'FIXED'; S.render.threads = int(os.environ.get('TH', '2'))
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; BG = W.node_tree.nodes['Background']
lin = lambda h: tuple(((int(h[i:i + 2], 16) / 255) ** 2.2) for i in (1, 3, 5)) + (1,)
MC = {}
def mat(c, rough=.7, metal=0, emit=0, noise=0, stain=0, trans=0):
    k = (c, rough, metal, emit, noise, stain, trans)
    if k in MC: return MC[k]
    m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = lin(c); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = lin(c); b.inputs['Emission Strength'].default_value = emit
    if trans: b.inputs['Transmission Weight'].default_value = trans; b.inputs['Roughness'].default_value = .02
    if noise or stain:
        co = t.nodes.new('ShaderNodeNewGeometry'); prev = None; base = t.nodes.new('ShaderNodeRGB'); base.outputs[0].default_value = lin(c); prev = base.outputs[0]
        def layer(scale, stretch, lo, hi, col, det=8):
            nonlocal prev
            mp = t.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; mp.inputs['Location'].default_value = (R.random() * 50,) * 3; t.links.new(co.outputs['Position'], mp.inputs[0]); n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = det; n.inputs['Roughness'].default_value = .65; t.links.new(mp.outputs[0], n.inputs[0])
            r = t.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = lo; r.color_ramp.elements[1].position = hi; r.color_ramp.elements[0].color = (0, 0, 0, 1); r.color_ramp.elements[1].color = (1, 1, 1, 1); t.links.new(n.outputs[0], r.inputs[0]); x = t.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.inputs['B'].default_value = lin(col) if isinstance(col, str) else col; 
            f = t.nodes.new('ShaderNodeMath'); f.operation = 'MULTIPLY'; f.inputs[1].default_value = noise or stain; t.links.new(r.outputs[0], f.inputs[0]); t.links.new(f.outputs[0], x.inputs['Factor']); t.links.new(prev, x.inputs['A']); prev = x.outputs['Result']; return n
        if stain: layer(1.6, (5, 5, .35), .50, .78, '#5b5346'); layer(.9, (1, 1, 1), .55, .8, '#6d6658'); layer(7, (1, 1, 1), .62, .7, '#8a8272')
        n = layer(26, (1, 1, 1), .4, .75, '#77705f'); bm = t.nodes.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = .12; t.links.new(n.outputs[0], bm.inputs['Height']); t.links.new(bm.outputs[0], b.inputs['Normal']); t.links.new(prev, b.inputs['Base Color'])
    MC[k] = m; return m
import bmesh
MS = {}
def unit(k, f): # lưới gốc dùng chung, tạo thẳng bằng bmesh (bpy.ops chậm dần khi nhiều vật)
    if k not in MS: me = bpy.data.meshes.new(str(k)); b = bmesh.new(); f(b); b.to_mesh(me); b.free(); [setattr(p, 'use_smooth', k[0] != 'b') for p in me.polygons]; MS[k] = me
    return MS[k]
def obj(me, m, loc, rot=(0, 0, 0), sc=(1, 1, 1)):
    k = (me.name, m.name)
    if k not in MS: q = me.copy(); q.materials.clear(); q.materials.append(m); MS[k] = q
    o = bpy.data.objects.new('o', MS[k]); o.location, o.rotation_euler, o.scale = loc, rot, sc; S.collection.objects.link(o); return o
def add(ob, m): ob.data.materials.clear(); ob.data.materials.append(m); return ob
def box(w, h, d, x, y, z, m, rz=0, bev=.004): # x ngang, y cao, z sâu (âm = vào trong nhà)
    if bev >= .012 and min(w, h, d) > .02:
        k = ('v', round(w, 3), round(h, 3), round(d, 3), bev)
        def f(b): bmesh.ops.create_cube(b, size=1); bmesh.ops.scale(b, vec=(w, d, h), verts=b.verts); bmesh.ops.bevel(b, geom=b.edges[:], offset=min(bev, min(w, h, d) * .3), segments=2, affect='EDGES', profile=.5)
        return obj(unit(('b',) + k, f), m, (x, -z, y), (0, rz, 0))
    return obj(unit(('b',), lambda b: bmesh.ops.create_cube(b, size=1)), m, (x, -z, y), (0, rz, 0), (w, d, h))
def cyl(r, h, x, y, z, m, ax='y', r2=None, v=20):
    q = 1 if r2 is None else round(r2 / r, 2); return obj(unit(('c', v, q), lambda b: bmesh.ops.create_cone(b, cap_ends=True, segments=v, radius1=1, radius2=q, depth=1)), m, (x, -z, y), {'y': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'z': (math.pi / 2, 0, 0)}[ax], (r, r, h))
def ball(r, x, y, z, m, s=(1, 1, 1)): return obj(unit(('s',), lambda b: bmesh.ops.create_uvsphere(b, u_segments=20, v_segments=12, radius=1)), m, (x, -z, y), (0, 0, 0), (r * s[0], r * s[2], r * s[1]))
def tor(R_, r, x, y, z, m, ax='z'):
    def f(b):
        V = [[b.verts.new(((1 + r / R_ * math.cos(j / 10 * 6.2832)) * math.cos(i / 36 * 6.2832), (1 + r / R_ * math.cos(j / 10 * 6.2832)) * math.sin(i / 36 * 6.2832), r / R_ * math.sin(j / 10 * 6.2832))) for j in range(10)] for i in range(36)]
        for i in range(36):
            for j in range(10): b.faces.new((V[i][j], V[(i + 1) % 36][j], V[(i + 1) % 36][(j + 1) % 10], V[i][(j + 1) % 10]))
    return obj(unit(('t', round(r / R_, 3)), f), m, (x, -z, y), {'z': (math.pi / 2, 0, 0), 'y': (0, 0, 0), 'x': (0, math.pi / 2, 0)}[ax], (R_, R_, R_))
LAMPS = []
def lamp(x, y, z, sx, sy, p, c=(1, .86, .66)): l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx; l.size_y = sy; l.energy = p; l.color = c; o = bpy.data.objects.new('l', l); o.location = (x, -z, y); S.collection.objects.link(o); LAMPS.append((l, p)); return o
def leafy(x, y, z, s, n, cols=('#3f5a26', '#57732f', '#2f4a22')):
    for _ in range(n):
        a, b = R.random() * 6.28, R.random() * 1.3; d = s * (.4 + R.random() * .6); L = s * .3
        obj(unit(('b', 'p'), lambda b: bmesh.ops.create_grid(b, x_segments=1, y_segments=1, size=.5)), mat(R.choice(cols), .5), (x + math.cos(a) * math.cos(b) * d, -z - math.sin(a) * math.cos(b) * d * .7, y + math.sin(b) * d), (R.random() * 1.4 - .2, R.random() * 1.2 - .6, a), (L * .38, L, 1))
GOODS = ['#b23a2e', '#c98a2b', '#e6e0d2', '#2d5f8a', '#d8d3c6', '#7c2f2a', '#3f7a52', '#e2c35a', '#8b5a3c', '#cfd6d8', '#5b6f8f', '#a8a296', '#d5712f', '#f0ece2']
def shelf(x0, x1, y0, y1, z, rows, wood='#6b4a33', cols=GOODS, small=.5, dep=.32):
    m = mat(wood, .6); box(x1 - x0, y1 - y0, .03, (x0 + x1) / 2, (y0 + y1) / 2, z - dep, m)
    for i in range(rows + 1): box(x1 - x0, .025, dep, (x0 + x1) / 2, y0 + (y1 - y0) * i / rows, z - dep / 2, m)
    for e in (x0, x1): box(.03, y1 - y0, dep, e, (y0 + y1) / 2, z - dep / 2, m)
    for i in range(rows):
        x = x0 + .04; yy = y0 + (y1 - y0) * i / rows + .014; H = (y1 - y0) / rows
        while x < x1 - .1:
            w = (.06 + R.random() * .12) * (small + .5); h = H * (.42 + R.random() * .42); n = R.choice([1, 2, 3, 4]); c = mat(R.choice(cols), .45); rd = R.random() < .35
            for _ in range(n):
                if x + w > x1 - .03: break
                if rd: cyl(w * .42, h, x + w / 2, yy + h / 2, z - .1, c, v=14); cyl(w * .43, h * .4, x + w / 2, yy + h * .5, z - .1, mat('#ece7da', .6), v=14)
                else: box(w * .92, h, .16, x + w / 2, yy + h / 2, z - .1 - R.random() * .04, c, bev=.003); box(w * .6, h * .22, .004, x + w / 2, yy + h * .55, z - .018, mat('#efe9dc', .6), bev=0) if R.random() < .5 else None
                x += w
            x += R.random() * .05
def table(x, z, top='#c9cdcf', met=.8):
    box(.75, .03, .6, x, .7, z, mat(top, .3, met)); [cyl(.012, .7, x + a * .32, .35, z + b * .24, mat('#8b9094', .3, .8)) for a in (-1, 1) for b in (-1, 1)]
    cyl(.035, .1, x - .15, .76, z, mat('#e8e2d2', .4)); cyl(.03, .12, x + .02, .77, z + .06, mat('#a02a20', .3)); box(.12, .09, .07, x + .2, .76, z, mat('#d8c9a0', .6))
def stool(x, z, c='#a8261f'):
    box(.28, .03, .28, x, .44, z, mat(c, .4)); [cyl(.014, .44, x + a * .11, .22, z + b * .11, mat(c, .4)) for a in (-1, 1) for b in (-1, 1)]
def bike(x, z, c, yaw=0):
    k, g = mat('#17181a', .6), mat('#9aa0a4', .3, .9)
    for e in (-.6, .6): tor(.26, .035, x + e, .3, z, k); tor(.225, .012, x + e, .3, z, g); cyl(.05, .1, x + e, .3, z, g, 'z')
    box(.75, .16, .2, x - .18, .66, z, mat(c, .25), .12, .05); box(.16, .5, .26, x + .36, .6, z, mat(c, .25), -.35, .05); box(.62, .08, .22, x - .3, .82, z, k, .03, .03); box(.3, .22, .2, x, .34, z, g, 0, .04); cyl(.03, .5, x + .47, .62, z, g); cyl(.012, .6, x + .33, 1.0, z, k, 'z'); cyl(.035, .5, x - .5, .33, z + .13, g, 'x'); ball(.07, x + .46, .92, z, mat('#e9ecec', .1), (.6, 1, 1))
def render(name, w, h, day):
    BG.inputs[0].default_value = (.92, .96, 1, 1) if day else (.02, .025, .04, 1); BG.inputs[1].default_value = 1.05 if day else .05
    for l, p in LAMPS: l.energy = p * (1.0 if day else 1.25)
    S.render.resolution_x, S.render.resolution_y = w, h; S.render.filepath = f'{out}/{name}.png'; bpy.ops.render.render(write_still=True)
def cam(sx, y): c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = sx; o = bpy.data.objects.new('c', c); o.location = (0, -30, y); o.rotation_euler = (math.pi / 2, 0, 0); S.collection.objects.link(o); S.camera = o; return o
def pcam(w, y): # phối cảnh nhẹ để thấy chiều sâu bên trong cửa hàng
    o = cam(w, y); o.data.type = 'PERSP'; o.location = (0, -11, 1.75); o.data.sensor_width = 36; o.data.lens = 36 * 11 / w; return o
WX, H = 5.2, 3.7
if kind == 'shop':
    wall = mat(['#d8cfba', '#c9c2b4', '#dfe2e0', '#cfc7b6', '#e3dccf', '#b9bab6', '#c7bca4', '#d9d0b8'][idx], .85, stain=.45); inn = ['#cfc3a4', '#4a3527', '#e9eeee', '#999', '#e6dccb', '#8f948f', '#888', '#c9d3c2'][idx]; inn = inn if len(inn) == 7 else '#999999'
    for e in (-1, 1): box(.34, H, .5, e * (WX / 2 - .17), H / 2, -.05, wall)
    box(WX, .62, .5, 0, H - .31, -.05, wall); box(WX, .1, .7, 0, .02, .1, mat('#a39b8c', .7, noise=.5)); OP = WX - .68; HO = H - .62
    if idx in (3, 6):
        m = mat('#8f9a94' if idx == 3 else '#3d6b5c', .5, .35, stain=.55); 
        if idx == 3:
            for i in range(34): box(OP, HO / 34 * .93, .035, 0, HO * (i + .5) / 34, -.2, m, bev=.012)
            box(OP, .22, .22, 0, HO - .1, -.12, mat('#6f7774', .5, .4, stain=.4)); box(OP, .06, .06, 0, .08, -.17, mat('#444a48', .4, .7)); cyl(.03, .12, .5, .1, -.13, mat('#b08a2e', .3, .9), 'x')
        else:
            n = 26
            for i in range(n): box(OP / n * 1.12, HO * .97, .02, -OP / 2 + OP * (i + .5) / n, HO / 2, -.2 + (i % 2) * .05, m, bev=0); 
            for i in range(n // 2): cyl(.012, HO * .96, -OP / 2 + OP * (i + .5) / (n / 2), HO / 2, -.12, mat('#2b4a40', .4, .5))
            for y in (.5, 1.3, 2.1, 2.7): box(OP, .035, .03, 0, y, -.1, mat('#2b4a40', .4, .5))
        for i in range(5): box(.16 + R.random() * .2, .11 + R.random() * .12, .003, -1.8 + R.random() * 3.6, .9 + R.random() * 1.2, -.075, mat(R.choice(['#e8e2cf', '#d9c98a', '#c8d4da']), .9), R.random() * .1, 0)
        cam(WX, H / 2)
    else:
        D = 4.2; im = mat(inn, .8, noise=.25); box(OP, .02, D, 0, .06, -D / 2 - .2, mat(['#b8a98c', '#7b5b42', '#d9dcda', '', '#cbb99a', '#77756f', '', '#c2b49c'][idx] or '#999999', .25)); box(OP, HO, .05, 0, HO / 2, -D - .2, im); [box(.05, HO, D, e * OP / 2, HO / 2, -D / 2 - .2, im) for e in (-1, 1)]; box(OP, .05, D, 0, HO, -D / 2 - .2, mat('#e6e2d8', .9))
        for z in (-1.1, -2.9): box(1.5, .05, .08, 0, HO - .08, z, mat('#fff4dc', .5, 0, 5)); lamp(0, HO - .15, z, 3.6, .8, 95, (1, .93, .8) if idx in (2, 4) else (1, .84, .6))
        if idx == 0:
            shelf(-2.1, -.35, .1, 2.6, -3.7, 7); shelf(.2, 2.15, .1, 2.6, -3.7, 7); shelf(-2.2, -1.2, .1, 2.0, -1.3, 5); box(1.15, .95, .55, 1.45, .55, -.75, mat('#7b5a3e', .5)); shelf(.92, 1.98, .15, .95, -.45, 2); 
            box(.75, 1.95, .6, -.55, 1.05, -2.2, mat('#d6dcde', .3)); box(.62, 1.6, .02, -.55, 1.1, -1.88, mat('#a9c4cc', .1, 0, .12)); [cyl(.03, .2, -.8 + (i % 6) * .1, .5 + (i // 6) * .32, -1.85, mat(R.choice(['#b3271e', '#d88a1d', '#2f7a3c', '#262e63']), .2), v=12) for i in range(24)]
            for i in range(26): box(.16, .26, .05, -1.95 + (i % 13) * .32, 2.62 - (i // 13) * .33, -.55 - (i // 13) * .1, mat(R.choice(['#9c4438', '#c2a052', '#51735a', '#48637f', '#d8d1bf', '#a5684a']), .25), R.random() * .2 - .1, .02)
            for i in range(5): box(.42, .3, .34, -1.9 + i * .46 if i < 3 else -1.7 + (i - 3) * .46, .22 if i < 3 else .53, -.45, mat('#b08d5e', .9), R.random() * .06)
        if idx == 1:
            box(2.0, 1.05, .6, 1.1, .58, -2.4, mat('#5b3a25', .45)); box(2.1, .05, .7, 1.1, 1.12, -2.4, mat('#c9b79a', .25)); shelf(.1, 2.1, 1.4, 2.6, -4.0, 3, '#3c2718', ['#d9d2c2', '#7a5136', '#3a2a20', '#b9925a', '#8aa08a']); box(1.6, .9, .03, -1.2, 2.0, -4.15, mat('#1f2422', .8)); [box(.5 + R.random() * .5, .025, .01, -1.3 + R.random() * .3, 2.3 - i * .11, -4.12, mat('#e6e2d6', .8), 0, 0) for i in range(6)]
            for x in (-1.5, -.3, .9): cyl(.004, .7, x, HO - .35, -1.3, mat('#111111')); ball(.09, x, HO - .75, -1.3, mat('#ffd08a', .4, 0, 9)); cyl(.17, .12, x, HO - .68, -1.3, mat('#22211f', .5), r2=.05)
            for x, z in ((-1.6, -1.2), (-.4, -2.0), (1.4, -1.0)): table(x, z, '#8a5f3e', 0); stool(x - .5, z + .15, '#5a3a26'); stool(x + .5, z + .1, '#5a3a26')
            leafy(-2.1, .6, -.5, .55, 60); cyl(.16, .4, -2.1, .28, -.5, mat('#a8623f', .8), r2=.2); leafy(2.05, .5, -.45, .5, 60); cyl(.15, .36, 2.05, .26, -.45, mat('#8c8f8c', .8), r2=.19)
        if idx == 2:
            c = ['#f2f4f4', '#dfe8ea', '#8fb7c4', '#9cc3a4', '#e9d9a8', '#c9d4e4', '#f2f4f4', '#d99a86']; shelf(-2.15, 0, .9, 2.7, -3.7, 7, '#dfe6e6', c, .1); shelf(.05, 2.15, .9, 2.7, -3.7, 7, '#dfe6e6', c, .1); box(4.2, .95, .55, 0, .55, -1.3, mat('#eef3f2', .2)); shelf(-2.05, 2.05, .2, .92, -1.0, 2, '#eef3f2', c, .1); box(4.25, .03, .6, 0, 1.04, -1.3, mat('#cfe0e2', .05)); box(.55, .55, .05, 0, 2.45, -.6, mat('#1c8a56', .4, 0, 1.6)); [box(a, b, .02, 0, 2.45, -.56, mat('#ffffff', .4, 0, 3), 0, 0) for a, b in ((.36, .11), (.11, .36))]
        if idx == 4:
            for z, y, n in ((-3.6, 1.75, 26), (-2.4, 1.45, 17)):
                cyl(.012, 4 if n > 20 else 2.4, 0 if n > 20 else -.9, y, z, mat('#c9ced2', .2, 1), 'x')
                for i in range(n): x = (-1.95 + i * .15) if n > 20 else (-2.0 + i * .14); box(.05, .75 + R.random() * .25, .42, x, y - .45, z, mat(R.choice(['#d9d3c6', '#31405c', '#8c3a3a', '#1f1f22', '#b79a7a', '#6f7f6a', '#c9a4a0', '#eee9de']), .9), 0, .02)
            for x, c in ((-1.6, '#8c3a3a'), (.55, '#e8e2d4'), (1.55, '#39506e')): cyl(.02, .8, x, .45, -.7, mat('#cccccc', .3, .8)); ball(.19, x, 1.25, -.7, mat(c, .9), (.95, 1.7, .6)); cyl(.24, .5, x, .82, -.7, mat(R.choice(['#26282c', '#c7b594', '#59657a']), .9), r2=.15); cyl(.045, .1, x, 1.6, -.7, mat('#e9dccb', .4)); ball(.1, x, 1.72, -.7, mat('#e9dccb', .35), (.85, 1.15, 1))
            box(.9, 1.7, .04, 1.6, 1.2, -4.0, mat('#d9e2e6', .03, 1))
        if idx == 5:
            for i in range(9): tor(.24, .055, -1.95 + (i % 5) * .5, 2.35 - (i // 5) * .52, -3.95, mat('#1a1a1b', .85))
            box(2.2, 1.0, .03, 1.0, 1.7, -4.1, mat('#6b7a80', .6)); [box(.03, .16 + R.random() * .2, .03, .05 + i * .11, 1.8 + R.random() * .2, -4.05, mat(R.choice(['#b9bec2', '#a32a22', '#d9b52a']), .3, .6)) for i in range(18)]; shelf(-.1, 2.1, .15, 1.15, -3.7, 3, '#8a3026', ['#c22e24', '#e0a92a', '#27567f', '#e8e4d8', '#1f1f1f']); bike(-.9, -1.3, '#7a1520'); bike(1.0, -1.9, '#27456f'); [tor(.27, .06, 1.95, .16 + i * .13, -.55, mat('#1b1b1c', .85), 'y') for i in range(5)]; box(.5, .75, .4, -2.0, .45, -.6, mat('#a8251e', .4)); cyl(.17, .75, -2.0, .98, -.6, mat('#c65a22', .4, .3), 'x')
        if idx == 7:
            m = mat('#cfd4d6', .22, .9); box(1.5, .95, .6, -1.35, .55, -.75, m); box(1.5, .05, .7, -1.35, 1.05, -.75, m); [box(.03, .8, .03, -1.35 + e * .72, 1.45, -.75, m) for e in (-1, 1)]; box(1.5, .6, .02, -1.35, 1.4, -.45, mat('#bcd2d8', .05, trans=.9), 0, 0); cyl(.24, .42, -1.75, 1.28, -.8, m); cyl(.2, .34, -1.2, 1.24, -.8, m); [cyl(.07, .035, -.8, 1.1 + i * .035, -.7, mat('#e9ece8', .25), r2=.09) for i in range(8)]
            for x, z in ((.7, -1.0), (1.7, -1.9), (.3, -2.6), (-1.0, -2.7)): table(x, z); stool(x - .52, z + .1); stool(x + .52, z + .05)
            box(1.7, .8, .04, 1.1, 2.2, -4.1, mat('#f4ead0', .6, 0, .7)); [box(.35 + R.random() * .5, .04, .01, .8 + (i % 2) * .7, 2.48 - (i // 2) * .13, -4.06, mat('#a3241c', .7), 0, 0) for i in range(10)]; cyl(.02, .3, -.2, HO - .2, -2, mat('#777777')); [box(.55, .015, .1, -.2 + a, HO - .36, -2 + b, mat('#d9d4c4', .5), 0, 0) for a, b in ((-.3, 0), (.3, 0))]
        pcam(WX, H / 2)
        S.camera.data.shift_y = (H / 2 - 1.75) / WX
    render(f'shop{idx}d', 1024, 728, True); render(f'shop{idx}n', 512, 364, False)
if kind == 'wall':
    P = [('#dccfae', '#a68f63'), ('#b9d0ca', '#6f9189'), ('#e6d9c6', '#b07d50'), ('#cfd4da', '#7f8b99'), ('#e3c98d', '#a37a35'), ('#c9b2a0', '#84604c'), ('#e0e2dd', '#98a09b'), ('#b7c8da', '#5f7e9c')][idx]; FH = 3.3; HT = FH * 2
    pl, tr = mat(P[0], .9, stain=.55), mat(P[1], .8, stain=.35); wh = mat('#ddd9cd', .5, noise=.3); gl = mat('#26333c', .06, .0); ir = mat('#33383b', .5, .6)
    for f in range(2):
        y0 = f * FH; st = (idx + f) % 4; L = [[(0, 1.55, 3.9, 1.75)], [(-1.25, 1.6, 1.45, 1.6), (1.25, 1.6, 1.45, 1.6)], [(-1.65, 1.6, 1.0, 1.5), (0, 1.6, 1.0, 1.5), (1.65, 1.6, 1.0, 1.5)], [(-.9, 1.2, 1.9, 2.35), (1.65, 1.65, .95, 1.45)]][st]
        xs = sorted(L); cx = -WX / 2
        for x, y, w, h in xs: box(x - w / 2 - cx, FH, .3, (cx + x - w / 2) / 2, y0 + FH / 2, -.15, pl, bev=0); box(w, y - h / 2, .3, x, y0 + (y - h / 2) / 2, -.15, pl, bev=0); box(w, FH - y - h / 2, .3, x, y0 + (FH + y + h / 2) / 2, -.15, pl, bev=0); cx = x + w / 2
        box(WX / 2 - cx, FH, .3, (cx + WX / 2) / 2, y0 + FH / 2, -.15, pl, bev=0)
        box(WX, .2, .22, 0, y0 + FH - .1, .06, tr, bev=.02); box(WX, .07, .3, 0, y0 + FH - .02, .1, tr, bev=.015)
        for x, y, w, h in xs:
            yy = y0 + y; lit = R.random() < .7; box(w + .24, .09, .16, x, yy + h / 2 + .07, .05, wh); box(w + .24, .08, .22, x, yy - h / 2 - .04, .07, wh); [box(.1, h, .1, x + e * (w / 2 + .05), yy, .03, wh) for e in (-1, 1)]
            n = max(2, round(w / .75)); [box(.055, h, .06, x - w / 2 + w * i / n, yy, -.14, wh) for i in range(n + 1)]; [box(w, .055, .06, x, yy + e * (h / 2 - .03), -.14, wh) for e in (-1, 1)]; box(w, .04, .05, x, yy + h * .22, -.14, wh)
            box(w, h, .01, x, yy, -.19, mat('#8fa3ad', .03, trans=.86), 0, 0); box(w + .6, h + .6, .05, x, yy, -1.6, mat('#a8977c', .9)); [box(.05, h + .6, 1.4, x + e * (w / 2 + .25), yy, -.95, mat('#8f8066', .9)) for e in (-1, 1)]; box(w + .5, .05, 1.4, x, yy - h / 2 - .2, -.95, mat('#6b5b48', .8)); box(w + .5, .05, 1.4, x, yy + h / 2 + .25, -.95, mat('#c9c2b2', .9))
            cu = mat(R.choice(['#cdbf9f', '#8d9aa3', '#b98d7a', '#d9d4c8', '#7f8f7a']), .95); k = int(w * .3 / .06)
            for e in ((-1, 1) if R.random() < .6 else (R.choice((-1, 1)),)): [cyl(.035, h * .97, x + e * (w / 2 - .04 - i * .06), yy, -.28 - (i % 2) * .03, cu, v=10) for i in range(max(3, k))]
            if lit: lamp(x, yy + h / 2, -.8, w * .7, .5, 26 * w, R.choice([(1, .78, .5), (1, .82, .56), (.85, .93, 1)]))
            if st in (1, 2): [cyl(.009, h, x - w / 2 + i * .11, yy, .02, ir, v=8) for i in range(int(w / .11) + 1)]; [box(w, .02, .02, x, yy + e * h * .3, .02, ir, 0, 0) for e in (-1, 0, 1)]
        ax, ay = (2.0, .55) if st != 3 else (-2.25, .9); ay += y0; box(.8, .55, .32, ax, ay, .2, mat('#d3d4cf', .5, noise=.4), bev=.02); tor(.2, .012, ax - .1, ay, .37, ir); [tor(.2 - i * .045, .006, ax - .1, ay, .37, ir) for i in range(4)]; cyl(.19, .01, ax - .1, ay, .355, mat('#1d2022', .8), 'z'); [box(.03, .03, .4, ax + e * .3, ay - .3, .15, ir) for e in (-1, 1)]; cyl(.018, 1.2, ax + .3, ay - .8, .03, mat('#c9c6ba', .6))
    cyl(.045, HT, -2.42, HT / 2, .06, mat('#a9a79c', .6, stain=.4)); c = cam(WX, HT / 2); c.data.sensor_fit = 'HORIZONTAL'; render(f'wall{idx}d', 800, 1015, True); render(f'wall{idx}n', 400, 508, False)
if kind == 'gate': # cổng nhà trong hẻm, khung 3,8 x 2,9 m
    W0, H0 = 3.8, 2.9; pl = mat(['#d6cbb2', '#c3cdc8', '#ddcfb8', '#c9c4b8'][idx], .9, stain=.6); ti = mat('#8f7f6c', .5, noise=.5); dk = mat('#2a2622', .9)
    if idx in (0, 2):
        c = '#5f7c8f' if idx == 0 else '#5d7d6b'; m = mat(c, .45, .3, stain=.5); [box(.32, H0, .4, e * (W0 / 2 - .16), H0 / 2, 0, pl) for e in (-1, 1)]; box(W0, .32, .4, 0, H0 - .16, 0, pl); G = W0 - .64; T = H0 - .32; box(G, .04, 3, 0, .02, -1.6, ti); box(G, T, .05, 0, T / 2, -3, mat('#b9aa8c', .9)); [box(.05, T, 3, e * G / 2, T / 2, -1.5, mat('#a89a80', .9)) for e in (-1, 1)]; box(.8, 1.9, .06, .6, .97, -2.95, mat('#6b4630', .5)); box(1.0, .5, .6, -.8, .3, -2.5, mat('#7a5a40', .6)); lamp(0, T - .1, -1.4, 1.5, .5, 26)
        for e in (-1, 1):
            x0 = e * G / 4; w = G / 2 - .03; [box(.05, T - .06, .05, x0 + a * (w / 2 - .025), T / 2, -.02, m) for a in (-1, 1)]; [box(w, .05, .05, x0, y, -.02, m) for y in (.06, 1.02, 1.95, T - .06)]; box(w, .93, .015, x0, .54, -.02, m); [box(.018, .9, .03, x0 - w / 2 + w * (i + .5) / 9, .54, 0, m) for i in range(9)]; n = 9
            for i in range(n): cyl(.011, T - 1.05, x0 - w / 2 + w * (i + .5) / n, (T + .97) / 2, -.02, m, v=8)
            for i in range(4): tor(.075, .009, x0 - w / 2 + w * (i + .5) / 4, 1.5, 0, m)
        box(.09, .14, .05, 0, 1.2, .03, mat('#b9b2a2', .3, .9)); box(.3, .22, .02, -1.72, 1.75, .22, mat('#b03a2c', .5))
    else:
        box(W0, H0, .1, 0, H0 / 2, -.25, dk); d0, dw = -.95, 1.15; X = [(-W0 / 2, d0 - dw / 2), (d0 + dw / 2, W0 / 2)]; box(X[0][1] - X[0][0], H0, .3, sum(X[0]) / 2, H0 / 2, -.05, pl); box(dw, H0 - 2.25, .3, d0, (H0 + 2.25) / 2, -.05, pl)
        x1, x2 = X[1]; wx, ww, wy, wh_ = .85, 1.35, 1.55, 1.15; box(x2 - x1, wy - wh_ / 2, .3, (x1 + x2) / 2, (wy - wh_ / 2) / 2, -.05, pl); t = wy + wh_ / 2; box(x2 - x1, H0 - t, .3, (x1 + x2) / 2, (H0 + t) / 2, -.05, pl); box(wx - ww / 2 - x1, wh_, .3, (x1 + wx - ww / 2) / 2, wy, -.05, pl); box(x2 - wx - ww / 2, wh_, .3, (x2 + wx + ww / 2) / 2, wy, -.05, pl)
        wd = mat('#7a5236' if idx == 1 else '#4f6b72', .5, noise=.4); [box(.52, 2.18, .05, d0 + e * .275, 1.11, -.1, wd, bev=.013) for e in (-1, 1)]; [box(.36, h, .03, d0 + e * .275, y, -.065, wd, bev=.013) for e in (-1, 1) for y, h in ((.45, .6), (1.15, .55), (1.8, .5))]; cyl(.014, .2, d0 - .05, 1.1, -.03, mat('#b9a66a', .3, 1)); fr = mat('#d8d3c6', .5); [box(.06, wh_, .1, wx + e * ww / 2, wy, .06, fr) for e in (-1, 0, 1)]; [box(ww + .1, .06, .12, wx, wy + e * wh_ / 2, .07, fr) for e in (-1, 1)]; box(ww, wh_, .02, wx, wy, -.12, mat('#c9a86a', .9, 0, .5)); [cyl(.03, wh_, wx - ww / 2 + .04 + i * .056, wy, -.09, mat('#c7b48c', .95), v=10) for i in range(24)]; [cyl(.009, wh_, wx - ww / 2 + i * .12, wy, .09, mat('#3a3e40', .5, .6), v=8) for i in range(12)]
        box(W0, .55, .02, 0, .28, .105, ti); box(.32, .42, .12, 1.72, 1.5, .14, mat('#c9ccc8', .5, .2)); cyl(.018, 1.6, 1.72, 2.2, .13, mat('#8d8f8c', .5))
    cam(W0, H0 / 2); render(f'gate{idx}d', 660, 504, True)
if kind == 'leaf':
    S.render.film_transparent = True; tw = mat('#54432f', .9); lm = []
    for c in ('#5c7a2c', '#6f8c38', '#48662a', '#7f9640', '#3c5824'):
        m = mat(c, .42); b = m.node_tree.nodes['Principled BSDF']; b.inputs['Subsurface Weight'].default_value = .0; lm.append(m)
    me = bpy.data.meshes.new('lf'); vs, fs = [], []; n = 9
    for i in range(n): t = i / (n - 1); w = math.sin(t ** .8 * math.pi) * .2 + .002; z = -.25 * t * t; vs += [(-w, t, z + w * .35), (0, t, z), (w, t, z + w * .35)]
    for i in range(n - 1): a = i * 3; fs += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    me.from_pydata(vs, [], fs); [setattr(p, 'use_smooth', True) for p in me.polygons]; ms = []
    for m in lm: q = me.copy(); q.materials.append(m); ms.append(q)
    for b in range(11):
        a = b / 11 * 6.28 + R.random() * .4; L = .55 + R.random() * .4; px, py = 0, 0; pz = 0; d = a
        for i in range(13):
            nx, ny = px + math.cos(d) * L / 13, py + math.sin(d) * L / 13; d += (R.random() - .5) * .35; o = cyl(.008 * (1 - i / 16), L / 13 * 1.2, (px + nx) / 2, (py + ny) / 2, 0, tw, v=6); o.rotation_euler = (0, math.pi / 2 - d, 0); px, py = nx, ny
            for e in range(5):
                o = bpy.data.objects.new('l', R.choice(ms)); s = .13 + R.random() * .08; o.scale = (s, s, s); o.location = (px + (R.random() - .5) * .05, pz + (R.random() - .5) * .3, py + (R.random() - .5) * .05); o.rotation_euler = (math.pi / 2 + (R.random() - .5) * 1.1, -(d - math.pi / 2) + (R.random() - .5) * 2.4, (R.random() - .5) * 1.2); S.collection.objects.link(o)
    s = bpy.data.lights.new('s', 'SUN'); s.energy = 2.2; s.angle = .3; o = bpy.data.objects.new('s', s); o.rotation_euler = (.7, -.5, 0); S.collection.objects.link(o); BG.inputs[1].default_value = .75; cam(2.1, 0); S.render.image_settings.color_mode = 'RGBA'; S.render.resolution_x = S.render.resolution_y = 1024; S.render.filepath = f'{out}/leaf.png'; bpy.ops.render.render(write_still=True)
