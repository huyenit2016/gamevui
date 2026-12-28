# Ảnh giao diện dựng bằng Cycles: chân dung 4 vận động viên (look0-3.webp), ảnh nền menu + ảnh bìa thẻ.   python ui.py looks|hero
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
from studio import player
from PIL import Image
LOOKS = [({'shirt': '#e8313f', 'shorts': '#1b2340'}, False), ({'shirt': '#1e6bff', 'shorts': '#0f172a', 'sole': '#22d3ee', 'frame': '#f59e0b'}, False),
         ({'shirt': '#ec4899', 'shorts': '#3b0764', 'sole': '#f9a8d4', 'frame': '#f472b6', 'hair': '#3a1d12'}, True), ({'shirt': '#10b981', 'shorts': '#f8fafc', 'trim': '#064e3b', 'frame': '#a78bfa'}, True)]
def world(c, k):
    w = bpy.context.scene.world; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = srgb(c); bg.inputs[1].default_value = k
def save(png, webp, q=86): Image.open(png).save(webp, quality=q); print('XUẤT', os.path.basename(webp), os.path.getsize(webp) // 1024, 'KB')
def looks():
    for i, (c, f) in enumerate(LOOKS):
        reset(); world('#8fa4d0', .7); ro, meshes = player(str(i), 'idle', (0, 0, 0), math.radians(18), c, f)
        area((-2, -2.5, 2.6), (0, 0, 1.5), 1.5, 70, '#fff2e2'); area((2.2, 1.2, 2.2), (0, 0, 1.5), 1, 90, c['shirt']); area((2, -2, 1.2), (0, 0, 1.4), 2, 20, '#bcd4ff')
        camera((0, -2.3, 1.66), (0, 0, 1.58), 105); render(TMP + f'/look{i}.png', 256, 256, 32, True); save(TMP + f'/look{i}.png', OUT + f'/look{i}.webp', 88)
def hero():
    s = reset(); world('#101a36', .9)
    import arena
    floor = mat('court', '#0f6f52', .22); box('floor', (0, 0, -.06), (60, 60, .1), mat('outer', '#0d1c33', .3)); box('mat', (0, 0, -.009), (7.6, 15.6, .01), floor); arena.court_lines(mat('line', '#e9efe9', .35))
    a = player('a', 'over0', (.25, .55, .42), math.radians(38), LOOKS[0][0], False); b = player('b', 'fore1', (-1.5, 3.9, 0), math.radians(180 - 14), LOOKS[1][0], False)
    netm = mat('net', '#05070c', 1); tape = mat('tape', '#f4f6fb', .5)
    for i in range(-61, 62): box('nv', (i * .05, 2.2, 1.14), (.004, .004, .76), netm)
    for k in range(16): box('nh', (0, 2.2, .76 + k * .05), (6.1, .004, .004), netm)
    box('tape', (0, 2.2, 1.524), (6.1, .02, .05), tape)
    for x in (-3.08, 3.08): tube('post', [((x, 2.2, 0), .03, .03), ((x, 2.2, 1.56), .028, .028)], mat('pm', '#cfd6e6', .3, .8), 12, 1)
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=OUT + '/shuttle.glb')
    for o in set(bpy.context.scene.objects) - before:
        if o.parent is None: o.scale = (2.4,) * 3; ro = a[0]; pb = ro.pose.bones['handR']; rest = ro.data.bones['handR'].matrix_local; q = ro.matrix_world @ pb.matrix @ rest.inverted() @ V((-1.19, 0, 1.40)); o.location = q + V((-.16, -.12, .16)); o.rotation_mode = 'XYZ'; o.rotation_euler = (math.radians(35), math.radians(-30), 0)
    seat = [mat('sa', '#a3243a', .5), mat('sb', '#1c3f9c', .5)]
    import random; random.seed(3)
    for r in range(5):
        y = 9.4 + r * .8; z = .5 + r * .45; box('tier', (0, y + .4, z / 2), (22, .8, z), mat('tier', '#171e33', .8))
        for i in range(-20, 21):
            if random.random() < .75: m = mat('p%d' % random.randrange(7), ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#e5e7eb', '#a855f7', '#1f2937'][random.randrange(7)], .8); x = i * .5 + random.random() * .1; sphere('pb', (x, y + .3, z + .28), (.17, .12, .28), m, 10, 8); sphere('ph', (x, y + .26, z + .66), .11, mat('ps', '#c98d68', .7), 10, 8)
    for x in (-7, -2.5, 2.5, 7): box('lamp', (x, 8, 6.3), (1.6, .3, .12), mat('lm', '#fff4d8', .5, emit=14))
    area((-4, -3, 5), (.2, .5, 1.6), 2.5, 320, '#fff1e0'); area((4.5, 2.5, 3.5), (.2, .5, 1.8), 1.2, 420, '#38bdf8'); area((-4, 4, 3), (0, 1, 1.2), 1.2, 260, '#ff5a7a'); area((0, 4, 7), (0, 5, 0), 6, 420, '#dbe6ff'); area((0, 6, 5), (0, 10, 1), 5, 160, '#cfe0ff')
    for y, z in ((9, 5.2), (13, 6.1)):
        for i in range(-6, 7): box('tl', (i * 2.1, y, z), (.9, .2, .12), mat('lm2', '#dce8ff', .5, emit=9))
        box('truss', (0, y, z + .22), (30, .12, .12), mat('st', '#3a4568', .4, .8))
    cam = camera((-1.35, -4.9, .92), (-.6, .9, 1.62), 47); cam.data.dof.use_dof = True; cam.data.dof.focus_distance = 5.2; cam.data.dof.aperture_fstop = 1.1
    render(TMP + '/hero.png', 1600, 900, int(os.environ.get('SPP', 64))); save(TMP + '/hero.png', OUT + '/hero.webp', 84)
if __name__ == '__main__': globals()[sys.argv[1]]()
