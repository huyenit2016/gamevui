// Người thật dùng chung cho các game 3D: 4 nhân vật đã gắn xương của Cầu Lông (../caulong3d/assets/p0-3.glb).
// Model: 3DLabTools (3DLabTools Original Content License): dùng được trong game/web, không tách file ra phát tán.
// Hoạt hoạ giải bằng Rig của Cầu Lông (tư thế soạn trên khung chữ T chuẩn, x = trái nhân vật, y lên, z trước mặt).
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from '../../vendor/three/addons/utils/SkeletonUtils.js';
import { Rig, clonePose, mix } from '../caulong3d/js/rig.js';

export const PEOPLE = ['Hùng', 'Minh', 'Linh', 'Thảo'];
export const FEMALE = [false, false, true, true];

const STAND = { h: [0, .945, 0], hr: [0, 0, 0], sr: [0, 0, 0], cr: [0, 0, 0], nr: [0, 0, 0], aR: [-.27, .9, .04], eR: [-.5, 0, -1], rd: [0, -.2, 1], rn: [1, 0, 0], aL: [.27, .9, .04], eL: [.5, 0, -1], fL: [.11, 0, 0, 0, .1], fR: [-.11, 0, 0, 0, -.1] };
const P = o => Object.assign(clonePose(STAND), o);
export const POSES = {
  stand: STAND,
  wave: P({ aR: [-.44, 1.78, .12], eR: [-1, -.4, 0], rd: [0, 1, .2], nr: [0, -.08, 0] }),
  cheer: P({ aR: [-.36, 1.88, .1], eR: [-1, -.2, 0], rd: [0, 1, .2], aL: [.36, 1.88, .1], eL: [1, -.2, 0], nr: [-.18, 0, 0] }),
  happy: P({ aR: [-.2, 1.25, .28], aL: [.2, 1.25, .28], eR: [-.8, -.6, -.2], eL: [.8, -.6, -.2], nr: [.06, 0, 0] }),
  point: P({ aR: [-.16, 1.36, .54], eR: [-.4, -1, -.2], rd: [0, 0, 1] }),
  selfie: P({ aR: [-.2, 1.46, .4], eR: [-.8, -.8, -.1], rd: [0, 1, 0], nr: [-.08, 0, 0] }),
  carry: P({ aR: [-.22, 1.08, .34], eR: [-.6, -1, -.3] }),
  eat: P({ aR: [-.07, 1.45, .24], eR: [-1, -.8, -.1], rd: [0, 1, .3], nr: [.1, 0, 0] }),
  phone: P({ aR: [-.12, 1.22, .32], eR: [-.8, -1, -.2], nr: [.32, 0, 0] }),
  dance1: P({ aR: [-.4, 1.8, .14], eR: [-1, -.3, 0], aL: [.42, 1.15, .25], eL: [1, -.6, -.2], hr: [0, .2, .06], sr: [0, .1, .08], fL: [.2, 0, 0, 0, .2], fR: [-.2, 0, 0, 0, -.2], h: [.05, .91, 0] }),
  dance2: P({ aL: [.4, 1.8, .14], eL: [1, -.3, 0], aR: [-.42, 1.15, .25], eR: [-1, -.6, -.2], hr: [0, -.2, -.06], sr: [0, -.1, -.08], fL: [.2, 0, 0, 0, .2], fR: [-.2, 0, 0, 0, -.2], h: [-.05, .91, 0] }),
  ghost: P({ aR: [-.24, .9, .12], aL: [.24, .9, .12], nr: [.2, 0, .3], sr: [.08, 0, 0] }),
  claw: P({ aR: [-.46, 1.5, .24], eR: [-1, -.9, 0], aL: [.46, 1.46, .24], eL: [1, -.9, 0], rd: [0, 1, .3], nr: [.05, 0, .2] }),
  reach: P({ aR: [-.19, 1.4, .55], eR: [-1, -.5, 0], aL: [.19, 1.36, .55], eL: [1, -.5, 0], rd: [0, 0, 1], nr: [.06, 0, .18], sr: [.14, 0, 0] }),
  angry: P({ aR: [.1, 1.2, .22], eR: [-1, -.7, .2], aL: [-.1, 1.15, .24], eL: [1, -.7, .2], nr: [.05, 0, 0] }),
};

const gltf = new GLTFLoader(), cache = [];
// i = 0..3, hoặc đường dẫn một GLB khác cùng bộ tên xương (giữ nguyên vật liệu)
export const loadPerson = i => cache[i] || (cache[i] = gltf.loadAsync(typeof i === 'string' ? i : new URL(`../caulong3d/assets/p${i}.glb`, import.meta.url).href).then(g => {
  g.scene.traverse(o => { if (o.isMesh) { const t = o.material; if (typeof i !== 'string') o.material = new THREE.MeshLambertMaterial({ map: t.map, color: new THREE.Color(1.15, 1.15, 1.15) }); o.castShadow = true; o.frustumCulled = false; } });
  return g.scene;
}).catch(e => { delete cache[i]; throw e; }));

// Trả về ngay một Group rỗng; model tải xong thì gắn vào. ready(api) được gọi một lần để gắn phụ kiện hoặc ẩn hình thay thế.
export function makePerson(i, ready) {
  const g = new THREE.Group(), cur = clonePose(STAND), tmp = clonePose(STAND);
  let rig = null, ph = Math.random() * 6, t = Math.random() * 6;
  const api = {
    g, i, get loaded() { return !!rig; }, bones: null,
    // pose: tên trong POSES; speed: m/s để bước chân
    update(dt, speed = 0, pose = '') {
      if (!rig) return; t += dt;
      const w = Math.min(1, speed / 1.5);
      const key = pose === 'dance' ? (Math.floor(t * 2) % 2 ? 'dance2' : 'dance1') : pose;
      mix(cur, POSES[key] || STAND, 1 - Math.exp(-dt * (api.rate || 9)), cur); mix(cur, cur, 0, tmp);
      if (w > .02) {
        ph += dt * Math.min(11, 3.2 + speed * 1.6);
        const s = Math.sin(ph), c = Math.cos(ph), stride = Math.min(.42, .16 + speed * .06) * w;
        tmp.fL[2] += s * stride; tmp.fR[2] -= s * stride;
        tmp.fL[1] += Math.max(0, c) * .13 * w; tmp.fR[1] += Math.max(0, -c) * .13 * w;
        tmp.h[1] -= (Math.abs(s) * .035) * w; tmp.sr[0] += Math.min(.16, speed * .025);
        if (!pose) { tmp.aR[2] += s * .24 * w; tmp.aL[2] -= s * .24 * w; tmp.aR[1] += Math.max(0, s) * .08 * w; tmp.aL[1] += Math.max(0, -s) * .08 * w; }
      } else { const br = Math.sin(t * 2); tmp.cr[0] += br * .012; tmp.aR[1] += br * .004; tmp.aL[1] += br * .004; }
      if (pose === 'dance') tmp.h[1] -= Math.abs(Math.sin(t * Math.PI * 4)) * .05;
      if (pose === 'wave') tmp.aR[0] += Math.sin(t * 9) * .1;
      if (pose === 'cheer') { tmp.h[1] -= Math.abs(Math.sin(t * 6)) * .06; tmp.sr[0] += Math.sin(t * 6) * .03; }
      if (pose === 'happy') tmp.nr[0] += Math.sin(t * 8) * .12;
      if (pose === 'angry') tmp.nr[1] += Math.sin(t * 10) * .25;
      rig.apply(tmp);
    },
  };
  loadPerson(i).then(src => {
    const m = skClone(src); m.updateMatrixWorld(true);
    api.bones = {}; m.traverse(o => { if (o.isBone) api.bones[o.name] = o; });
    // phụ kiện đặt theo toạ độ mô hình (mét) ở tư thế gốc, đi theo xương
    api.attach = (bone, obj) => { const b = api.bones[bone], w = new THREE.Group(); b.matrixWorld.clone().invert().decompose(w.position, w.quaternion, w.scale); w.add(obj); b.add(w); return w; };
    const box = new THREE.Box3().setFromObject(m); api.height = box.max.y - box.min.y;
    rig = new Rig(m); ready && ready(api); rig.apply(cur); g.add(m);
  }).catch(e => console.warn('Không tải được nhân vật', e));
  return api;
}
