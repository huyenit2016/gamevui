# Nhà thi đấu (khán đài, ghế, trụ lưới, ghế trọng tài, giàn đèn), khán giả, quả cầu, và ảnh sàn thi đấu dựng ánh sáng bằng Cycles.
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
def Y(x, y, z): return (x, -z, y)  # toạ độ game (y lên, z dọc sân) → Blender
def gbox(name, x, y, z, w, h, d, m, bev=0): return box(name, Y(x, y, z), (w, d, h), m, bev, seg=1)
def court_lines(m, y=.001):
    L = []; W = .04; X = 3.05; Z = 6.7
    def ln(x0, x1, z0, z1): L.append(gbox('l', (x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, .002, z1 - z0, m))
    for s in (-1, 1): ln(s * X - W / 2, s * X + W / 2, -Z, Z); ln(s * 2.59 - W / 2, s * 2.59 + W / 2, -Z, Z); ln(-X, X, s * Z - W / 2, s * Z + W / 2); ln(-X, X, s * 5.94 - W / 2, s * 5.94 + W / 2); ln(-X, X, s * 1.98 - W / 2, s * 1.98 + W / 2); ln(-W / 2, W / 2, min(s * 1.98, s * Z), max(s * 1.98, s * Z))
    return L
def floor():
    s = reset(); s.view_settings.view_transform = 'Standard'; bg = s.world.node_tree.nodes['Background'] if s.world.use_nodes else None
    if bg: bg.inputs[0].default_value = srgb('#1f4a44'); bg.inputs[1].default_value = .4
    gbox('outer', 0, -.06, 0, 16, .1, 24, mat('outer', '#08435c', 1, Specular_IOR_Level=0)); gbox('mat', 0, -.0495, 0, 7.6, .1, 15.6, mat('mat', '#0f8a60', .34))
    court_lines(mat('line', '#e9efe9', .35))
    for x in (-3.08, 3.08): tube('post', [(Y(x, 0, 0), .03, .03), (Y(x, 1.55, 0), .03, .03)], mat('p', '#222222', .5), 10, 1)
    n = box('netsh', Y(0, 1.14, 0), (6.1, .002, .76), mat('nt', '#101010', 1, Alpha=.35))
    for x in (-3.4, 3.4):
        for z in (-4.6, 0, 4.6): area((x * 1.5, -z, 7), (x * .2, -z, 0), 1.6, 330, '#fff4e4')
    area((0, 0, 9), (0, 0, 0), 9, 260, '#dfe8ff')
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 24; o = bpy.data.objects.new('cam', c); bpy.context.collection.objects.link(o); o.location = (0, 0, 20); o.rotation_euler = (0, 0, 0); s.camera = o
    render(TMP + '/floor.png', 1024, 1536, 24)
    from PIL import Image
    Image.open(TMP + '/floor.png').convert('RGB').save(OUT + '/floor.webp', quality=84); print('XUẤT floor.webp', os.path.getsize(OUT + '/floor.webp') // 1024, 'KB')
def hall():
    reset(); conc = mat('concrete', '#12302b', .9); riser = mat('riser', '#183b35', .85); seatA = mat('seatA', '#14785a', .5); seatB = mat('seatB', '#0f5672', .5); steel = mat('steel', '#59627a', .35, .8); white = mat('paint', '#e8ecf4', .5); lamp = mat('lamp', '#fff1cf', .4, emit=6); wall = mat('wall', '#0a211d', .95); wood = mat('wood', '#8a5a32', .5); dark = mat('dk', '#10131c', .6)
    O = []
    def stand(side, along, dist, n):  # side: trục mặt khán đài ('x' hai bên, 'z' cuối sân)
        for r in range(6):
            y = .5 + r * .45; d = dist + r * .8
            for sg in n:
                if side == 'x': O.append(gbox('tier', sg * (d + .35), y / 2, 0, .82, y, along, riser if r % 2 else conc))
                else: O.append(gbox('tier', 0, y / 2, sg * (d + .35), along, y, .82, riser if r % 2 else conc))
                k = int(along / .62)
                for i in range(k):
                    t = -along / 2 + .31 + i * along / k
                    if abs(t) < .5 or (i % 9) == 8: continue
                    m = seatA if (i // 9 + r // 3) % 2 == 0 else seatB
                    if side == 'x': O.extend([gbox('s', sg * (d + .42), y + .09, t, .36, .09, .46, m), gbox('s', sg * (d + .62), y + .31, t, .07, .40, .46, m)])
                    else: O.extend([gbox('s', t, y + .09, sg * (d + .42), .46, .09, .36, m), gbox('s', t, y + .31, sg * (d + .62), .46, .40, .07, m)])
        for sg in n:
            if side == 'x':
                O.append(gbox('wall', sg * (dist + 5.4), 3.6, 0, .3, 7.2, along + 6, wall)); O.append(tube('rail', [(Y(sg * (dist - .05), 1.02, -along / 2), .025, .025), (Y(sg * (dist - .05), 1.02, along / 2), .025, .025)], steel, 8, 1))
                for i in range(int(along / 1.5) + 1): t = -along / 2 + i * 1.5; O.append(tube('rp', [(Y(sg * (dist - .05), 0, t), .02, .02), (Y(sg * (dist - .05), 1.02, t), .02, .02)], steel, 6, 1))
            else: O.append(gbox('wall', 0, 3.6, sg * (dist + 5.4), along + 8, 7.2, .3, wall))
    stand('x', 17, 6.0, (-1, 1)); stand('z', 12, 10.4, (-1, 1))
    for x in (-3.08, 3.08):
        O.append(tube('post', [(Y(x, 0, 0), .028, .028), (Y(x, 1.56, 0), .026, .026)], steel, 14, 1)); O.append(gbox('pbase', x, .06, 0, .34, .12, .5, dark, .03)); O.append(sphere('pcap', Y(x, 1.57, 0), .04, white, 12, 8))
    # ghế trọng tài
    for dx in (-.3, .3):
        for dz in (-.3, .3): O.append(tube('ul', [(Y(-3.95 + dx * 1.3, 0, dz * 1.3), .025, .025), (Y(-3.95 + dx, 1.35, dz), .022, .022)], white, 8, 1))
    for y in (.35, .7, 1.05): O.append(gbox('step', -4.33, y, 0, .06, .04, .7, white))
    O += [gbox('useat', -3.95, 1.38, 0, .7, .07, .7, wood, .02), gbox('uback', -4.28, 1.75, 0, .07, .65, .66, wood, .02), gbox('udesk', -3.62, 1.7, 0, .28, .04, .6, wood, .01)]
    # băng ghế huấn luyện viên + túi vợt
    for z in (-3.4, 3.4):
        O += [gbox('bench', 4.35, .45, z, .5, .09, 1.5, seatB, .03), gbox('bl', 4.35, .21, z - .65, .4, .42, .07, steel), gbox('bl', 4.35, .21, z + .65, .4, .42, .07, steel)]
        O.append(tube('bag', [(Y(4.3, .14, z + 1.1), .12, .13), (Y(4.3, .15, z + 1.45), .16, .15), (Y(4.3, .13, z + 1.9), .08, .09)], mat('bagm', '#d9482f', .5), 14))
        O.append(tube('bottle', [(Y(4.3, .5, z + .2), .045, .045), (Y(4.3, .72, z + .2), .042, .042), (Y(4.3, .76, z + .2), .02, .02)], mat('water', '#7fd4ff', .1), 12, 2))
    # giàn đèn trần
    for x in (-5, 5):
        O.append(gbox('truss', x, 7.4, 0, .12, .12, 22, steel)); O.append(gbox('truss', x, 6.9, 0, .1, .1, 22, steel))
        for i in range(-10, 11): O.append(gbox('tv', x, 7.15, i * 1.05, .05, .5, .05, steel))
        for z in (-7.5, -2.5, 2.5, 7.5): O += [gbox('lbox', x, 6.72, z, 1.1, .2, .55, dark, .05), gbox('lamp', x, 6.61, z, .96, .03, .42, lamp)]
    for z in (-9, 9): O.append(gbox('beam', 0, 7.4, z, 10, .12, .12, steel))
    by = {}
    for o in O: by.setdefault(o.data.materials[0].name, []).append(o)
    out = [join(v, k) if len(v) > 1 else v[0] for k, v in by.items()]
    print('tam giác nhà', sum(len(p.vertices) - 2 for o in out for p in o.data.polygons)); export(out, 'arena.glb', export_animations=False, export_attributes=False)
def extras():
    reset(); cloth = mat('cloth', '#ffffff', .85); skin = mat('cskin', '#d9a07a', .7); hair = mat('chair', '#221712', .6)
    P = [tube('t', [((0, 0, .42), .14, .11), ((0, .02, .62), .16, .11), ((0, .03, .84), .18, .10), ((0, .03, .92), .07, .06)], cloth, 10, 2)]
    for s in (-1, 1):
        P.append(tube('th', [((s * .08, .02, .46), .075, .075), ((s * .1, -.34, .46), .055, .055)], cloth, 8, 1)); P.append(tube('sh', [((s * .1, -.34, .46), .05, .05), ((s * .1, -.36, .05), .04, .04)], cloth, 8, 1))
        P.append(tube('ar', [((s * .19, .03, .84), .05, .05), ((s * .23, -.05, .62), .04, .04), ((s * .1, -.24, .57), .032, .032)], cloth, 8, 2))
    P += [sphere('h', (0, .01, 1.05), (.1, .11, .12), skin, 12, 8), sphere('hr', (0, .03, 1.085), (.108, .115, .105), hair, 12, 8)]
    o = join(P, 'fan'); export([o], 'fan.glb', export_animations=False, export_attributes=False)
    reset(); cork = mat('cork', '#f3efe2', .7); band = mat('band', '#14b37a', .4); feather = mat('feather', '#ffffff', .75, emit=.25); thread = mat('thread', '#d94040', .6)
    Q = [tube('c', [((0, 0, -.018), .006, .006), ((0, 0, -.012), .0125, .0125), ((0, 0, 0), .0135, .0135), ((0, 0, .004), .0132, .0132)], cork, 24, 4), tube('b', [((0, 0, .003), .0137, .0137), ((0, 0, .010), .0135, .0135)], band, 24, 1)]
    for i in range(16):
        a = i * math.tau / 16; c, s_ = math.cos(a), math.sin(a); base = V((c * .0115, s_ * .0115, .008)); tip = V((c * .031, s_ * .031, .068)); side = V((-s_, c, 0))
        bm = bmesh.new(); mid = base.lerp(tip, .45); pts = [mid - side * .001, mid + side * .001, base.lerp(tip, .75) + side * .0062, tip + side * .0042, tip + (tip - base).normalized() * .006, tip - side * .0042, base.lerp(tip, .75) - side * .0062]
        bm.faces.new([bm.verts.new(p) for p in pts]); Q.append(obj('f', bm, feather, False)); Q.append(tube('q', [(base, .0009, .0009), (tip, .0005, .0005)], cork, 5, 1))
    for z, r in ((.022, .0172), (.035, .022)): Q.append(obj('th', loft([((r * math.cos(t), r * math.sin(t), z), .0008, .0008) for t in [i * math.tau / 32 for i in range(33)]], 4, False), thread))
    o = join(Q, 'shuttle'); export([o], 'shuttle.glb', export_animations=False, export_attributes=False)
if __name__ == '__main__':
    for n in sys.argv[1:] or ['floor', 'hall', 'extras']: globals()[n]()
