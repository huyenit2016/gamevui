// Giải tư thế cho vận động viên (cùng thuật toán với tools/caulong3d/rig.py): tham số trong poses.json → quaternion từng xương.
// Toạ độ mô hình: x = trái nhân vật, y = lên, z = phía trước.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), AX = V(1, 0, 0), AY = V(0, 1, 0), AZ = V(0, 0, 1);
const eul = r => Q().setFromAxisAngle(AY, r[1]).multiply(Q().setFromAxisAngle(AX, r[0])).multiply(Q().setFromAxisAngle(AZ, r[2]));
const frame = (d, pole) => { const x = d.clone().normalize(), z = x.clone().cross(pole).normalize(), y = z.clone().cross(x); return new THREE.Matrix4().makeBasis(x, y, z); };
const toQ = (a, b) => Q().setFromRotationMatrix(a.multiply(b.transpose()));
export const KEYS = ['h', 'hr', 'sr', 'cr', 'nr', 'aR', 'eR', 'rd', 'rn', 'aL', 'eL', 'fL', 'fR'];
export const clonePose = p => Object.fromEntries(KEYS.map(k => [k, p[k].slice()]));
export function mix(a, b, u, out) { for (const k of KEYS) for (let i = 0; i < a[k].length; i++) out[k][i] = a[k][i] + (b[k][i] - a[k][i]) * u; return out; }
const CHAIN = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
export class Rig {
  constructor(root) {
    this.b = {}; root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert();
    root.traverse(o => { if (o.isBone && o.name in CHAIN) { const m = inv.clone().multiply(o.matrixWorld), p = V(0, 0, 0), q = Q(); m.decompose(p, q, V(0, 0, 0)); this.b[o.name] = { o, p, q }; } });
    const ph = this.b.hips.o.parent; const m = inv.clone().multiply(ph.matrixWorld); this.rootQ = Q(); m.decompose(V(0, 0, 0), this.rootQ, V(0, 0, 0)); this.rootInv = m.invert();
  }
  apply(P) {
    const B = this.b, H = k => B[k].p, R = {}, pos = {};
    R.hips = eul(P.hr); pos.hips = V(...P.h); R.spine = R.hips.clone().multiply(eul(P.sr)); R.chest = R.spine.clone().multiply(eul(P.cr)); R.neck = R.chest.clone().multiply(eul(P.nr.map(a => a * .4))); R.head = R.chest.clone().multiply(eul(P.nr));
    const off = (b, par) => H(b).clone().sub(H(par)).applyQuaternion(R[par]).add(pos[par]);
    for (const b of ['spine', 'chest', 'neck', 'head']) pos[b] = off(b, CHAIN[b]);
    const limb = (a, b, c, tgt, pole, rp) => {
      const A = off(a, CHAIN[a]), l1 = H(b).distanceTo(H(a)), l2 = H(c).distanceTo(H(b)), d = tgt.clone().sub(A), D = Math.max(.12, Math.min(d.length(), (l1 + l2) * .995)), u = d.normalize(), T = u.clone().multiplyScalar(D).add(A);
      const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pv = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), E = A.clone().addScaledVector(u, x).addScaledVector(pv, y);
      R[a] = toQ(frame(E.clone().sub(A), pv), frame(H(b).clone().sub(H(a)), rp)); R[b] = toQ(frame(T.clone().sub(E), pv), frame(H(c).clone().sub(H(b)), rp)); pos[a] = A; pos[b] = E; pos[c] = T;
    };
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      limb('arm' + k, 'fore' + k, 'hand' + k, V(...P['a' + k]), V(...P['e' + k]), V(0, 0, -1)); const f = P['f' + k];
      limb('thigh' + k, 'shin' + k, 'foot' + k, V(f[0], f[1] + .09, f[2]), V(s * .12, 0, 1).applyQuaternion(eul([0, f[4], 0])), V(0, 0, 1)); R['foot' + k] = eul([f[3], f[4], 0]);
    }
    R.handR = toQ(frame(V(...P.rd), V(...P.rn)), frame(V(-1, 0, 0), V(0, 0, 1))); R.handL = R.foreL.clone().multiply(eul([0, .15, 0]));
    const W = {};
    for (const n in CHAIN) { const bone = B[n]; if (!bone) continue; W[n] = R[n].clone().multiply(bone.q); const pq = CHAIN[n] ? W[CHAIN[n]] : this.rootQ; bone.o.quaternion.copy(pq).invert().multiply(W[n]); }
    B.hips.o.position.copy(pos.hips).applyMatrix4(this.rootInv);
  }
}
