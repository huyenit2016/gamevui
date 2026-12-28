# Chụp thử vận động viên theo tư thế trong studio Cycles.  python studio.py <ra.png> <mẫu>:<tư_thế>:<góc> ...
import sys; sys.path.insert(0, __file__.rsplit('/', 1)[0])
from kit import *
import people, rig
def player(i, pose, loc, yaw, frame='#19d3c5'):
    ro, ps = people.cached(i); W = rig.apply2(ro, rig.pose(pose), loc, yaw); r = people.racket(); r.data = r.data.copy(); r.matrix_world = W
    for k, m in enumerate(r.data.materials):
        if m.name.startswith('frame'): n = m.copy(); n.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = srgb(frame); r.data.materials[k] = n
    return ro, ps + [r]
if __name__ == '__main__':
    s = reset(); s.world.use_nodes = True; bg = s.world.node_tree.nodes['Background']; bg.inputs[0].default_value = srgb('#56688c'); bg.inputs[1].default_value = .9; A = [a.split(':') for a in sys.argv[2:]]; n = len(A)
    for k, (i, p, y) in enumerate(A): player(int(i), p, ((k - (n - 1) / 2) * 1.6, 0, 0), math.radians(float(y)))
    box('floor', (0, 0, -.05), (20, 20, .1), mat('fl', '#2a7f5f', .5)); area((-3, -4, 4), (0, 0, 1), 3, 300, '#fff4e6'); area((4, -2, 2), (0, 0, 1), 2, 110, '#e6efff'); area((0, 3, 3.5), (0, 0, 1), 2, 220, '#ffe9cf')
    if os.environ.get('CAM'): c = [float(x) for x in os.environ['CAM'].split(',')]; camera(c[:3], c[3:6], c[6]); render(sys.argv[1], 700, 700, 16); sys.exit()
    camera((0, -3.6 - n * 1.35, 1.3), (0, 0, 1.05), 55); render(sys.argv[1], 380 * n, 680, 14)
