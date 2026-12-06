// Teljes 3D emberi test modell (minden gyakorlathoz): arányos, izomdomborzatú, ízületekkel tagolt alak.
// A test mérettáblák valós arányok (m), a Canvában készült körbeforgatós modell-lap szerint (8 fej magas, atlétikus férfi).
// Használat:
//   const body = createBody(THREE);             // body.root a jelenetbe tehető
//   body.pose(J, { front })                     // J: ízületi pontok (Vector3), lásd POSE_KEYS
//   body.tint({ quads: 'p', glutes: 's' })      // dolgozó izmok: 'p' = fő (piros), 's' = másodlagos
//   body.defaultPose()                          // álló A-póz
// A szegmensek hossza a pózhoz igazodik (nyúlás nélküli, hossz szerint skálázott), a vastagság egységes.

const BASE = 0xc9c5c1, WORK_P = 0xe0453a, WORK_S = 0xe99a7c;

// Keresztmetszet-táblák: [s (0..1 a szegmens mentén), rx (oldalirány), rz (elöl-hátul), cz (előre tolás)]
const PROFILES = {
  thigh: { L: 0.44, st: [[0, .108, .112, 0], [.12, .110, .116, .006], [.3, .100, .108, .014], [.55, .082, .088, .012], [.82, .064, .070, .006], [1, .052, .056, 0]] },
  shin: { L: 0.42, st: [[0, .052, .056, 0], [.12, .056, .064, -.006], [.28, .058, .070, -.014], [.5, .048, .056, -.010], [.78, .036, .040, -.004], [1, .031, .036, 0]] },
  upper: { L: 0.30, st: [[0, .056, .058, 0], [.22, .060, .062, .002], [.5, .052, .056, .004], [.8, .040, .043, 0], [1, .036, .038, 0]] },
  fore: { L: 0.26, st: [[0, .038, .041, 0], [.2, .043, .046, 0], [.55, .033, .036, 0], [1, .025, .022, 0]] },
  torso: { L: 0.60, st: [[0, .128, .098, -.004], [.09, .156, .114, -.010], [.22, .146, .108, -.002], [.38, .126, .097, .004], [.52, .146, .104, .008], [.67, .186, .118, .012], [.82, .212, .122, .012], [.93, .184, .104, .006], [1, .098, .074, 0]] },
  pelvis: { L: 0.20, st: [[0, .125, .105, -.006], [.3, .152, .118, -.008], [.65, .150, .112, 0], [1, .135, .100, 0]] },
  abdomen: { L: 0.20, st: [[0, .135, .100, 0], [.5, .132, .096, .004], [1, .142, .102, .004]] },
  chest: { L: 0.32, st: [[0, .142, .102, .004], [.25, .160, .114, .010], [.55, .178, .122, .016], [.82, .165, .108, .010], [1, .105, .078, 0]] },
  neck: { L: 0.10, st: [[0, .056, .058, 0], [1, .050, .052, .004]] },
  hand: { L: 0.19, st: [[0, .028, .020, 0], [.25, .046, .022, 0], [.6, .046, .020, 0], [.85, .036, .016, 0], [1, .010, .008, 0]] },
  foot: { L: 0.24, st: [[0, .036, .040, 0], [.3, .044, .036, 0], [.65, .050, .024, -.002], [.92, .044, .016, -.004], [1, .020, .008, 0]] },
};

// Mely szegmens melyik izomcsoportot viseli elöl ('f') és hátul ('b')
const MUSCLE_MAP = {
  thigh: { f: ['quads', 'hipflex'], b: ['hams'], s: ['adductors', 'abductors'] },
  shin: { f: [], b: ['calves'] },
  upper: { f: ['biceps'], b: ['triceps'] },
  fore: { f: [], b: [] },
  pelvis: { f: ['hipflex'], b: ['glutes', 'glutemed'], s: ['glutemed', 'abductors'] },
  abdomen: { f: ['abs', 'core'], b: ['erectors'], s: ['obliques'] },
  chest: { f: ['chest'], b: ['lats', 'upperback'], s: ['lats'] },
};

export const POSE_KEYS = ['hipC', 'waist', 'neckBase', 'head', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR', 'toL', 'toR'];

export function createBody(THREE) {
  const root = new THREE.Group();
  const segs = {};

  function loftGeometry(prof) {
    const RAD = 28, st = prof.st;
    const pos = [], col = [], idx = [], ang = [], zone = [];
    const base = new THREE.Color(BASE);
    for (let i = 0; i < st.length; i++) {
      const [s, rx, rz, cz] = st[i];
      for (let k = 0; k < RAD; k++) {
        const a = (k / RAD) * Math.PI * 2;
        // szuperellipszis: izmosabb, nem tökéletes ellipszis
        const c = Math.cos(a), sn = Math.sin(a);
        const e = 2.3;
        const px = Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * rx;
        const pz = Math.sign(sn) * Math.pow(Math.abs(sn), 2 / e) * rz + cz;
        pos.push(px, s * prof.L, pz);
        col.push(base.r, base.g, base.b);
        ang.push(sn); zone.push(s);
      }
    }
    for (let i = 0; i < st.length - 1; i++) for (let k = 0; k < RAD; k++) {
      const a = i * RAD + k, b = i * RAD + ((k + 1) % RAD), c = (i + 1) * RAD + k, d = (i + 1) * RAD + ((k + 1) % RAD);
      idx.push(a, c, b, b, c, d);
    }
    // lezárás (a végek lekerekítése gömbökkel történik, itt egyszerű sapka)
    for (const [ring, flip] of [[0, false], [st.length - 1, true]]) {
      const ci = pos.length / 3;
      pos.push(0, st[ring][0] * prof.L, st[ring][3]); col.push(base.r, base.g, base.b); ang.push(0); zone.push(st[ring][0]);
      for (let k = 0; k < RAD; k++) {
        const a = ring * RAD + k, b = ring * RAD + ((k + 1) % RAD);
        flip ? idx.push(ci, b, a) : idx.push(ci, a, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('side', new THREE.Float32BufferAttribute(ang, 1));
    g.setAttribute('zone', new THREE.Float32BufferAttribute(zone, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  const mat = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.02 });
  function addSeg(name, profName) {
    const prof = PROFILES[profName];
    const mesh = new THREE.Mesh(loftGeometry(prof), mat());
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    segs[name] = { mesh, prof, kind: profName, nominal: prof.L };
  }
  const ball = (name, r, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 18), new THREE.MeshStandardMaterial({ color: BASE, roughness: 0.58 }));
    m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; root.add(m); segs[name] = { mesh: m, ball: true };
  };

  for (const s of ['L', 'R']) {
    addSeg('thigh' + s, 'thigh'); addSeg('shin' + s, 'shin'); addSeg('foot' + s, 'foot');
    addSeg('upper' + s, 'upper'); addSeg('fore' + s, 'fore'); addSeg('hand' + s, 'hand');
    ball('knee' + s, 0.058); ball('elbow' + s, 0.042); ball('delt' + s, 0.074, 1, 1.15, 1); ball('ankle' + s, 0.036); ball('wrist' + s, 0.026);
    ball('glute' + s, 0.085, 0.95, 1, 0.9); ball('thumb' + s, 0.014, 1, 2.2, 1);
    ball('calfTop' + s, 0.0); // helyfoglaló, hogy a kulcsok szimmetrikusak maradjanak
  }
  addSeg('torso', 'torso'); addSeg('neck', 'neck');
  for (const q of ['L', 'R']) { ball('pec' + q, 0.07, 1.5, 0.85, 0.34); ball('trap' + q, 0.05, 1.5, 0.8, 1.1); }
  ball('head', 0.1, 0.78, 1.12, 0.94);
  ball('nose', 0.016, 1, 1.3, 1.3); ball('earL', 0.02, 0.5, 1.2, 1); ball('earR', 0.02, 0.5, 1.2, 1);
  ball('jaw', 0.05, 0.9, 0.7, 0.9);
  ball('chestTop', 0.0);

  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

  /** Szegmens a→b közé; front: az elülső oldal iránya (a tengelyre merőlegesre vetítve). */
  function place(seg, a, b, front, thick = 1) {
    const y = b.clone().sub(a); const L = y.length() || 1e-6; y.divideScalar(L);
    let z = (front || V3(0, 0, 1)).clone(); z.sub(y.clone().multiplyScalar(z.dot(y)));
    if (z.lengthSq() < 1e-8) z = Math.abs(y.z) < 0.9 ? V3(0, 0, 1) : V3(1, 0, 0);
    z.normalize();
    const x = new THREE.Vector3().crossVectors(y, z).normalize();
    const m = new THREE.Matrix4().makeBasis(x, y, z);
    seg.mesh.quaternion.setFromRotationMatrix(m);
    seg.mesh.position.copy(a);
    seg.mesh.scale.set(thick, L / seg.nominal, thick);
  }
  const ballAt = (name, p, sc = 1) => { segs[name].mesh.position.copy(p); if (sc !== 1) segs[name].mesh.scale.multiplyScalar(sc); };

  let current = null;
  /**
   * Póz beállítása ízületi pontokból (m, Y fel). opts: front (a test eleje), fronts: {thighL, shinL…} szegmensenkénti elülső irány,
   * thick: vastagság-szorzó (a modell tetszőleges méretre skálázható, a hosszat a pontok adják).
   */
  function pose(J, opts = {}) {
    current = J;
    const F = opts.front || V3(0, 0, 1);
    const fr = (k) => (opts.fronts && opts.fronts[k]) || F;
    const th = opts.thick || 1;
    const up = J.neckBase.clone().sub(J.hipC).normalize();
    // törzs: medence, has, mellkas
    place(segs.torso, J.hipC.clone().sub(up.clone().multiplyScalar(0.07 * th)), J.neckBase.clone().add(up.clone().multiplyScalar(0.025 * th)), fr('torso'), th);
    const tlen = J.neckBase.clone().sub(J.hipC).length();
    for (const [q, sg] of [['L', 1], ['R', -1]]) {
      const base = J.hipC.clone().add(up.clone().multiplyScalar(tlen * 0.79));
      const side = new THREE.Vector3().crossVectors(up, F).normalize().multiplyScalar(-sg * 0.082 * th);
      segs['pec' + q].mesh.position.copy(base).add(side).add(F.clone().multiplyScalar(0.112 * th));
      segs['pec' + q].mesh.quaternion.setFromUnitVectors(V3(0, 0, 1), F.clone().normalize());
      segs['pec' + q].mesh.scale.setScalar(th);
      segs['trap' + q].mesh.position.copy(J.neckBase).add(side.clone().multiplyScalar(0.8)).add(up.clone().multiplyScalar(-0.012 * th)).add(F.clone().multiplyScalar(-0.03 * th));
      segs['trap' + q].mesh.scale.setScalar(th);
    }
    place(segs.neck, J.neckBase.clone().sub(up.clone().multiplyScalar(0.005)), J.head.clone().sub(J.neckBase).multiplyScalar(0.55).add(J.neckBase), fr('head'), th);
    // fej: a nyak irányába áll
    const hd = J.head.clone().sub(J.neckBase).normalize();
    const headC = J.neckBase.clone().add(J.head.clone().sub(J.neckBase).multiplyScalar(0.92)).add(hd.clone().multiplyScalar(0.07 * th));
    const hz = fr('head').clone(); hz.sub(hd.clone().multiplyScalar(hz.dot(hd))).normalize();
    const hx = new THREE.Vector3().crossVectors(hd, hz).normalize();
    const hq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(hx, hd, hz));
    for (const [n, off] of [['head', V3(0, 0, 0)], ['nose', V3(0, -0.012, 0.092)], ['earL', V3(0.074, -0.004, -0.004)], ['earR', V3(-0.074, -0.004, -0.004)], ['jaw', V3(0, -0.062, 0.03)]]) {
      segs[n].mesh.quaternion.copy(hq);
      segs[n].mesh.position.copy(headC).add(off.multiplyScalar(th).applyQuaternion(hq));
    }
    segs.head.mesh.scale.set(0.78 * th, 1.12 * th, 0.94 * th);
    // végtagok
    for (const s of ['L', 'R']) {
      const sg = s === 'L' ? 1 : -1;
      place(segs['thigh' + s], J['hip' + s], J['kn' + s], fr('thigh' + s), th);
      place(segs['shin' + s], J['kn' + s], J['an' + s], fr('shin' + s), th);
      const toe = J['to' + s];
      place(segs['foot' + s], J['an' + s], toe, fr('foot' + s) || V3(0, 1, 0), th);
      place(segs['upper' + s], J['sh' + s], J['el' + s], fr('upper' + s), th);
      place(segs['fore' + s], J['el' + s], J['wr' + s], fr('fore' + s), th);
      const hdir = J['wr' + s].clone().sub(J['el' + s]).normalize();
      place(segs['hand' + s], J['wr' + s], J['wr' + s].clone().add(hdir.multiplyScalar(0.18 * th)), fr('hand' + s), th);
      for (const [n, p, sc] of [['knee', J['kn' + s], th], ['elbow', J['el' + s], th], ['ankle', J['an' + s], th], ['wrist', J['wr' + s], th]]) {
        segs[n + s].mesh.position.copy(p); segs[n + s].mesh.scale.setScalar(sc);
      }
      const shp = J['sh' + s].clone().add(up.clone().multiplyScalar(0.008 * th)).add(F.clone().multiplyScalar(0.0));
      segs['delt' + s].mesh.position.copy(shp); segs['delt' + s].mesh.scale.set(th, 1.15 * th, th);
      const gl = J['hip' + s].clone().add(F.clone().multiplyScalar(-0.06 * th)).add(up.clone().multiplyScalar(0.035 * th));
      segs['glute' + s].mesh.position.copy(gl); segs['glute' + s].mesh.scale.set(th, th, 1.05 * th);
      segs['thumb' + s].mesh.visible = false; segs['calfTop' + s].mesh.visible = false;
    }
    segs.chestTop.mesh.visible = false;
  }

  /** Álló A-póz (arccal +Z felé, Y fel), valós arányok szerint. */
  function defaultPose() {
    const hipY = 0.94;
    const J = {
      hipC: V3(0, hipY, 0), waist: V3(0, hipY + 0.20, 0), neckBase: V3(0, hipY + 0.52, 0), head: V3(0, hipY + 0.62, 0),
      shL: V3(0.225, hipY + 0.46, 0), shR: V3(-0.225, hipY + 0.46, 0),
      elL: V3(0.33, hipY + 0.19, 0.0), elR: V3(-0.33, hipY + 0.19, 0.0),
      wrL: V3(0.43, hipY - 0.05, 0.02), wrR: V3(-0.43, hipY - 0.05, 0.02),
      hipL: V3(0.095, hipY - 0.03, 0), hipR: V3(-0.095, hipY - 0.03, 0),
      knL: V3(0.10, 0.50, 0.012), knR: V3(-0.10, 0.50, 0.012),
      anL: V3(0.105, 0.08, 0), anR: V3(-0.105, 0.08, 0),
      toL: V3(0.115, 0.03, 0.17), toR: V3(-0.115, 0.03, 0.17),
    };
    pose(J, { fronts: { footL: V3(0, 1, 0), footR: V3(0, 1, 0) } });
    return J;
  }

  /** Dolgozó izmok színezése. mc: { izomkulcs: 'p' | 's' } */
  function tint(mc = {}) {
    const cP = new THREE.Color(WORK_P), cS = new THREE.Color(WORK_S), cB = new THREE.Color(BASE);
    const pick = (keys) => (keys || []).some((k) => mc[k] === 'p') ? cP : (keys || []).some((k) => mc[k] === 's') ? cS : null;
    for (const seg of Object.values(segs)) {
      if (seg.ball) continue;
      const g = seg.mesh.geometry, c = g.attributes.color, sd = g.attributes.side, zn = g.attributes.zone;
      const mm = MUSCLE_MAP[seg.kind] || { f: [], b: [] };
      const fc = pick(mm.f) || cB, bc = pick(mm.b) || cB, sc = pick(mm.s);
      const T = seg.kind === 'torso' ? {
        fr: [[0, .13, pick(['hipflex'])], [.13, .63, pick(['abs', 'core'])], [.63, 1, pick(['chest'])]],
        bk: [[0, .16, pick(['glutes'])], [.16, .52, pick(['erectors'])], [.52, 1, pick(['lats', 'upperback'])]],
        sd: [[.25, .62, pick(['obliques'])], [.5, .92, pick(['lats'])]],
      } : null;
      const zoneCol = (list, z) => { for (const [a0, a1, cc] of list) if (z >= a0 && z < a1) return cc; return null; };
      for (let i = 0; i < c.count; i++) {
        const s0 = sd.getX(i), z = zn.getX(i);
        let col;
        if (T) col = (s0 > 0.25 ? zoneCol(T.fr, z) : s0 < -0.25 ? zoneCol(T.bk, z) : zoneCol(T.sd, z)) || cB;
        else col = s0 > 0.25 ? fc : s0 < -0.25 ? bc : (sc || cB);
        c.setXYZ(i, col.r, col.g, col.b);
      }
      c.needsUpdate = true;
    }
    for (const q of ['L', 'R']) { segs['pec' + q].mesh.material.color.copy(pick(['chest']) || cB); segs['trap' + q].mesh.material.color.copy(pick(['upperback']) || cB); }
    const dm = pick(['delts', 'reardelts']);
    for (const s of ['L', 'R']) segs['delt' + s].mesh.material.color.copy(dm || cB);
    const gm = pick(['glutes', 'glutemed']);
    for (const s of ['L', 'R']) segs['glute' + s].mesh.material.color.copy(gm || cB);
  }

  return { root, segs, pose, defaultPose, tint, POSE_KEYS };
}
