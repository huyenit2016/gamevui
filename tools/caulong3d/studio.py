# Chụp thử / chụp ảnh giao diện: dựng vận động viên theo tư thế trong studio Cycles.  python studio.py test <ra.png> tư_thế...
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
import athlete, rig
def recolor(ro, meshes, tag, colors, female=False):
    for o in meshes:
        for i, m in enumerate(o.data.materials):
            base = m.name.split('.')[0]
            if base in colors:
                n = mat(base + '.' + tag, colors[base], m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value); o.data.materials[i] = n
        o.hide_render = (o.name.startswith('hair_short') and female) or ((o.name.startswith('hair_long') or o.name.startswith('hband')) and not female)
def player(tag, pose, loc, yaw, colors, female=False):
    ro, meshes = athlete.make(); recolor(ro, meshes, tag, colors, female); rig.apply(ro, rig.pose(pose), loc, yaw)
    for o in [ro] + meshes: o.name = o.name + '_' + tag
    return ro, meshes
if __name__ == '__main__' and sys.argv[1] == 'test':
    s = reset(); poses = sys.argv[3:]; s.world.use_nodes = True; bg = s.world.node_tree.nodes['Background']; bg.inputs[0].default_value = srgb('#56688c'); bg.inputs[1].default_value = .9
    n = len(poses)
    for i, p in enumerate(poses): player(str(i), p, ((i - (n - 1) / 2) * 1.7, 0, 0), math.radians(20), {}, i % 2 == 1)
    box('floor', (0, 0, -.05), (20, 20, .1), mat('fl', '#2a7f5f', .5))
    area((-3, -4, 4), (0, 0, 1), 3, 250); area((4, -2, 2), (0, 0, 1), 2, 90, '#bcd4ff'); area((0, 3, 3.5), (0, 0, 1), 2, 200, '#ffd9b0')
    camera((0, -3.6 - n * 1.45, 1.35), (0, 0, 1.0), 55); render(sys.argv[2], 360 * n, 620, 24)
