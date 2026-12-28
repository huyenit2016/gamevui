# Ảnh giao diện dựng bằng Cycles: chân dung 4 vận động viên (look0-3.webp), ảnh nền menu + ảnh bìa thẻ.   python ui.py looks|hero
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
from studio import player
from PIL import Image
LOOKS = [({'shirt': '#d8232f', 'frame': '#19d3c5'}, 0), ({'shirt': '#2563c9', 'frame': '#f59e0b'}, 0), ({'shirt': '#d9568f', 'frame': '#f472b6'}, 1), ({'shirt': '#12936a', 'frame': '#a78bfa'}, 1)]
def world(c, k):
    w = bpy.context.scene.world; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = srgb(c); bg.inputs[1].default_value = k
def save(png, webp, q=86): Image.open(png).save(webp, quality=q); print('XUẤT', os.path.basename(webp), os.path.getsize(webp) // 1024, 'KB')
def lights(c, k=1):
    bpy.context.scene.view_settings.view_transform = 'Standard'; bpy.context.scene.view_settings.exposure = -.35
    area((-2.4, -3, 3), (0, 0, 1.4), 1.6, 190 * k, '#fff1de'); area((2.6, 1.8, 2.4), (0, 0, 1.4), .9, 260 * k, '#fff3c4'); area((-2.6, 2, 1.8), (0, 0, 1.2), .9, 170 * k, c); area((2.2, -3, .8), (0, 0, 1), 2, 40 * k, '#bfe8d8')
def grade(im, k): # bù sáng + khử ám xanh lên da
    r, g, b, a = im.split(); f = lambda c, m: c.point(lambda v: int(255 * min(1, (1 - (1 - min(1, v / 255 * m)) ** 1.12)))); return Image.merge('RGBA', (f(r, 1.20 * k), f(g, 1.06 * k), f(b, 1.12 * k), a))
def regrade(): # xuất lại webp từ ảnh PNG đã dựng
    for i in range(4):
        grade(Image.open(TMP + f'/look{i}.png'), 1.12).save(OUT + f'/look{i}.webp', quality=88); im = Image.open(TMP + f'/full{i}.png'); b = im.getbbox(); grade(im.crop((b[0], 0, b[2], int(im.height * .985))), 1.04).save(OUT + f'/full{i}.webp', quality=86)
def looks():
    for i, (c, f) in enumerate(LOOKS):
        reset(); world('#8fb4a8', .55); player(i, 'idle', (0, 0, 0), math.radians((24, -22, 20, -24)[i]), c['frame']); lights(c['shirt'], .55)
        z = (1.60, 1.62, 1.51, 1.50)[i]; camera((-.12, -2.3, z + .02), (.005, .02, z), 150); render(TMP + f'/look{i}.png', 320, 320, 40, True); grade(Image.open(TMP + f'/look{i}.png'), 1.12).save(OUT + f'/look{i}.webp', quality=88)
RES = int(os.environ.get('RES', 1200)); FULL = [('over0', 38, 0), ('fore0', -20, 0), ('serve0', 24, 0), ('ready', -30, 0)]
def full():
    """4 vận động viên toàn thân, nền trong suốt (menu, giới thiệu trận, màn kết thúc)"""
    for i in ([int(sys.argv[2])] if len(sys.argv) > 2 else range(4)):
        c, f = LOOKS[i]; po, yaw, z = FULL[i]; reset(); world('#7fa99c', .5); player(i, po, (0, 0, z), math.radians(yaw), c['frame']); lights(c['shirt'])
        camera((-.5, -6.2, .8), (0, 0, 1.12), 92); render(TMP + f'/full{i}.png', RES, RES, int(os.environ.get('SPP', 48)), True)
        im = Image.open(TMP + f'/full{i}.png'); b = im.getbbox(); im = im.crop((b[0], 0, b[2], int(RES * .985))); grade(im, 1.04).save(OUT + f'/full{i}.webp', quality=86); print('XUẤT full', i, im.size, os.path.getsize(OUT + f'/full{i}.webp') // 1024, 'KB')
def props():
    """quả cầu + cúp vàng, nền trong suốt"""
    reset(); world('#cfe6dc', .8); before = set(bpy.context.scene.objects); bpy.ops.import_scene.gltf(filepath=OUT + '/shuttle.glb')
    for o in set(bpy.context.scene.objects) - before:
        if o.parent is None: o.scale = (13.5,) * 3; o.rotation_mode = 'XYZ'; o.rotation_euler = (math.radians(38), math.radians(-32), 0); o.location = (-.06, .25, -.26)
    area((-3, -3, 3), (0, 0, 0), 1.5, 160, '#fff3df'); area((3, 1, 1), (0, 0, 0), 1, 140, '#8ff0cf'); camera((0, -5, 0), (0, 0, 0), 92); render(TMP + '/shuttle.png', 420, 420, 40, True); im = Image.open(TMP + '/shuttle.png'); im.crop(im.getbbox()).save(OUT + '/shuttle.webp', quality=88)
    reset(); world('#ffe9b8', .55); g = mat('gold', '#ffc02e', .16, 1); base = mat('base', '#0b2a22', .3); P = V
    tube('cup', [((0, 0, .02), .10, .10), ((0, 0, .06), .30, .30), ((0, 0, .25), .43, .43), ((0, 0, .55), .47, .47), ((0, 0, .80), .50, .50), ((0, 0, .84), .53, .53), ((0, 0, .86), .50, .50), ((0, 0, .80), .46, .46), ((0, 0, .45), .40, .40), ((0, 0, .16), .06, .06)], g, 64, 8)
    tube('stem', [((0, 0, -.42), .30, .30), ((0, 0, -.36), .27, .27), ((0, 0, -.28), .09, .09), ((0, 0, -.14), .075, .075), ((0, 0, -.10), .13, .13), ((0, 0, -.06), .075, .075), ((0, 0, .06), .12, .12)], g, 48, 6)
    for s in (-1, 1): tube('h', [((s * .47, 0, .70), .035, .035), ((s * .68, 0, .76), .035, .035), ((s * .78, 0, .56), .035, .035), ((s * .66, 0, .30), .035, .035), ((s * .40, 0, .20), .035, .035)], g, 16, 8)
    box('b1', (0, 0, -.52), (.78, .78, .2), base, .03); box('b2', (0, 0, -.67), (.95, .95, .12), base, .03); box('pl', (0, -.395, -.52), (.4, .01, .1), g, .004)
    area((-3, -3, 3), (0, 0, .2), 2, 420, '#fff6e0'); area((3.5, -1, 1), (0, 0, .2), 1, 300, '#ffffff'); area((0, 3, 2), (0, 0, .3), 1.5, 300, '#ffd27a'); area((0, -4, -1), (0, 0, 0), 3, 60, '#7fe0b8')
    camera((0, -6, 1.1), (0, 0, .09), 100); render(TMP + '/cup.png', 420, 420, 56, True); im = Image.open(TMP + '/cup.png'); im.crop(im.getbbox()).save(OUT + '/cup.webp', quality=90)
def hero():
    """nhà thi đấu trống, sâu trường ảnh nông: nền cho mọi màn hình"""
    reset(); world('#0c2a24', .7); bpy.context.scene.view_settings.look = 'AgX - Punchy'
    import arena, random; random.seed(3)
    box('floor', (0, 0, -.06), (60, 60, .1), mat('outer', '#0a3f4f', .22)); box('mat', (0, 0, -.009), (7.6, 15.6, .01), mat('court', '#0d8a62', .20)); arena.court_lines(mat('line', '#f3f7ee', .35))
    netm = mat('net', '#05070c', 1); tape = mat('tape', '#f4f6fb', .5)
    for i in range(-61, 62): box('nv', (i * .05, 0, 1.14), (.004, .004, .76), netm)
    for k in range(16): box('nh', (0, 0, .76 + k * .05), (6.1, .004, .004), netm)
    box('tape', (0, 0, 1.524), (6.1, .02, .06), tape)
    for x in (-3.08, 3.08): tube('post', [((x, 0, 0), .03, .03), ((x, 0, 1.56), .028, .028)], mat('pm', '#cfd6e6', .3, .8), 12, 1)
    P = ['#e9f1e6', '#f2c230', '#0f8f68', '#0c5a78', '#e2553f', '#12352d', '#1a5f4c']
    for r in range(7):
        y = 9.6 + r * .8; z = .5 + r * .5; box('tier', (0, y + .4, z / 2), (30, .8, z), mat('tier', '#0b2722', .8))
        for i in range(-28, 29):
            if random.random() < .8: k = random.randrange(7); x = i * .5 + random.random() * .12; sphere('pb', (x, y + .3, z + .28), (.17, .12, .28), mat('p%d' % k, P[k], .8), 10, 8); sphere('ph', (x, y + .26, z + .68), .115, mat('ps', '#c98d68', .7), 10, 8)
    box('led', (0, 9.45, .32), (30, .06, .5), mat('led', '#ffc928', .5, emit=1.6))
    for y, z in ((4, 6.6), (8, 6.4), (13, 6.9)):
        for i in range(-5, 6): box('tl', (i * 2.3, y, z), (1.3, .35, .1), mat('lm2', '#f4fff2', .5, emit=26))
        box('truss', (0, y, z + .25), (34, .12, .12), mat('st', '#2c4a42', .4, .8))
    for x in (-2.4, 2.4): area((x, -1.5, 7), (x * .4, .5, 0), 1.2, 900, '#fff6e2'); area((x, 5, 7), (x * .4, 4, 0), 1.2, 700, '#e8fff4')
    area((0, 6, 6.5), (0, 11, 1.5), 6, 420, '#d8fff0')
    cam = camera((-1.1, -8.6, 1.15), (.1, 3, 1.85), 31); cam.data.dof.use_dof = True; cam.data.dof.focus_distance = 5.4; cam.data.dof.aperture_fstop = .35
    render(TMP + '/hero.png', 1600, 900, int(os.environ.get('SPP', 48))); save(TMP + '/hero.png', OUT + '/hero.webp', 82)
if __name__ == '__main__': globals()[sys.argv[1]]()
