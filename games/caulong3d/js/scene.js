// Cảnh 3D: sàn (ảnh dựng sẵn bằng Cycles) + lưới + nhà thi đấu + khán giả + 2 vận động viên + quả cầu. Model dựng bằng tools/caulong3d.
import * as THREE from 'three';
import { GLTFLoader } from '../../../vendor/three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from '../../../vendor/three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from '../../../vendor/three/addons/environments/RoomEnvironment.js';
import { Rig, clonePose, mix } from './rig.js';
const A = 'assets/';
export async function createScene(canvas, opts, progress) {
  const low = opts.q === 'low', R = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.25 : 1.75)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05; R.shadowMap.enabled = !low; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(); S.background = new THREE.Color('#0b1020'); S.fog = new THREE.Fog('#0b1020', 26, 48);
  const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
  const cam = new THREE.PerspectiveCamera(46, 16 / 9, .1, 80);
  S.add(new THREE.HemisphereLight('#dfe8ff', '#1b2438', .55));
  const sun = new THREE.DirectionalLight('#fff2e0', 1.6); sun.position.set(3, 11, 4); sun.castShadow = !low; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 9, bottom: -9, near: 3, far: 22 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; S.add(sun);
  const rim = new THREE.DirectionalLight('#7fb2ff', .8); rim.position.set(-8, 5, -8); S.add(rim);
  let done = 0; const tick = v => { progress && progress(++done / 6); return v; };
  const L = new GLTFLoader(), tex = new THREE.TextureLoader();
  const [ath, arena, fan, shut, floorT, poses] = await Promise.all([L.loadAsync(A + 'athlete.glb').then(tick), L.loadAsync(A + 'arena.glb').then(tick), L.loadAsync(A + 'fan.glb').then(tick), L.loadAsync(A + 'shuttle.glb').then(tick), tex.loadAsync(A + 'floor.webp').then(tick), fetch('js/poses.json').then(r => r.json()).then(tick)]);
  floorT.colorSpace = THREE.SRGBColorSpace; floorT.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(16, 24), new THREE.MeshBasicMaterial({ map: floorT, toneMapped: false, color: '#e8e8e8' })); floor.rotation.x = -Math.PI / 2; S.add(floor);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(14, 20), new THREE.ShadowMaterial({ opacity: .38 })); sh.rotation.x = -Math.PI / 2; sh.position.y = .004; sh.receiveShadow = true; S.add(sh);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ color: '#0a1424' })); out.rotation.x = -Math.PI / 2; out.position.y = -.02; S.add(out);
  arena.scene.traverse(o => { if (o.isMesh && /seat/.test(o.material.name)) o.material.color.multiplyScalar(.45); }); S.add(arena.scene);
  // lưới
  const nc = document.createElement('canvas'); nc.width = 1024; nc.height = 128; const x = nc.getContext('2d'); x.strokeStyle = 'rgba(18,20,26,.95)'; x.lineWidth = 1.6; for (let i = 0; i <= 1024; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 128); x.stroke(); } for (let j = 0; j <= 128; j += 8) { x.beginPath(); x.moveTo(0, j); x.lineTo(1024, j); x.stroke(); }
  x.fillStyle = '#f6f7fb'; x.fillRect(0, 0, 1024, 12); x.fillStyle = '#e8e8ee'; x.fillRect(0, 0, 5, 128); x.fillRect(1019, 0, 5, 128);
  const nt = new THREE.CanvasTexture(nc); nt.colorSpace = THREE.SRGBColorSpace; nt.anisotropy = 8;
  const net = new THREE.Mesh(new THREE.PlaneGeometry(6.1, .76), new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false })); net.position.set(0, 1.524 - .38, 0); S.add(net);
  // bảng quảng cáo
  const board = (text, c1, c2) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 1024, 160); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#fff'; g.font = '800 92px "Baloo 2",system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 88); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, color: '#cfcfcf' }); };
  const B = [board('OMNIHUB', '#1d4ed8', '#0ea5e9'), board('CẦU LÔNG 3D', '#be123c', '#f97316'), board('ĐẤU 1–1 ONLINE', '#065f46', '#10b981'), board('GIỮ SỨC · GIỮ NHỊP', '#3b0764', '#9333ea')];
  const pg = new THREE.PlaneGeometry(3.2, .5);
  for (let i = 0; i < 5; i++) for (const sg of [-1, 1]) { const m = new THREE.Mesh(pg, B[(i + (sg > 0 ? 2 : 0)) % 4]); m.position.set(sg * 5.9, .27, -6.6 + i * 3.3); m.rotation.y = -sg * Math.PI / 2; S.add(m); }
  for (let i = -1; i <= 1; i++) for (const sg of [-1, 1]) { const m = new THREE.Mesh(pg, B[(i + 1 + (sg > 0 ? 1 : 0)) % 4]); m.position.set(i * 3.3, .27, sg * 10.3); m.rotation.y = sg > 0 ? Math.PI : 0; S.add(m); }
  // khán giả (InstancedMesh)
  const seats = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < 6; r++) { const y = .5 + r * .45; for (const sg of [-1, 1]) { for (let i = 0; i < 27; i++) if (i % 9 !== 8 && rnd() < (low ? .35 : .8)) seats.push([sg * (6.0 + r * .8 + .48), y - .3, -8.5 + .31 + i * 17 / 27, -sg * Math.PI / 2]); for (let i = 0; i < 19; i++) if (i % 9 !== 8 && rnd() < (low ? .3 : .75)) seats.push([-6 + .31 + i * 12 / 19, y - .3, sg * (10.4 + r * .8 + .48), sg > 0 ? Math.PI : 0]); } }
  const fans = [], cols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#f8fafc', '#ec4899', '#14b8a6', '#334155'], D = new THREE.Object3D(), col = new THREE.Color();
  fan.scene.updateMatrixWorld(true); fan.scene.traverse(o => { if (o.isMesh) { const m = o.material.clone(); m.envMapIntensity = .25; if (o.material.name !== 'cloth') m.color.multiplyScalar(.6); const im = new THREE.InstancedMesh(o.geometry, m, seats.length); im.userData.cloth = o.material.name === 'cloth'; im.frustumCulled = false; fans.push(im); S.add(im); } });
  const base = seats.map(s => ({ p: s, ph: rnd() * 6.28, c: cols[(rnd() * cols.length) | 0] }));
  const place = (t, cheer) => { base.forEach((s, i) => { D.position.set(s.p[0], s.p[1] + (cheer > 0 ? Math.max(0, Math.sin(t * 9 + s.ph)) * .16 * cheer : 0), s.p[2]); D.rotation.y = s.p[3]; D.updateMatrix(); fans.forEach(f => f.setMatrixAt(i, D.matrix)); }); fans.forEach(f => { f.instanceMatrix.needsUpdate = true; }); };
  place(0, 0); fans.forEach(f => { if (f.userData.cloth) { base.forEach((s, i) => f.setColorAt(i, col.set(s.c).multiplyScalar(.45))); f.instanceColor.needsUpdate = true; } });
  // vận động viên
  const player = (colors, female) => {
    const g = skClone(ath.scene), mats = {};
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; const n = o.material.name; if (!mats[n]) { mats[n] = o.material.clone(); if (colors[n]) mats[n].color.set(colors[n]); mats[n].envMapIntensity = .7; } o.material = mats[n]; } });
    const hide = female ? ['hair_short'] : ['hair_long', 'hband']; g.children.slice().forEach(c => c.traverse(o => { if (hide.some(h => o.name.startsWith(h))) o.visible = false; }));
    const wrap = new THREE.Group(); wrap.add(g); S.add(wrap);
    const rig = new Rig(g), cur = clonePose(poses.ready); rig.apply(cur);
    const full = n => Object.assign({}, poses.ready, poses[n]), P = Object.fromEntries(Object.keys(poses).map(n => [n, full(n)]));
    return { wrap, g, rig, cur, P, mats, female, apply(target, k) { mix(cur, target, k, cur); rig.apply(cur); }, dispose() { S.remove(wrap); Object.values(mats).forEach(m => m.dispose()); } };
  };
  // quả cầu (phóng to 1,8 lần cho dễ nhìn) + vệt bay + bóng + vòng điểm rơi
  const shuttle = new THREE.Group(), sm = shut.scene; sm.scale.setScalar(2.5); sm.rotation.x = 0; shuttle.add(sm); S.add(shuttle);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false })); glow.scale.setScalar(.34); shuttle.add(glow);
  const TN = 26, tp = new Float32Array(TN * 3), ta = new Float32Array(TN * 3), tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(ta, 3));
  const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); trail.frustumCulled = false; S.add(trail);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(.09, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .45, depthWrite: false })); disc.rotation.x = -Math.PI / 2; S.add(disc);
  const mark = new THREE.Mesh(new THREE.RingGeometry(.2, .27, 32), new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide })); mark.rotation.x = -Math.PI / 2; mark.position.y = .012; mark.visible = false; S.add(mark);
  const ring = c => { const m = new THREE.Mesh(new THREE.RingGeometry(.34, .42, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .75, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .008; S.add(m); return m; };
  const hist = [], Z = new THREE.Vector3(0, 0, 1), dir = new THREE.Vector3(), last = new THREE.Vector3();
  return {
    R, S, cam, poses, player, ring, mark, fans: base.length,
    shuttleAt(p, vel, hot) {
      shuttle.position.set(p.x, Math.max(.03, p.y), p.z); if (vel && (dir.set(vel.x, vel.y, vel.z)).lengthSq() > .0001) shuttle.quaternion.setFromUnitVectors(Z, dir.normalize().negate()); // đế cầu đi trước
      disc.position.set(p.x, .006, p.z); disc.scale.setScalar(1 + p.y * .25); disc.material.opacity = Math.max(.12, .5 - p.y * .08);
      if (last.distanceToSquared(shuttle.position) > 16) hist.length = 0; last.copy(shuttle.position); hist.unshift([p.x, Math.max(.03, p.y), p.z]); if (hist.length > TN) hist.pop();
      for (let i = 0; i < TN; i++) { const q = hist[Math.min(i, hist.length - 1)], a = Math.pow(1 - i / TN, 2) * (hot ? 1 : .55); tp.set(q, i * 3); ta.set(hot ? [a, a * .55, a * .15] : [a * .6, a * .8, a], i * 3); }
      tg.attributes.position.needsUpdate = tg.attributes.color.needsUpdate = true; glow.material.color.set(hot ? '#ffb057' : '#ffffff');
    },
    cheer: place,
    resize(w, h) { R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); },
    render() { R.render(S, cam); },
    dispose() { R.dispose(); pm.dispose(); }
  };
}
