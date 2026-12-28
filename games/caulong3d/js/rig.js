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
// Khớp của khung chuẩn (tư thế chữ T) mà poses.json được soạn theo
const H0 = { hips: [0, .95, 0], spine: [0, 1.06, 0], chest: [0, 1.22, 0], neck: [0, 1.45, 0], head: [0, 1.54, .01] };
for (const [s, k] of [[1, 'L'], [-1, 'R']]) Object.assign(H0, { ['arm' + k]: [s * .185, 1.4, 0], ['fore' + k]: [s * .455, 1.4, 0], ['hand' + k]: [s * .7, 1.4, 0], ['thigh' + k]: [s * .095, .92, 0], ['shin' + k]: [s * .105, .5, 0], ['foot' + k]: [s * .105, .09, 0] });
for (const k in H0) H0[k] = V(...H0[k]);
const ORDER = Object.keys(CHAIN), BK = V(0, 0, -1), FW = V(0, 0, 1);
export class Rig { // mỗi người một khung xương riêng (tư thế gốc chữ A, tỉ lệ khác nhau): giải tư thế trên khung chuẩn rồi chuyển sang
  constructor(root) {
    this.b = {}; root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert();
    root.traverse(o => { if (o.isBone) { const m = inv.clone().multiply(o.matrixWorld), p = V(0, 0, 0), q = Q(); m.decompose(p, q, V(0, 0, 0)); this.b[o.name] = { o, p, q }; } });
    const m = inv.clone().multiply(this.b.hips.o.parent.matrixWorld); this.rootQ = Q(); m.decompose(V(0, 0, 0), this.rootQ, V(0, 0, 0)); this.rootInv = m.invert();
    const al = (a, b, pole) => toQ(frame(H0[b].clone().sub(H0[a]), pole), frame(this.b[b].p.clone().sub(this.b[a].p), pole)); this.al = {};
    for (const k of 'LR') Object.assign(this.al, { ['arm' + k]: al('arm' + k, 'fore' + k, BK), ['fore' + k]: al('fore' + k, 'hand' + k, BK), ['thigh' + k]: al('thigh' + k, 'shin' + k, FW), ['shin' + k]: al('shin' + k, 'foot' + k, FW) });
    this.foreD = this.b.handR.p.clone().sub(this.b.foreR.p); const hd = V(0, 1, 0).applyQuaternion(this.b.handR.q); this.handM = frame(hd, FW).transpose(); // trục y của xương Blender = hướng bàn tay
    this.grip = this.b.grip.o; this.gripQ = frame(V(-1, 0, 0), FW).transpose();
  }
  apply(P) {
    const B = this.b, H = k => H0[k], R = {}, pos = {};
    R.hips = eul(P.hr); pos.hips = V(...P.h); R.spine = R.hips.clone().multiply(eul(P.sr)); R.chest = R.spine.clone().multiply(eul(P.cr)); R.neck = R.chest.clone().multiply(eul(P.nr.map(a => a * .4))); R.head = R.chest.clone().multiply(eul(P.nr));
    const off = (b, par) => H(b).clone().sub(H(par)).applyQuaternion(R[par]).add(pos[par]);
    for (const b of ['spine', 'chest', 'neck', 'head']) pos[b] = off(b, CHAIN[b]);
    const limb = (a, b, c, tgt, pole, rp) => {
      const A = off(a, CHAIN[a]), l1 = H(b).distanceTo(H(a)), l2 = H(c).distanceTo(H(b)), d = tgt.clone().sub(A), D = Math.max(.12, Math.min(d.length(), (l1 + l2) * .995)), u = d.normalize(), T = u.clone().multiplyScalar(D).add(A);
      const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), pv = pole.clone().addScaledVector(u, -pole.dot(u)).normalize(), E = A.clone().addScaledVector(u, x).addScaledVector(pv, y);
      R[a] = toQ(frame(E.clone().sub(A), pv), frame(H(b).clone().sub(H(a)), rp)).multiply(this.al[a]); R[b] = toQ(frame(T.clone().sub(E), pv), frame(H(c).clone().sub(H(b)), rp)).multiply(this.al[b]); pos[a] = A; pos[b] = E; pos[c] = T;
    };
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      limb('arm' + k, 'fore' + k, 'hand' + k, V(...P['a' + k]), V(...P['e' + k]), BK); const f = P['f' + k];
      limb('thigh' + k, 'shin' + k, 'foot' + k, V(f[0], f[1] + .09, f[2]), V(s * .12, 0, 1).applyQuaternion(eul([0, f[4], 0])), FW); R['foot' + k] = eul([f[3], f[4], 0]);
    }
    // tay phải: bàn tay đi theo cẳng tay, cán vợt nằm ngang lòng nắm tay
    const rd = V(...P.rd).normalize(), rn = V(...P.rn).normalize(), f = this.foreD.clone().applyQuaternion(R.foreR).normalize(), u = f.clone().addScaledVector(rd, -f.dot(rd)).addScaledVector(rd.clone().cross(rn), .12).normalize(), h = u.multiplyScalar(.9).addScaledVector(rd, .42).addScaledVector(f, .55).normalize();
    R.handR = Q().setFromRotationMatrix(frame(h, rd).multiply(this.handM)); R.handL = R.foreL.clone(); const gq = Q().setFromRotationMatrix(frame(rd, rn).multiply(this.gripQ));
    const W = {}, at = { hips: pos.hips.clone() };
    for (const n of ORDER) { const par = CHAIN[n], bone = B[n]; if (par) at[n] = bone.p.clone().sub(B[par].p).applyQuaternion(R[par]).add(at[par]); W[n] = R[n].clone().multiply(bone.q); bone.o.quaternion.copy(par ? W[par] : this.rootQ).invert().multiply(W[n]); }
    this.grip.quaternion.copy(W.handR).invert().multiply(gq); // xương "grip" mang hướng tuyệt đối của vợt
    let sw = 0, dy = 0; for (const k of 'LR') { const n = 'foot' + k, w = Math.exp(-30 * pos[n].y); sw += w; dy += w * (pos[n].y - .09 + B[n].p.y - at[n].y); } // chân trụ chạm đất dù chân dài ngắn khác nhau
    pos.hips.y += dy / sw; B.hips.o.position.copy(pos.hips).applyMatrix4(this.rootInv);
  }
}
