// Nhân vật tu tiên: model 3DLabTools đã gắn xương (assets/*.glb, tạo bằng tools/tutien/rig.py), chuyển động bằng bộ tư thế chung của games/nguoi.
import { THREE, lerp, smooth, clamp } from '../../xeomsaigon/js/kit.js';
import { makePerson, POSES } from '../../nguoi/nguoi.js';
import { clonePose } from '../../caulong3d/js/rig.js';
import { wm } from './world.js';
const P = o => Object.assign(clonePose(POSES.stand), o);
Object.assign(POSES, {
  calm: P({ aR: [-.1, 1.04, .2], eR: [-.9, -.4, -.1], rd: [1, 0, .1], aL: [.1, 1.02, .2], eL: [.9, -.4, -.1] }),
  sit: P({ h: [0, .2, 0], sr: [.03, 0, 0], aR: [-.27, .36, .3], eR: [-1, -.2, -.3], rd: [0, 1, .4], aL: [.27, .36, .3], eL: [1, -.2, -.3], fL: [-.13, .03, .33, 0, 1.25], fR: [.13, .07, .26, 0, -1.25] }),
  ride: P({ h: [0, .9, 0], hr: [0, -.42, 0], sr: [.04, .2, 0], nr: [0, .22, 0], aR: [-.1, .98, -.24], eR: [-1, -.1, -.4], aL: [.16, .98, -.22], eL: [1, -.1, -.4], rd: [1, 0, 0], fL: [.03, 0, .2, 0, -.3], fR: [-.05, 0, -.17, 0, -.8] }),
  fan: P({ sr: [.12, 0, 0], aR: [-.2, 1.12, .46], eR: [-.8, -1, -.2], rd: [.3, .8, .4], aL: [.2, 1, .28], eL: [1, -.6, -.2] }),
  ward: P({ h: [0, .9, 0], fL: [.2, 0, .18, 0, .2], fR: [-.2, 0, -.16, 0, -.4], aR: [-.12, 1.62, .42], eR: [-1, -.5, 0], rd: [0, 1, 0], aL: [.14, 1.5, .44], eL: [1, -.5, 0], nr: [-.22, 0, 0] }),
  // kiếm chiêu: thế thủ, vung phải sang trái, trả về phải, giơ cao, bổ xuống, lướt né
  guard: P({ h: [0, .88, 0], fL: [.16, 0, .2, 0, .15], fR: [-.2, 0, -.18, 0, -.5], aR: [-.26, 1.08, .34], eR: [-.9, -.8, -.2], rd: [.25, .75, .6], aL: [.3, 1.02, .2], eL: [1, -.5, -.3] }),
  sa: P({ h: [-.05, .84, -.06], fL: [.16, 0, .26, 0, .1], fR: [-.22, 0, -.26, 0, -.6], sr: [.02, -.5, 0], nr: [0, .4, 0], aR: [-.5, 1.42, -.12], eR: [-1, -.1, -.6], rd: [-.5, .55, -.7], aL: [.22, 1.2, .4], eL: [1, -.5, 0] }),
  sb: P({ h: [.04, .8, .12], fL: [.18, 0, .42, 0, .1], fR: [-.2, 0, -.36, .1, -.5], sr: [.16, .5, 0], nr: [0, -.35, 0], aR: [.22, 1.06, .5], eR: [-.5, -1, .1], rd: [.9, -.15, .35], aL: [.5, 1.12, -.2], eL: [1, -.3, -.6] }),
  sc: P({ h: [-.04, .8, .14], fL: [.2, 0, -.3, .1, .5], fR: [-.18, 0, .42, 0, -.1], sr: [.14, -.45, 0], nr: [0, .35, 0], aR: [-.56, 1.2, .3], eR: [-.8, -.8, -.3], rd: [-.92, .1, .3], aL: [.4, 1, .3], eL: [1, -.5, 0] }),
  sd: P({ h: [0, .93, -.06], fL: [.14, .1, .2, -.2, .1], fR: [-.16, 0, -.26, .2, -.4], sr: [-.18, 0, 0], nr: [.1, 0, 0], aR: [-.1, 1.86, .02], eR: [-1, .1, .2], rd: [.1, .5, -.85], aL: [.1, 1.76, .08], eL: [1, .1, .2] }),
  se: P({ h: [0, .7, .16], fL: [.18, 0, .5, 0, .1], fR: [-.18, 0, -.42, .2, -.4], sr: [.42, 0, 0], nr: [-.2, 0, 0], aR: [-.04, .82, .6], eR: [-1, -.3, 0], rd: [0, -.2, 1], aL: [.1, .84, .52], eL: [1, -.3, 0] }),
  dash: P({ h: [0, .72, .08], sr: [.5, 0, 0], nr: [-.3, 0, 0], aR: [-.42, .95, -.4], eR: [-1, .2, 0], rd: [-.2, .1, -1], aL: [.4, .95, -.4], eL: [1, .2, 0], fL: [.13, 0, .42, 0, .1], fR: [-.13, .2, -.5, .6, -.1] }),
  pick: P({ h: [0, .66, -.06], sr: [.62, 0, 0], cr: [.25, 0, 0], aR: [-.1, .34, .5], eR: [-1, -.1, 0], rd: [0, -1, .3], aL: [.2, .62, .3], eL: [1, 0, -.2], fL: [.14, 0, .2, 0, .2], fR: [-.13, 0, -.2, .3, -.1] }),
});
// f = tệp, h = chiều cao, hem = gấu áo (tỉ lệ chiều cao), c = nhuộm
export const LOOK = {
  hero: { f: 'hero', h: 1.84, hem: .185 }, heroWon: { f: 'hero', h: 1.84, hem: .185, c: [1.5, 1.36, 1.2] }, ty: { f: 'hong', h: 1.72, hem: .115 }, muoi: { f: 'ngoc', h: 1.72, hem: .2 }, thuc: { f: 'chapsu', h: 1.8, hem: .17 }, tong: { f: 'tongchu', h: 1.84, hem: .07 }, de1: { f: 'nonla', h: 1.84, hem: .1 }, de2: { f: 'bac', h: 1.72, hem: .14 },
  ta: { f: 'nonla', h: 1.84, hem: .1, c: [.75, .42, .5], e: '#3a0010' }, ho: { f: 'bac', h: 1.72, hem: .14, c: [1.35, .62, .78], e: '#40101c' }, moc: { f: 'chapsu', h: 1.8, hem: .17, c: [.6, .95, .5], e: '#0c2a08' }, ma: { f: 'tongchu', h: 1.84, hem: .07, c: [.95, .2, .22], e: '#3a0206' },
};
// Dáng ngồi: tách vạt áo dưới eo thành mảnh riêng, trải chính vạt áo đó ra quanh người
function seat(api, root, m, o) {
  const g = m.geometry, n = g.attributes.position.count, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, v = new THREE.Vector3(), X = new Float32Array(n * 3), arm = new Uint8Array(n), yW = .6 * o.h, yH = o.hem * o.h, zc = api.bones.hips.getWorldPosition(new THREE.Vector3()).z;
  for (let i = 0; i < n; i++) { m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld); v.toArray(X, i * 3); let a = 0; for (let j = 0; j < 4; j++) if (/^(arm|fore|hand)/.test(m.skeleton.bones[si.getComponent(i, j)].name)) a += sw.getComponent(i, j); arm[i] = a > .4 ? 1 : 0; }
  const ix = g.index.array, up = [], low = [], fold = []; for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]], y = t.map(k => X[k * 3 + 1]); if (t.some(k => arm[k]) || Math.max(...y) > yW) up.push(...t); else { low.push(...t); if (Math.min(...y) > yH - .015) fold.push(...t); } }
  const pol = i => { const x = X[i * 3], z = X[i * 3 + 2] - zc; return [Math.atan2(z, x), Math.hypot(x, z), clamp((yW - X[i * 3 + 1]) / (yW - yH), 0, 1)]; }, avg = new Map(), key = (t, s) => Math.round(t * 5) + '|' + Math.round(s * 9); for (const i of new Set(fold)) { const [t, r, s] = pol(i), k = key(t, s), a = avg.get(k) || [0, 0]; a[0] += r; a[1]++; avg.set(k, a); }
  const pos = X.slice(), lowI = api.bones.hips.getWorldPosition(v).y; for (const i of new Set(fold)) { const [t, r, s] = pol(i), a = avg.get(key(t, s)), lay = clamp(r / (a[0] / a[1]) - 1, -.35, .35), c = Math.cos(t), z = Math.sin(t), R1 = 1 / Math.hypot(c / .47, z / (z > 0 ? .42 : .3)), u = smooth(0, .62, s), k = s < .62 ? 0 : (s - .62) / .38, rr = lerp(r, R1 * (1 + lay * .1), u) + k * .07, dip = z > 0 ? Math.exp(-c * c * 9) * .035 : 0, top = yW - lowI + .2; pos[i * 3] = c * rr; pos[i * 3 + 1] = lerp(top - s * .25, .165 - dip, Math.pow(u, .75)) * (1 - k * k) + .016 + lay * .05 * u; pos[i * 3 + 2] = zc + z * rr; }
  const sub = (idx, geo = g.clone()) => { geo.setIndex(idx); return geo; }, sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('uv', g.attributes.uv); sg.setIndex(fold); sg.computeVertexNormals();
  m.geometry = sub(up); const lo = new THREE.SkinnedMesh(sub(low), m.material); m.parent.add(lo); lo.position.copy(m.position); lo.quaternion.copy(m.quaternion); lo.scale.copy(m.scale); lo.bind(m.skeleton, m.bindMatrix); const st = new THREE.Mesh(sg, m.material.clone()); st.material.side = THREE.DoubleSide; wm(st.material); st.visible = false; root.add(st); for (const x of [lo, st]) { x.castShadow = x.receiveShadow = true; x.frustumCulled = false; } api.low = lo; api.seat = st;
}
// Tóc sau lưng của nhân vật chính bị bạc trong ảnh vân gốc: nhuộm đen lại ngay trong shader
const hair = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHr=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHr;').replace('#include <map_fragment>', `#include <map_fragment>
{float a=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),b=min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)),k=smoothstep(.98,1.1,vHr.y)*smoothstep(.03,-.03,vHr.z)*smoothstep(.55,.4,(a-b)/(a+.02));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.1,.095,.1),k);}`); };
// Kiếm cầm tay: xương "grip" mang hướng tuyệt đối, lưỡi chạy theo -X của xương
export function blade(a, mesh) { const b = a.bones.grip, s = new THREE.Vector3(), q = new THREE.Vector3(); a.g.updateWorldMatrix(true, true); b.getWorldScale(s); a.g.getWorldScale(q); const w = new THREE.Group(); w.scale.setScalar(q.x / s.x); mesh.rotation.z = Math.PI / 2; w.add(mesh); b.add(w); return w; }
export function cultivator(k) {
  const o = LOOK[k], a = makePerson(new URL(`../assets/${o.f}.glb`, import.meta.url).href, api => { let r = api.bones.hips; while (r.parent && !r.parent.isScene) r = r.parent; r.updateMatrixWorld(true); const ms = []; r.traverse(x => { if (x.isSkinnedMesh) ms.push(x); }); for (const m of ms) { const t = m.material; m.material = wm(new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .7, color: new THREE.Color(...(o.c || [1.12, 1.1, 1.08])), emissive: o.e || '#000000' }), o.f === 'hero' ? hair : undefined); m.castShadow = m.receiveShadow = true; } seat(api, r, ms[0], o); });
  a.k = k; const up = a.update, v = new THREE.Vector3(); a.update = (dt, s, pose) => { up(dt, s, pose); if (!a.seat) return; const on = pose === 'sit'; a.seat.visible = on; a.low.visible = !on; if (on) { a.seat.parent.updateWorldMatrix(true, false); a.seat.position.y = a.seat.parent.worldToLocal(a.bones.hips.getWorldPosition(v)).y - .2; } }; return a;
}
