// 3D gyakorlat-animáció (béta): szoborszerű, arányos emberi alak a Mega Pro gépen, three.js-sel.
// A mozgás az anim.js oldalnézeti pózából jön (szagittális sík), a figura 3D-ben épül fel rá.
import * as THREE from './vendor/three.module.min.js';
import { poseFn, FLOOR, TOP } from './anim.js';
import { SPECS, fallbackSpec } from './anim-specs.js';
import { musclesOf } from './muscles.js';

const CX0 = 206, CW = 330;
const V = (p, z = 0) => new THREE.Vector3(p.x, FLOOR - p.y, z);

const CLAY = 0xc8c4c0, WORK = 0xd9534a, WORK2 = 0xe8967a;

/** Izomhasas végtag-profil (LatheGeometry): r0 a kezdő, r1 a vég sugara, bulge a has. */
function limbGeo(r0, r1, bulge, peak = 0.35) {
  r0 *= 1.55; r1 *= 1.55; bulge *= 1.6;
  const pts = [];
  const N = 14;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const base = r0 + (r1 - r0) * s;
    const b = s < peak ? Math.sin((Math.PI / 2) * (s / peak)) : Math.cos((Math.PI / 2) * ((s - peak) / (1 - peak)));
    pts.push(new THREE.Vector2(Math.max(0.5, base + bulge * b), s));
  }
  pts.unshift(new THREE.Vector2(0.01, 0));
  pts.push(new THREE.Vector2(0.01, 1));
  return new THREE.LatheGeometry(pts, 24);
}

function material(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.62, metalness: 0.02 });
}

/** Szegmens a-ból b-be: a geometria Y-tengelye [0,1] → a-tól b-ig, az elülső irány (front) szerint forgatva. */
function place(mesh, a, b, front, zScale = 1) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const L = dir.length();
  const y = dir.clone().normalize();
  let x = front ? front.clone().sub(y.clone().multiplyScalar(front.dot(y))).normalize() : new THREE.Vector3(1, 0, 0);
  if (!front || x.lengthSq() < 1e-6) x = Math.abs(y.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  x = new THREE.Vector3().crossVectors(y, z).normalize();
  const m = new THREE.Matrix4().makeBasis(x, y, z);
  mesh.quaternion.setFromRotationMatrix(m);
  mesh.position.copy(a);
  mesh.scale.set(1, L, zScale);
}

function buildFigure(scene) {
  const parts = {};
  const mk = (name, geo, color = CLAY) => { const m = new THREE.Mesh(geo, material(color)); m.castShadow = true; m.receiveShadow = true; scene.add(m); parts[name] = m; return m; };
  for (const s of ['L', 'R']) {
    mk('thigh' + s, limbGeo(10.5, 6.2, 2.4, 0.3));
    mk('shin' + s, limbGeo(6.4, 3.6, 2.2, 0.25));
    mk('foot' + s, limbGeo(3.6, 2.6, 1.2, 0.3));
    mk('upper' + s, limbGeo(6, 4.2, 1.6, 0.4));
    mk('fore' + s, limbGeo(4.6, 2.8, 1, 0.25));
    mk('hand' + s, new THREE.SphereGeometry(6, 16, 12));
    mk('knee' + s, new THREE.SphereGeometry(9.5, 16, 12));
    mk('elbow' + s, new THREE.SphereGeometry(6.6, 16, 12));
    mk('shoulder' + s, new THREE.SphereGeometry(11.5, 18, 14));
  }
  // törzs: mellkas és has-medence egy-egy formált testként
  const chestPts = [];
  for (let i = 0; i <= 16; i++) { const s = i / 16; chestPts.push(new THREE.Vector2(16 + 9 * Math.sin(Math.PI * Math.min(1, s * 1.15)) * (s < 0.85 ? 1 : 0.6), s)); }
  chestPts.unshift(new THREE.Vector2(0.01, 0)); chestPts.push(new THREE.Vector2(6, 1));
  mk('chest', new THREE.LatheGeometry(chestPts, 28));
  const absPts = [];
  for (let i = 0; i <= 14; i++) { const s = i / 14; absPts.push(new THREE.Vector2(17 + 3 * Math.sin(Math.PI * s) - 2 * s, s)); }
  absPts.unshift(new THREE.Vector2(0.01, 0)); absPts.push(new THREE.Vector2(0.01, 1));
  mk('abs', new THREE.LatheGeometry(absPts, 28));
  mk('pelvis', new THREE.SphereGeometry(20, 24, 18));
  mk('neck', limbGeo(5.5, 5, 0.5, 0.5));
  const head = mk('head', new THREE.SphereGeometry(13.5, 28, 22));
  head.scale.set(1, 1.2, 0.95);
  return parts;
}

/** Gép: platformok, sín, kocsi, rugók, fogantyúk. */
function buildMachine(scene) {
  const g = new THREE.Group();
  const box = (w, h, d, x, y, z, color, rough = 0.7) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: rough }));
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m;
  };
  const H = FLOOR - TOP;
  box(960, 10, 70, 500, 5, 0, 0x8d95a1);
  box(136, H - 20, 70, 116, (H - 20) / 2 + 8, 0, 0xd3d7de);
  box(136, H - 20, 70, 884, (H - 20) / 2 + 8, 0, 0xd3d7de);
  box(160, 12, 76, 120, H - 6, 0, 0x3b414b, 0.5);
  box(160, 12, 76, 880, H - 6, 0, 0x3b414b, 0.5);
  for (const z of [-30, 30]) box(640, 8, 8, 500, H - 52, z, 0x9aa0a6, 0.4);
  const car = new THREE.Group();
  const cb = new THREE.Mesh(new THREE.BoxGeometry(CW, 18, 74), new THREE.MeshStandardMaterial({ color: 0x5b3fa0, roughness: 0.55 }));
  cb.position.set(CX0 + CW / 2, H - 9, 0); cb.castShadow = true; cb.receiveShadow = true; car.add(cb);
  for (const u of [44, 162, 281]) { const s = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 74), new THREE.MeshStandardMaterial({ color: 0xff6b6b })); s.position.set(CX0 + u, H + 0.6, 0); car.add(s); }
  g.add(car);
  // fogantyúk
  const handle = (x, y) => {
    for (const z of [-28, 28]) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.5, 58, 10), new THREE.MeshStandardMaterial({ color: 0x59606b, metalness: 0.6, roughness: 0.3 }));
      m.position.set(x + (x < 500 ? 8 : -8), H + 26, z); m.rotation.z = x < 500 ? 0.25 : -0.25; g.add(m);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 64, 12), new THREE.MeshStandardMaterial({ color: 0x2b2f36, roughness: 0.4 }));
    bar.rotation.x = Math.PI / 2; bar.position.set(x, FLOOR - y, 0); g.add(bar);
  };
  handle(62, 238); handle(938, 238);
  const springs = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 1, 8), new THREE.MeshStandardMaterial({ color: i ? 0x222222 : 0xeeeeee, roughness: 0.5 }));
    m.rotation.z = Math.PI / 2; g.add(m); springs.push({ m, z: -16 + i * 16 });
  }
  scene.add(g);
  return { car, springs, H };
}

/**
 * 3D animáció beillesztése. Visszaad: { destroy }.
 */
export function mountAnimation3D(host, ex, { period = 8000 } = {}) {
  const spec = SPECS[ex.id] || fallbackSpec(ex);
  const fn = poseFn(spec);
  const mus = musclesOf(ex);
  const W = host.clientWidth || 640, Hh = Math.round(W * 0.56);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setSize(W, Hh);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.innerHTML = '';
  host.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'width:100%;height:auto;display:block;border-radius:14px;touch-action:none';

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x26282c);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x404048, 1.4));
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(300, 700, 600); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -700, right: 700, top: 500, bottom: -300, near: 10, far: 2000 });
  key.target.position.set(500, 100, 0); scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xbfd4ff, 0.9); rim.position.set(-400, 300, -500); scene.add(rim);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3000, 2000), new THREE.MeshStandardMaterial({ color: 0x33363b, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const camera = new THREE.PerspectiveCamera(32, W / Hh, 10, 5000);
  const target = new THREE.Vector3(440, 190, 0);
  let yaw = 0.7, pitch = 0.18, dist = 1050;
  const placeCam = () => {
    camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
    camera.lookAt(target);
  };
  placeCam();

  const mach = buildMachine(scene);
  const F = buildFigure(scene);
  // dolgozó izmok színe
  const tint = (part, keys) => {
    const k = keys.find((q) => mus.primary.has(q)) ? WORK : keys.find((q) => mus.secondary.has(q)) ? WORK2 : null;
    if (k) for (const s of ['L', 'R', '']) F[part + s]?.material.color.setHex(k);
  };
  tint('thigh', ['quads', 'hams', 'adductors', 'abductors']); tint('shin', ['calves']);
  tint('upper', ['biceps', 'triceps']); tint('shoulder', ['delts', 'reardelts']);
  tint('chest', ['chest', 'lats', 'upperback']); tint('abs', ['abs', 'core', 'obliques', 'erectors']);
  tint('pelvis', ['glutes', 'glutemed', 'hipflex']);

  const HIPW = 13, SHW = 24;
  const draw = (t) => {
    const p = fn(t);
    mach.car.position.x = p.c;
    for (const s of mach.springs) {
      const x0 = 150, x1 = CX0 + p.c + 30;
      s.m.position.set((x0 + x1) / 2, mach.H - 24, s.z); s.m.scale.set(1, x1 - x0, 1);
    }
    if (p.kind !== 'side') return;
    const [hip2, sh2, nk2] = p.body[0];
    const spine = new THREE.Vector3().subVectors(V(sh2), V(hip2)).normalize();
    let fr = new THREE.Vector3(-spine.y, spine.x, 0);
    // anim.js oldalirány-konvenció → elülső irány
    let f2 = { x: -(sh2.y - hip2.y), y: sh2.x - hip2.x };
    const l = Math.hypot(f2.x, f2.y) || 1; f2 = { x: f2.x / l, y: f2.y / l };
    if (p.dir < 0) f2 = { x: -f2.x, y: -f2.y };
    if (p.supine) f2 = { x: -f2.x, y: -f2.y };
    fr = new THREE.Vector3(f2.x, -f2.y, 0).normalize();
    const legs = [[p.near[0], HIPW, 'L'], [p.far[0], -HIPW, 'R']];
    const arms = [[p.near[1], SHW, 'L'], [p.far[1], -SHW, 'R']];
    const FAR = { x: 5, y: -5 };
    for (const [L0, z, s] of legs) {
      const L = z < 0 ? L0.map((q, i) => (L0 === p.far[0] && p.far[0] && i > 0 ? q : q)) : L0;
      const off = z < 0 && p.far[0] ? FAR : { x: 0, y: 0 };
      const P = L.map((q, i) => V(i === 0 ? q : { x: q.x - off.x, y: q.y - off.y }, z));
      place(F['thigh' + s], P[0], P[1], fr);
      place(F['shin' + s], P[1], P[2], fr.clone().negate());
      if (P[3]) place(F['foot' + s], P[2], P[3], null);
      F['knee' + s].position.copy(P[1]);
    }
    for (const [A0, z, s] of arms) {
      const off = z < 0 && p.far[1] ? FAR : { x: 0, y: 0 };
      const P = A0.map((q, i) => V(i === 0 ? q : { x: q.x - off.x, y: q.y - off.y }, z));
      place(F['upper' + s], P[0], P[1], fr);
      place(F['fore' + s], P[1], P[2], fr);
      F['elbow' + s].position.copy(P[1]);
      F['hand' + s].position.copy(P[2]);
      F['shoulder' + s].position.copy(P[0]).add(spine.clone().multiplyScalar(-2));
    }
    const hip = V(hip2), sh = V(sh2), nk = V(nk2);
    const mid = hip.clone().lerp(sh, 0.45);
    place(F.abs, hip.clone().add(spine.clone().multiplyScalar(4)), mid, fr, 0.72);
    place(F.chest, mid, sh.clone().add(spine.clone().multiplyScalar(6)), fr, 1.45);
    F.chest.scale.x = 0.82;
    F.abs.scale.x = 0.78;
    F.pelvis.position.copy(hip); F.pelvis.scale.set(1, 0.85, 1.05);
    place(F.neck, sh.clone().add(spine.clone().multiplyScalar(2)), nk.clone().add(spine.clone().multiplyScalar(4)), fr);
    F.head.position.copy(V(p.head));
    F.head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(V(p.head), nk).normalize());
  };

  // vonszolással forgatható nézet
  let drag = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; });
  window.addEventListener('pointerup', () => { drag = null; });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    yaw = drag.yaw - (e.clientX - drag.x) * 0.006;
    pitch = Math.max(0.02, Math.min(1.1, drag.pitch + (e.clientY - drag.y) * 0.004));
    placeCam();
  });

  const ease = (x) => x * x * (3 - 2 * x);
  let raf = 0, start = performance.now();
  const loop = (now) => {
    if (!host.isConnected) return;
    const ph = ((now - start) % period) / period;
    const t = ph < 0.44 ? ease(ph / 0.44) : ph < 0.5 ? 1 : ph < 0.94 ? 1 - ease((ph - 0.5) / 0.44) : 0;
    draw(t);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
  return { draw: (t) => { draw(t); renderer.render(scene, camera); }, destroy() { cancelAnimationFrame(raf); renderer.dispose(); } };
}
