// Cảnh 3D: sàn (ảnh dựng sẵn bằng Cycles) + lưới + nhà thi đấu + khán giả + 2 vận động viên + quả cầu. Model dựng bằng tools/caulong3d.
import * as THREE from 'three';
import { GLTFLoader } from '../../../vendor/three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from '../../../vendor/three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from '../../../vendor/three/addons/environments/RoomEnvironment.js';
import { Rig, clonePose, mix } from './rig.js';
const A = 'assets/';
export async function createScene(canvas, opts, progress) {
  const low = opts.q === 'low', R = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.5 : 1.75)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = !low; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(); S.background = new THREE.Color('#03130f'); S.fog = new THREE.Fog('#03130f', 19, 44);
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, .1, 80);
  S.add(new THREE.HemisphereLight('#eafff4', '#0b4a3a', .6));
  const sun = new THREE.DirectionalLight('#fff2e0', 1.6); sun.position.set(3, 11, 4); sun.castShadow = !low; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 9, bottom: -9, near: 3, far: 22 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; S.add(sun);
  const rim = new THREE.DirectionalLight('#ffe2a6', 1.5); rim.position.set(-7, 6, -8); S.add(rim); const rim2 = new THREE.DirectionalLight('#9dffe0', .9); rim2.position.set(8, 5, 7); S.add(rim2);
  let done = 0; const tick = v => { progress && progress(++done / 10); return v; };
  try { await Promise.all([document.fonts.load('italic 800 92px Barlow', 'CẦU'), document.fonts.load('italic 800 92px Barlow', 'OMNI')]); } catch (e) {}
  const L = new GLTFLoader(), tex = new THREE.TextureLoader();
  const PN = [0, 1, 2, 3], [people, racket, arena, fan, shut, floorT, poses] = await Promise.all([Promise.all(PN.map(i => L.loadAsync(A + `p${i}.glb`).then(tick))), L.loadAsync(A + 'racket.glb').then(tick), L.loadAsync(A + 'arena.glb').then(tick), L.loadAsync(A + 'fan.glb').then(tick), L.loadAsync(A + 'shuttle.glb').then(tick), tex.loadAsync(A + 'floor.webp').then(tick), fetch('js/poses.json').then(r => r.json()).then(tick)]);
  floorT.colorSpace = THREE.SRGBColorSpace; floorT.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 24), new THREE.MeshBasicMaterial({ map: floorT, toneMapped: false, color: '#e8e8e8' })); floor.rotation.x = -Math.PI / 2; S.add(floor);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(14, 20), new THREE.ShadowMaterial({ opacity: .38 })); sh.rotation.x = -Math.PI / 2; sh.position.y = .004; sh.receiveShadow = true; S.add(sh);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: '#06222b' })); out.rotation.x = -Math.PI / 2; out.position.y = -.02; S.add(out);
  arena.scene.traverse(o => { if (o.isMesh && /seat/.test(o.material.name)) o.material.color.multiplyScalar(.45); }); S.add(arena.scene);
  // lưới
  const nc = document.createElement('canvas'); nc.width = 1024; nc.height = 128; const x = nc.getContext('2d'); x.strokeStyle = 'rgba(18,20,26,.95)'; x.lineWidth = 1.6; for (let i = 0; i <= 1024; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); } for (let j = 0; j <= 128; j += 8) { x.beginPath(); x.moveTo(0, j); x.lineTo(1024, j); x.stroke(); }
  x.fillStyle = '#f6f7fb'; x.fillRect(0, 0, 1024, 12); x.fillStyle = '#e8e8ee'; x.fillRect(0, 0, 5, 128); x.fillRect(1019, 0, 5, 128);
  const nt = new THREE.CanvasTexture(nc); nt.colorSpace = THREE.SRGBColorSpace; nt.anisotropy = 8;
  const net = new THREE.Mesh(new THREE.PlaneGeometry(6.1, .76), new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false })); net.position.set(0, 1.524 - .38, 0); S.add(net);
  // bảng quảng cáo
  const board = (text, c1, c2, ink) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 1024, 160); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, 1024, 160); g.fillStyle = ink || '#f3f7ee'; g.font = 'italic 800 104px Barlow,system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 88); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, color: '#c4c4c4' }); };
  const B = [board('OMNIHUB', '#ffc928', '#ffc928', '#2a1c00'), board('CẦU LÔNG 3D', '#0c5a78', '#0c5a78'), board('ĐẤU 1–1 ONLINE', '#f3f7ee', '#f3f7ee', '#04211b'), board('GIỮ SỨC · GIỮ NHỊP', '#0b6b4b', '#0b6b4b')];
  const pg = new THREE.PlaneGeometry(3.2, .5);
  for (let i = 0; i < 5; i++) for (const sg of [-1, 1]) { const m = new THREE.Mesh(pg, B[(i + (sg > 0 ? 2 : 0)) % 4]); m.position.set(sg * 5.9, .27, -6.6 + i * 3.3); m.rotation.y = -sg * Math.PI / 2; S.add(m); }
  for (let i = -1; i <= 1; i++) for (const sg of [-1, 1]) { const m = new THREE.Mesh(pg, B[(i + 1 + (sg > 0 ? 1 : 0)) % 4]); m.position.set(i * 3.3, .27, sg * 10.3); m.rotation.y = sg > 0 ? Math.PI : 0; S.add(m); }
  // màn hình lớn hai đầu nhà: bảng điểm trực tiếp
  const lc = document.createElement('canvas'); lc.width = 1024; lc.height = 320; const lx = lc.getContext('2d'), lt = new THREE.CanvasTexture(lc); lt.colorSpace = THREE.SRGBColorSpace;
  const led = (a, p, q, b) => { lx.fillStyle = '#052a22'; lx.fillRect(0, 0, 1024, 320); lx.fillStyle = '#ffc928'; lx.fillRect(0, 0, 1024, 10); lx.textAlign = 'center'; lx.textBaseline = 'middle'; lx.font = 'italic 800 54px Barlow,system-ui'; lx.fillStyle = '#ffc928'; lx.fillText('OMNIHUB · CẦU LÔNG 3D', 512, 62); lx.fillStyle = '#f3f7ee'; if (a == null) { lx.font = 'italic 800 150px Barlow,system-ui'; lx.fillText('ĐẤU 1–1', 512, 205); } else { lx.font = 'italic 800 170px Barlow,system-ui'; lx.fillText(p, 400, 215); lx.fillText(q, 624, 215); lx.fillStyle = '#ffc928'; lx.fillText('–', 512, 205); lx.fillStyle = '#f3f7ee'; lx.font = 'italic 800 60px Barlow,system-ui'; lx.fillText(a, 170, 215, 290); lx.fillText(b, 854, 215, 290); } lt.needsUpdate = true; };
  led(); for (const sg of [-1, 1]) { const fr = new THREE.Mesh(new THREE.BoxGeometry(9.3, 3.1, .12), new THREE.MeshBasicMaterial({ color: '#0d1f1b', fog: false })); fr.position.set(0, 5.75, sg * 15.5); S.add(fr); const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.81), new THREE.MeshBasicMaterial({ map: lt, fog: false })); m.position.set(0, 5.75, sg * 15.42); m.rotation.y = sg > 0 ? Math.PI : 0; S.add(m); }
  // khán giả (InstancedMesh)
  const seats = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < 6; r++) { const y = .5 + r * .45; for (const sg of [-1, 1]) { for (let i = 0; i < 27; i++) if (i % 9 !== 8 && rnd() < (low ? .35 : .8)) seats.push([sg * (6.0 + r * .8 + .48), y - .3, -8.5 + .31 + i * 17 / 27, -sg * Math.PI / 2]); for (let i = 0; i < 19; i++) if (i % 9 !== 8 && rnd() < (low ? .3 : .75)) seats.push([-6 + .31 + i * 12 / 19, y - .3, sg * (10.4 + r * .8 + .48), sg > 0 ? Math.PI : 0]); } }
  const fans = [], cols = ['#1b7a5e', '#1b7a5e', '#0f5c78', '#0f5c78', '#24493f', '#24493f', '#dfe9dd', '#e0b02c', '#b9503a'], D = new THREE.Object3D(), col = new THREE.Color();
  fan.scene.updateMatrixWorld(true); fan.scene.traverse(o => { if (o.isMesh) { const m = o.material.clone(); m.envMapIntensity = .2; if (o.material.name !== 'cloth') m.color.multiplyScalar(.4); const im = new THREE.InstancedMesh(o.geometry, m, seats.length); im.userData.cloth = o.material.name === 'cloth'; im.frustumCulled = false; fans.push(im); S.add(im); } });
  const base = seats.map(s => ({ p: s, ph: rnd() * 6.28, c: cols[(rnd() * cols.length) | 0] }));
  const place = (t, cheer) => { base.forEach((s, i) => { D.position.set(s.p[0], s.p[1] + (cheer > 0 ? Math.max(0, Math.sin(t * 9 + s.ph)) * .16 * cheer : 0), s.p[2]); D.rotation.y = s.p[3]; D.updateMatrix(); fans.forEach(f => f.setMatrixAt(i, D.matrix)); }); fans.forEach(f => { f.instanceMatrix.needsUpdate = true; }); };
  place(0, 0); fans.forEach(f => { if (f.userData.cloth) { base.forEach((s, i) => f.setColorAt(i, col.set(s.c).multiplyScalar(.42 - .05 * ((s.p[1] - .2) / .45)))); f.instanceColor.needsUpdate = true; } });
  // vận động viên
  people.forEach(p => p.scene.traverse(o => { if (o.isMesh) { const m = o.material; m.envMapIntensity = .55; if (m.map) m.map.anisotropy = low ? 2 : 8; if (low) { m.normalMap = null; m.needsUpdate = true; } } }));
  const player = (look, frame) => {
    const g = skClone(people[look].scene), fm = [];
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
    const rk = racket.scene.clone(true); rk.traverse(o => { if (o.isMesh) { o.castShadow = true; if (o.material.name === 'frame') { o.material = o.material.clone(); o.material.color.set(frame); fm.push(o.material); } } });
    const wrap = new THREE.Group(); wrap.add(g); S.add(wrap);
    const rig = new Rig(g); rig.grip.add(rk); const cur = clonePose(poses.ready); rig.apply(cur);
    const full = n => Object.assign({}, poses.ready, poses[n]), P = Object.fromEntries(Object.keys(poses).map(n => [n, full(n)]));
    return { wrap, g, rig, cur, P, look, apply(target, k) { mix(cur, target, k, cur); rig.apply(cur); }, dispose() { S.remove(wrap); fm.forEach(m => m.dispose()); } };
  };
  // quả cầu (phóng to 1,8 lần cho dễ nhìn) + vệt bay + bóng + vòng điểm rơi
  const shuttle = new THREE.Group(), sm = shut.scene; sm.scale.setScalar(2.5); sm.rotation.x = 0; shuttle.add(sm); S.add(shuttle);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false })); glow.scale.setScalar(.34); shuttle.add(glow);
  const TN = 22, tp = new Float32Array(TN * 6), ta = new Float32Array(TN * 6), tg = new THREE.BufferGeometry(), ti = []; for (let i = 0; i < TN - 1; i++) { const k = i * 2; ti.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(ta, 3)); tg.setIndex(ti);
  const trail = new THREE.Mesh(tg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); trail.frustumCulled = false; S.add(trail); const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
  // vòng loé khi chạm vợt / chạm sàn
  const rt = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64); g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.lineWidth = i % 2 ? 3 : 6; g.beginPath(); g.moveTo(i % 2 ? 34 : 26, 0); g.lineTo(i % 2 ? 50 : 60, 0); g.stroke(); } return new THREE.CanvasTexture(c); })();
  const fxs = Array.from({ length: 4 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: rt, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false })); s.visible = false; s.userData.t = 9; S.add(s); return s; }); let fxi = 0;
  const disc = new THREE.Mesh(new THREE.CircleGeometry(.09, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .45, depthWrite: false })); disc.rotation.x = -Math.PI / 2; S.add(disc);
  const mark = new THREE.Mesh(new THREE.RingGeometry(.2, .27, 32), new THREE.MeshBasicMaterial({ color: '#ffc928', transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide })); mark.rotation.x = -Math.PI / 2; mark.position.y = .012; mark.visible = false; S.add(mark);
  const ring = c => { const m = new THREE.Mesh(new THREE.RingGeometry(.34, .42, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .75, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .008; S.add(m); return m; };
  const hist = [], Z = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), last = new THREE.Vector3();
  return {
    R, S, cam, poses, player, ring, mark, fans: base.length,
    shuttleAt(p, vel, hot) {
      shuttle.position.set(p.x, Math.max(.03, p.y), p.z); if (vel && (dir.set(vel.x, vel.y, vel.z)).lengthSq() > .0001) shuttle.quaternion.setFromUnitVectors(Z, dir.normalize().negate()); // đế cầu đi trước
      disc.position.set(p.x, .006, p.z); disc.scale.setScalar(1 + p.y * .25); disc.material.opacity = Math.max(.12, .5 - p.y * .08);
      if (last.distanceToSquared(shuttle.position) > 16) hist.length = 0; last.copy(shuttle.position); hist.unshift([p.x, Math.max(.03, p.y), p.z]); if (hist.length > TN) hist.pop();
      for (let i = 0; i < TN; i++) {
        const q = hist[Math.min(i, hist.length - 1)], n = hist[Math.min(i + 1, hist.length - 1)], pv = hist[Math.max(0, Math.min(i, hist.length - 1) - 1)], a = Math.pow(1 - i / TN, 2) * (hot ? .95 : .4), w = (1 - i / TN) * (hot ? .085 : .04);
        v1.set(pv[0] - n[0], pv[1] - n[1], pv[2] - n[2]); v2.set(cam.position.x - q[0], cam.position.y - q[1], cam.position.z - q[2]); v3.crossVectors(v1, v2); if (v3.lengthSq() > 1e-9) v3.normalize().multiplyScalar(w); else v3.set(0, 0, 0);
        tp.set([q[0] + v3.x, q[1] + v3.y, q[2] + v3.z, q[0] - v3.x, q[1] - v3.y, q[2] - v3.z], i * 6); const c = hot ? [a, a * .66, a * .1] : [a * .85, a, a * .8]; ta.set(c, i * 6); ta.set(c, i * 6 + 3);
      }
      tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true; glow.material.color.set(hot ? '#ffc928' : '#ffffff');
    },
    cheer: place, led,
    burst(p, k, low) { const s = fxs[fxi++ % 4]; s.position.set(p.x, p.y, p.z); s.userData.t = 0; s.userData.k = k; s.material.color.set(k === 1 ? '#ffc928' : low ? '#ff8a6b' : '#f3f7ee'); s.material.rotation = Math.random() * 3; s.visible = true; },
    resize(w, h) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    render(dt) { for (const s of fxs) if (s.visible) { const t = s.userData.t += dt || 0, u = t / .32; if (u >= 1) s.visible = false; else { s.scale.setScalar((.3 + 1.05 * (1 - (1 - u) ** 3)) * s.userData.k); s.material.opacity = 1 - u; } } R.render(S, cam); },
    dispose() { R.dispose(); pm.dispose(); }
  };
}
