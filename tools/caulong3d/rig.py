# Bộ xương + giải tư thế (cùng thuật toán với games/caulong3d/js/rig.js). Toạ độ tư thế: x = trái nhân vật, y = lên, z = phía trước.
import math, json, os
from mathutils import Vector as V, Quaternion as Q, Matrix
BONES = { # tên: (cha, đầu xương, cuối xương) – hệ Blender (z lên, mặt nhìn -y)
 'hips': (None, (0, 0, .95), (0, 0, 1.06)), 'spine': ('hips', (0, 0, 1.06), (0, 0, 1.22)), 'chest': ('spine', (0, 0, 1.22), (0, 0, 1.45)), 'neck': ('chest', (0, 0, 1.45), (0, -.01, 1.54)), 'head': ('neck', (0, -.01, 1.54), (0, -.01, 1.82)),
 'armL': ('chest', (.185, 0, 1.40), (.455, 0, 1.40)), 'foreL': ('armL', (.455, 0, 1.40), (.70, 0, 1.40)), 'handL': ('foreL', (.70, 0, 1.40), (.80, 0, 1.40)),
 'armR': ('chest', (-.185, 0, 1.40), (-.455, 0, 1.40)), 'foreR': ('armR', (-.455, 0, 1.40), (-.70, 0, 1.40)), 'handR': ('foreR', (-.70, 0, 1.40), (-.80, 0, 1.40)),
 'thighL': ('hips', (.095, 0, .92), (.105, 0, .50)), 'shinL': ('thighL', (.105, 0, .50), (.105, 0, .09)), 'footL': ('shinL', (.105, 0, .09), (.105, -.15, .03)),
 'thighR': ('hips', (-.095, 0, .92), (-.105, 0, .50)), 'shinR': ('thighR', (-.105, 0, .50), (-.105, 0, .09)), 'footR': ('shinR', (-.105, 0, .09), (-.105, -.15, .03)) }
B = lambda p: V((p[0], -p[2], p[1]))   # tư thế → Blender
H = {k: V(v[1]) for k, v in BONES.items()}
def eul(r): # (x cúi, y xoay, z nghiêng) theo hệ tư thế, thứ tự YXZ
    return Q(B((0, 1, 0)), r[1]) @ Q(B((1, 0, 0)), r[0]) @ Q(B((0, 0, 1)), r[2])
def frame(d, pole): x = d.normalized(); z = x.cross(pole).normalized(); y = z.cross(x); return Matrix((x, y, z)).transposed()
def solve(P, reach=.995):
    """P: dict tham số tư thế → {xương: (quaternion xoay thế giới so với tư thế gốc)}, vị trí hông"""
    R = {}; pos = {}; R['hips'] = eul(P['hr']); pos['hips'] = B(P['h']); R['spine'] = R['hips'] @ eul(P['sr']); R['chest'] = R['spine'] @ eul(P['cr']); R['neck'] = R['chest'] @ eul([a * .4 for a in P['nr']]); R['head'] = R['chest'] @ eul(P['nr'])
    for b in ('spine', 'chest', 'neck', 'head'): p = BONES[b][0]; pos[b] = pos[p] + R[p] @ (H[b] - H[p])
    def limb(a, b, c, tgt, pole, rp):
        par = BONES[a][0]; A = pos[par] + R[par] @ (H[a] - H[par]); l1 = (H[b] - H[a]).length; l2 = (H[c] - H[b]).length; d = tgt - A; D = max(.12, min(d.length, (l1 + l2) * reach)); u = d.normalized(); T = A + u * D
        x = (l1 * l1 - l2 * l2 + D * D) / (2 * D); y = math.sqrt(max(0, l1 * l1 - x * x)); pv = (pole - u * pole.dot(u)).normalized(); E = A + u * x + pv * y
        R[a] = (frame(E - A, pv) @ frame(H[b] - H[a], rp).transposed()).to_quaternion(); R[b] = (frame(T - E, pv) @ frame(H[c] - H[b], rp).transposed()).to_quaternion(); pos[a] = A; pos[b] = E; pos[c] = T
    base = B((0, 0, 0))
    for s, k in ((1, 'L'), (-1, 'R')):
        limb('arm' + k, 'fore' + k, 'hand' + k, B(P['a' + k]), B(P['e' + k]), B((0, 0, -1))); limb('thigh' + k, 'shin' + k, 'foot' + k, B(P['f' + k][:3]) + V((0, 0, .09)), eul((0, P['f' + k][4], 0)) @ B((s * .12, 0, 1)), B((0, 0, 1))); R['foot' + k] = eul((P['f' + k][3], P['f' + k][4], 0))
    # bàn tay phải: trục vợt = trục xương; n = pháp tuyến mặt vợt
    d = B(P['rd']).normalized(); n = B(P['rn']); R['handR'] = (frame(d, n) @ frame(H['handR'] - V((-.6, 0, 1.4)) - V((0, 0, 0)), B((0, 0, 1))).transposed()).to_quaternion(); R['handL'] = R['foreL'] @ eul((0, .15, 0))
    return R, pos
POSES = json.load(open(os.path.join(os.path.dirname(__file__), '../../games/caulong3d/js/poses.json')))
def pose(name): p = dict(POSES['ready']); p.update(POSES[name]); return p
def apply(arm, P, loc=(0, 0, 0), yaw=0):
    R, pos = solve(P); import bpy
    W = Matrix.Translation(V(loc)) @ Matrix.Rotation(yaw, 4, 'Z'); arm.matrix_world = W; M = {}
    for b, (par, h, t) in BONES.items():
        pb = arm.pose.bones[b]; pb.rotation_mode = 'QUATERNION'; rest = arm.data.bones[b].matrix_local; M[b] = Matrix.Translation(pos[b]) @ (R[b].to_matrix().to_4x4()) @ Matrix.Translation(-H[b]) @ rest
        L = (arm.data.bones[par].matrix_local.inverted() @ rest).inverted() @ M[par].inverted() @ M[b] if par else rest.inverted() @ M[b]
        pb.matrix_basis = L
    bpy.context.view_layer.update()
