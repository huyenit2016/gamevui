# Vận động viên (nam/nữ dùng chung khung), áo quần, giày, mặt, 2 kiểu tóc, vợt – gắn trọng số theo khoảng cách tới xương.
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
from rig import BONES, H, B
def segd(p, a, b): d = b - a; t = max(0, min(1, (p - a).dot(d) / d.length_squared)); return (p - a - d * t).length
def weigh(o, bones, sharp=7):
    g = {b: o.vertex_groups.new(name=b) for b in bones}
    for v in o.data.vertices:
        d = sorted((segd(v.co, V(BONES[b][1]), V(BONES[b][2])) + .001, b) for b in bones)[:3]; w = [(1 / x) ** sharp for x, b in d]; t = sum(w)
        for wi, (x, b) in zip(w, d):
            if wi / t > .01: g[b].add([v.index], wi / t, 'REPLACE')
    return o
def make():
    skin = mat('skin', '#e8b08c', .48); shirt = mat('shirt', '#e8313f', .72); trim = mat('trim', '#ffffff', .6); shorts = mat('shorts', '#1b2340', .75); sock = mat('sock', '#f4f4f4', .8); shoe = mat('shoe', '#f7f7fa', .35); sole = mat('sole', '#ffb31a', .4)
    hair = mat('hair', '#1d1411', .42); white = mat('eyew', '#f6f4f2', .25); iris = mat('iris', '#2a1a12', .1); lip = mat('lip', '#b9645c', .45); parts = []
    def add(o, bones, sharp=7): parts.append(weigh(o, bones, sharp)); return o
    # thân: áo (ngực nở, eo gọn) + viền cổ + sọc sườn
    torso = tube('torso', [((0, .005, .99), .128, .092), ((0, .005, 1.07), .118, .083), ((0, 0, 1.17), .128, .088), ((0, -.012, 1.29), .165, .112), ((0, -.008, 1.37), .185, .108), ((0, .005, 1.43), .165, .088), ((0, .008, 1.475), .085, .062), ((0, .006, 1.49), .06, .052)], shirt, 36, 6)
    torso.data.materials.append(trim)
    for f in torso.data.polygons:
        if abs(f.normal.x) > .965 and 1.08 < f.center.z < 1.30: f.material_index = 1
    torso.data.update(); add(torso, ['hips', 'spine', 'chest', 'neck', 'armL', 'armR'], 6)
    add(tube('collar', [((0, .006, 1.478), .064, .056), ((0, .006, 1.497), .054, .048)], trim, 28, 2, False), ['chest', 'neck'])
    add(tube('neck', [((0, .004, 1.45), .052, .05), ((0, -.006, 1.545), .050, .049), ((0, -.008, 1.60), .053, .052)], skin, 20), ['chest', 'neck', 'head'], 6)
    add(tube('hipsw', [((0, .006, .86), .10, .075), ((0, .008, .93), .145, .106), ((0, .006, 1.03), .140, .104), ((0, .005, 1.085), .128, .093)], shorts, 36, 5), ['hips', 'spine'], 8)
    for s, k in ((1, 'L'), (-1, 'R')):
        X = lambda x, y, z: (s * x, y, z)
        add(tube('arm' + k, [(X(.15, .004, 1.40), .06, .06), (X(.20, .002, 1.40), .056, .06), (X(.30, 0, 1.40), .045, .047), (X(.40, 0, 1.40), .035, .036), (X(.455, .004, 1.40), .033, .035), (X(.50, 0, 1.40), .039, .037), (X(.58, 0, 1.40), .034, .03), (X(.69, 0, 1.40), .024, .019), (X(.71, 0, 1.40), .024, .019)], skin, 20), ['chest', 'arm' + k, 'fore' + k, 'hand' + k], 9)
        add(sphere('delt' + k, X(.178, .003, 1.397), (.074, .068, .066), shirt, 24, 16), ['chest', 'arm' + k], 4)
        add(tube('sleeve' + k, [(X(.13, .006, 1.385), .07, .08), (X(.20, .002, 1.402), .068, .072), (X(.29, 0, 1.40), .053, .055), (X(.315, 0, 1.40), .05, .052)], shirt, 24, 5, False), ['chest', 'arm' + k], 6)
        add(tube('cuff' + k, [(X(.308, 0, 1.40), .0525, .0545), (X(.325, 0, 1.40), .0505, .0525)], trim, 24, 2, False), ['arm' + k])
        # bàn tay nắm (lòng + 4 ngón cuộn + ngón cái)
        hp = [sphere('palm' + k, X(.74, 0, 1.40), (.038, .022, .032), skin, 16, 10)]
        for i in range(4): z = 1.428 - i * .019; hp.append(tube('fg%s%d' % (k, i), [(X(.745, -.012, z), .0105, .0105), (X(.778, -.022, z), .0095, .0095), (X(.772, .012, z - .002), .0088, .0088), (X(.752, .016, z - .002), .008, .008)], skin, 8, 4))
        hp.append(tube('th' + k, [(X(.725, -.01, 1.425), .013, .012), (X(.755, -.025, 1.438), .0105, .01), (X(.775, -.02, 1.43), .008, .008)], skin, 8, 4))
        add(join(hp, 'hand' + k + 'm'), ['hand' + k])
        add(tube('leg' + k, [(X(.085, .004, .93), .075, .08), (X(.095, .004, .80), .072, .075), (X(.102, .002, .62), .052, .052), (X(.105, -.006, .50), .045, .047), (X(.105, .012, .43), .05, .056), (X(.105, .012, .34), .048, .05), (X(.105, .004, .2), .030, .032), (X(.105, .002, .10), .029, .031)], skin, 22), ['thigh' + k, 'shin' + k, 'foot' + k], 10)
        add(tube('short' + k, [(X(.072, .006, .99), .082, .092), (X(.09, .006, .87), .095, .098), (X(.100, .004, .72), .078, .08), (X(.102, .003, .66), .072, .072)], shorts, 26, 5, False), ['hips', 'thigh' + k], 7)
        add(tube('stripe' + k, [(X(.172, .006, .93), .008, .016), (X(.176, .004, .80), .008, .016), (X(.169, .003, .665), .007, .014)], trim, 10), ['hips', 'thigh' + k], 7)
        add(tube('sock' + k, [(X(.105, .006, .26), .036, .038), (X(.105, .003, .16), .0325, .0345), (X(.105, .002, .08), .033, .035)], sock, 20, 4, False), ['shin' + k, 'foot' + k], 10)
        sh = tube('shoeu' + k, [(X(.105, .07, .060), .040, .040), (X(.105, .045, .072), .050, .055), (X(.105, -.01, .066), .052, .048), (X(.105, -.09, .050), .052, .034), (X(.105, -.155, .042), .040, .024), (X(.105, -.178, .040), .012, .012)], shoe, 22, 5)
        so = tube('shoes' + k, [(X(.105, .082, .020), .036, .020), (X(.105, .04, .022), .055, .024), (X(.105, -.05, .018), .052, .019), (X(.105, -.12, .020), .058, .020), (X(.105, -.18, .028), .030, .012)], sole, 20, 5)
        sw = tube('swoosh' + k, [(X(.155, .03, .052), .004, .006), (X(.160, -.03, .062), .004, .012), (X(.150, -.11, .050), .003, .004)], sole, 8)
        add(join([sh, so, sw], 'shoe' + k), ['foot' + k])
    # váy xếp ly (nữ), mặc ngoài quần
    sk = tube('skirt', [((0, .006, 1.055), .137, .101), ((0, .007, .99), .160, .120), ((0, .006, .88), .196, .160), ((0, .004, .765), .226, .196)], shorts, 96, 6, False); sk.data.materials.append(trim)
    for v in sk.data.vertices: d = max(0, 1.04 - v.co.z); a = math.atan2(v.co.x, v.co.y); f = 1 + .20 * d * math.sin(a * 22); v.co.x *= f; v.co.y *= f
    for f in sk.data.polygons:
        if f.center.z < .788: f.material_index = 1
    add(sk, ['hips', 'thighL', 'thighR'], 3)
    # đầu: cằm thon, má, hốc mắt
    def face(p, u):
        q = V(p)
        if u.z < 0: q.x *= 1 - .34 * (-u.z) ** 1.6; q.y *= 1 - .08 * (-u.z) if u.y > 0 else 1
        for s in (-1, 1): d = ((u.x - s * .36) ** 2 + (u.z - .05) ** 2); q.y += .012 * math.exp(-d / .025) * (1 if u.y < 0 else 0)
        return q
    hz = 1.675; add(sphere('head', (0, -.012, hz), (.098, .108, .128), skin, 48, 36, face), ['head'])
    for s in (-1, 1):
        add(sphere('eyew%d' % s, (s * .034, -.100, hz + .006), (.0195, .010, .0122), white, 16, 10), ['head']); add(sphere('iris%d' % s, (s * .033, -.1085, hz + .006), (.0098, .0034, .0104), iris, 14, 10), ['head']); add(sphere('glint%d' % s, (s * .033 + .003, -.1112, hz + .0105), .0026, white, 8, 6), ['head'])
        add(tube('lid%d' % s, [((s * .016, -.106, hz + .014), .003, .003), ((s * .034, -.110, hz + .0215), .0042, .0038), ((s * .054, -.099, hz + .012), .002, .002)], hair, 8), ['head'])
        add(tube('brow%d' % s, [((s * .013, -.109, hz + .029), .003, .003), ((s * .036, -.110, hz + .037), .0042, .0042), ((s * .060, -.096, hz + .031), .0018, .0018)], hair, 8), ['head'])
        add(sphere('ear%d' % s, (s * .097, -.002, hz - .004), (.012, .022, .032), skin, 16, 12), ['head'])
    add(tube('nose', [((0, -.108, hz + .012), .006, .005), ((0, -.119, hz - .022), .009, .008), ((0, -.116, hz - .032), .012, .007), ((0, -.104, hz - .037), .006, .004)], skin, 14), ['head'])
    grin = mat('grin', '#fbf7f2', .3)  # miệng cười: hàm răng trắng + hai môi cong
    add(tube('teeth', [((-.026, -.0935, hz - .0525), .002, .002), ((-.013, -.1015, hz - .0585), .003, .0055), ((0, -.1045, hz - .0605), .003, .0065), ((.013, -.1015, hz - .0585), .003, .0055), ((.026, -.0935, hz - .0525), .002, .002)], grin, 10), ['head'])
    add(tube('lipu', [((-.031, -.0915, hz - .0485), .0016, .0016), ((-.014, -.1035, hz - .0535), .0032, .003), ((0, -.1070, hz - .0545), .0034, .0032), ((.014, -.1035, hz - .0535), .0032, .003), ((.031, -.0915, hz - .0485), .0016, .0016)], lip, 10), ['head'])
    add(tube('lipl', [((-.030, -.0915, hz - .0495), .0016, .0016), ((-.014, -.1015, hz - .0640), .0034, .0034), ((0, -.1050, hz - .0685), .0040, .0040), ((.014, -.1015, hz - .0640), .0034, .0034), ((.030, -.0915, hz - .0495), .0016, .0016)], lip, 10), ['head'])
    def cap(p, u):
        q = V(p)
        k = max(0, min(1, (u.y + .42) / .40)); line = .52 - .10 * abs(u.x) - .62 * k - max(0, u.y - .1) * .9  # chân tóc: trán cao, phủ thái dương, ôm gáy
        if u.z < line: q = q * .82
        q *= 1 + .05 * noise.noise(u * 9) + (.035 * math.sin(math.atan2(u.x, u.y + .25) * 38) if u.z > .2 else 0)
        return q
    short = sphere('hair_short', (0, -.006, hz + .006), (.108, .120, .137), hair, 72, 48, cap); add(short, ['head'])
    lc = sphere('hcap', (0, -.006, hz + .006), (.108, .120, .137), hair, 72, 48, cap)
    bun = sphere('hbun', (0, .10, hz + .075), (.042, .04, .042), hair, 24, 16, lambda p, u: V(p) * (1 + .12 * noise.noise(u * 6)))
    tail = tube('htail', [((0, .115, hz + .065), .032, .032), ((0, .165, hz + .02), .042, .038), ((0, .17, hz - .08), .036, .028), ((0, .15, hz - .19), .012, .01)], hair, 20)
    band = tube('hband', [((0, -.006, hz + .057), .1085, .1195), ((0, -.006, hz + .084), .0965, .107)], trim, 40, 2, False)
    add(join([lc, bun, tail], 'hair_long'), ['head']); add(band, ['head'])
    for o in parts:  # đầu to hơn một chút, cổ ngắn lại cho cân đối
        if [g.name for g in o.vertex_groups] == ['head']:
            for v in o.data.vertices: v.co = V((0, -.01, 1.55)) + (v.co - V((0, -.01, 1.55))) * 1.17 - V((0, 0, .030))
    # vợt: cán, thân carbon, khung bầu dục, lưới đan
    grip = mat('grip', '#f2f2f2', .85); frame = mat('frame', '#19d3c5', .25, .6); shaft = mat('shaft', '#20242c', .2, .8); string = mat('string', '#f6ffd0', .4, emit=.15)
    z = 1.40; x0 = -.775; rp = []
    rp.append(tube('grip', [((x0 + .10, 0, z), .017, .017), ((x0 + .06, 0, z), .015, .015), ((x0 - .09, 0, z), .0145, .0145), ((x0 - .10, 0, z), .009, .009)], grip, 10, 2))
    for i in range(9): rp.append(tube('wrap%d' % i, [((x0 + .055 - i * .016, 0, z), .0156, .0156), ((x0 + .048 - i * .016, 0, z - .0), .0156, .0156)], shaft if i % 3 == 0 else grip, 10, 1, False))
    rp.append(tube('shaft', [((x0 - .09, 0, z), .0048, .0048), ((x0 - .285, 0, z), .0046, .0046)], shaft, 8, 1))
    cx = x0 - .415; a, b = .132, .108
    for y in (0,):
        pts = [((cx + a * math.cos(t), 0, z + b * math.sin(t)), .0062, .0062) for t in [i * 2 * math.pi / 48 for i in range(49)]]; rp.append(obj('rim', loft(pts, 8, False), frame))
    rp.append(tube('tj', [((x0 - .275, 0, z), .006, .006), ((x0 - .292, 0, z), .008, .012)], frame, 8, 1))
    for i in range(-6, 7):
        t = i * .0158; h = a * math.sqrt(max(0, 1 - (t / b) ** 2)); rp.append(box('sa%d' % i, (cx, 0, z + t), (2 * h, .0012, .0012), string))
    for i in range(-7, 8):
        t = i * .0164; h = b * math.sqrt(max(0, 1 - (t / a) ** 2)); rp.append(box('sb%d' % i, (cx + t, 0, z), (.0012, .0012, 2 * h), string))
    add(join(rp, 'racket'), ['handR'])
    arm = bpy.data.armatures.new('rig'); ro = bpy.data.objects.new('rig', arm); bpy.context.collection.objects.link(ro); active(ro); bpy.ops.object.mode_set(mode='EDIT')
    for n, (par, h, t) in BONES.items():
        e = arm.edit_bones.new(n); e.head = h; e.tail = t; e.parent = arm.edit_bones[par] if par else None
    bpy.ops.object.mode_set(mode='OBJECT')
    # gộp theo nhóm để ít lượt vẽ: thân (mọi thứ), hai kiểu tóc và băng đầu riêng
    keep = {'hair_short', 'hair_long', 'hband', 'skirt'}; kind = lambda o: 'x' if o.name.split('.')[0] in keep else 'pants' if o.name.startswith(('short', 'stripe')) else 'body'; G = {k: [o for o in parts if kind(o) == k] for k in ('x', 'pants', 'body')}
    meshes = [join(G['body'], 'body'), join(G['pants'], 'pants')] + G['x']  # nam: quần; nữ: váy
    for o in meshes: o.parent = ro; m = o.modifiers.new('arm', 'ARMATURE'); m.object = ro
    return ro, meshes
if __name__ == '__main__':
    s = reset(); ro, meshes = make(); print('tam giác', sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons))
    export([ro] + meshes, 'athlete.glb', export_animations=False, export_skins=True, export_attributes=False)
