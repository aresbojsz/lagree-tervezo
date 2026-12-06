// Anatómiai (izomtérképes) figura az animációkhoz – a Canvában tervezett referenciamodell alapján:
// vörösesbarna izomrostok, világos inak, a dolgozó izmok élénkpirosan világítanak.
// Bemenet: az anim.js pózja (oldal- vagy szemből nézet), kimenet: SVG-szöveg.

const P = (x, y) => ({ x, y });
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const mul = (a, k) => P(a.x * k, a.y * k);
const len = (a) => Math.hypot(a.x, a.y);
const unit = (a) => { const l = len(a) || 1; return P(a.x / l, a.y / l); };
const lerpP = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const perp = (v) => P(-v.y, v.x);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const r1 = (v) => Math.round(v * 10) / 10;
const f1 = (p) => `${r1(p.x)} ${r1(p.y)}`;

export const PAL = {
  muscle: '#a94a3c', muscleDark: '#7e3027', fiber: '#d2826f',
  far: '#8a4a42', farDark: '#5e2c26', farFiber: '#a86a5e',
  tendon: '#ecd9bf', tendonDark: '#b59b7a',
  primary: '#ff2a1f', secondary: '#ff8a4d', glow: '#ffd23f',
};

/** Normális a→b szakaszra, amely a ref vektor felé néz. */
function sideN(a, b, ref) { let n = unit(perp(sub(b, a))); if (dot(n, ref) < 0) n = mul(n, -1); return n; }

/**
 * Végtagszakasz körvonala két félre bontva (elülső és hátsó izomhas).
 * w: [kezdő félszélesség, vég félszélesség], bf/bb: elülső/hátsó izomhas domborulata, pk: a has csúcsa (0..1).
 */
function halves(a, b, n, w, bf, bb, pk = 0.4) {
  const N = 9;
  const front = [], back = [], axis = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    const c = lerpP(a, b, s);
    const base = w[0] + (w[1] - w[0]) * s;
    const bell = s < pk ? Math.sin((Math.PI / 2) * (s / pk)) : Math.cos((Math.PI / 2) * ((s - pk) / (1 - pk)));
    front.push(add(c, mul(n, base + bf * bell)));
    back.push(add(c, mul(n, -(base + bb * bell))));
    axis.push(c);
  }
  return { front, back, axis };
}
const smooth = (pts) => {
  let d = `M${f1(pts[0])}`;
  for (let i = 1; i < pts.length - 1; i++) d += `Q${f1(pts[i])} ${f1(lerpP(pts[i], pts[i + 1], 0.5))}`;
  return d + `L${f1(pts[pts.length - 1])}`;
};
const halfPath = (side, axis) => `${smooth(side)}L${f1(axis[axis.length - 1])}L${f1(axis[0])}Z`;
const fullPath = (h) => `${smooth(h.front)}L${[...h.back].reverse().map(f1).join('L')}Z`;

function fibers(h, col, op, k = 3) {
  let o = '';
  for (let j = 1; j <= k; j++) {
    const t = j / (k + 1);
    const pa = h.front.map((p, i) => lerpP(h.back[i], p, t)).slice(1, -1);
    o += `<path d="${smooth(pa)}" stroke="${col}" stroke-width="1.3" fill="none" opacity="${op}"/>`;
  }
  return o;
}

/** Izomszín: dolgozó izom (fő/másodlagos) vagy alap. */
function mcol(mc, key, far) {
  const c = key ? mc(key) : null;
  if (c === 'p') return PAL.primary;
  if (c === 's') return PAL.secondary;
  return far ? PAL.far : PAL.muscle;
}

/** Egy szegmens rajza: körvonal, két izomfél, rostok, kiemelés. */
function segment(a, b, n, w, bf, bb, keys, mc, far, pk, pulse) {
  const h = halves(a, b, n, w, bf, bb, pk);
  const outline = far ? PAL.farDark : PAL.muscleDark;
  let o = `<path d="${fullPath(h)}" fill="${outline}" stroke="${outline}" stroke-width="4" stroke-linejoin="round"/>`;
  const cf = mcol(mc, keys[0], far), cb = mcol(mc, keys[1], far);
  o += `<path d="${halfPath(h.front, h.axis)}" fill="${cf}"/>`;
  o += `<path d="${halfPath(h.back, h.axis)}" fill="${cb}"/>`;
  o += fibers(h, far ? PAL.farFiber : PAL.fiber, far ? 0.35 : 0.45);
  for (const [i, key] of keys.entries()) {
    if (key && mc(key) === 'p') {
      const side = i === 0 ? h.front : h.back;
      o += `<path d="${halfPath(side, h.axis)}" fill="${PAL.glow}" opacity="${(0.12 + 0.28 * pulse).toFixed(2)}"/>`;
    }
  }
  return o;
}
const joint = (c, r, col, stroke) => `<circle cx="${r1(c.x)}" cy="${r1(c.y)}" r="${r}" fill="${col}" stroke="${stroke}" stroke-width="2.5"/>`;

function leg(L, front, mc, far, pulse) {
  const [hip, knee, ankle, toe] = L;
  const th = sub(knee, hip), sh = sub(ankle, knee);
  const bent = Math.abs(cross(unit(th), unit(sh))) > 0.2;
  const nq = bent ? sideN(hip, knee, mul(sh, -1)) : sideN(hip, knee, front);
  const nc = toe ? sideN(knee, ankle, sub(ankle, toe)) : sideN(knee, ankle, mul(nq, -1));
  let o = '';
  o += segment(knee, ankle, mul(nc, -1), [7, 4], 1.5, 7, [null, 'calves'], mc, far, 0.28, pulse);
  o += segment(hip, knee, nq, [12, 7], 4.5, 3.5, ['quads', 'hams'], mc, far, 0.4, pulse);
  // belső/külső comb: vékony sáv a comb közepén
  const ad = mc('adductors') || mc('abductors');
  if (ad) o += `<path d="M${f1(lerpP(hip, knee, 0.2))}L${f1(lerpP(hip, knee, 0.8))}" stroke="${ad === 'p' ? PAL.primary : PAL.secondary}" stroke-width="7" stroke-linecap="round" opacity="${far ? 0.6 : 0.95}"/>`;
  o += joint(knee, 7, far ? PAL.farFiber : PAL.tendon, far ? PAL.farDark : PAL.tendonDark);
  if (toe) {
    const heel = add(ankle, mul(unit(sub(ankle, toe)), 7));
    o += `<path d="M${f1(heel)}L${f1(toe)}" stroke="${far ? PAL.farDark : PAL.tendonDark}" stroke-width="13" stroke-linecap="round"/>`;
    o += `<path d="M${f1(heel)}L${f1(toe)}" stroke="${far ? PAL.farFiber : PAL.tendon}" stroke-width="9" stroke-linecap="round"/>`;
  }
  return o;
}

function arm(A, front, mc, far, pulse) {
  const [sh, el, hand] = A;
  const bent = Math.abs(cross(unit(sub(el, sh)), unit(sub(hand, el)))) > 0.2;
  const nb = bent ? sideN(sh, el, sub(hand, el)) : sideN(sh, el, front);
  let o = '';
  const nf = sideN(el, hand, nb);
  o += segment(el, hand, nf, [6, 4], 2, 2, [null, null], mc, far, 0.3, pulse);
  o += segment(sh, el, nb, [8, 5], 3.5, 4, ['biceps', 'triceps'], mc, far, 0.45, pulse);
  o += joint(el, 5, far ? PAL.farFiber : PAL.tendon, far ? PAL.farDark : PAL.tendonDark);
  const hd = add(hand, mul(unit(sub(hand, el)), 5));
  o += `<circle cx="${r1(hd.x)}" cy="${r1(hd.y)}" r="7.5" fill="${far ? PAL.farFiber : PAL.tendon}" stroke="${far ? PAL.farDark : PAL.tendonDark}" stroke-width="2.5"/>`;
  return o;
}

/** Törzs oldalnézetből: medence, has/mell elöl, hátizmok hátul, far. */
function torso(hip, sh, front, mc, pulse) {
  const spine = unit(sub(sh, hip));
  const L = len(sub(sh, hip));
  const pt = (s, f) => add(add(hip, mul(spine, L * s)), mul(front, f));
  // körvonal: elöl has → mellkas, hátul far → hát
  const frontLine = [pt(-0.1, 12), pt(0.12, 17), pt(0.35, 16), pt(0.58, 20), pt(0.8, 25), pt(0.97, 18), pt(1.08, 7)];
  const backLine = [pt(1.08, -9), pt(0.97, -21), pt(0.75, -23), pt(0.5, -17), pt(0.3, -14), pt(0.08, -24), pt(-0.12, -16)];
  const body = `${smooth(frontLine)}L${smooth(backLine).slice(1)}Z`;
  let o = `<path d="${body}" fill="${PAL.muscle}" stroke="${PAL.muscleDark}" stroke-width="4.5" stroke-linejoin="round"/>`;
  const C = (k) => (mc(k) === 'p' ? PAL.primary : mc(k) === 's' ? PAL.secondary : null);
  const region = (pts, col) => `<path d="${smooth([...pts, pts[0]])}Z" fill="${col}"/>`;
  const glowR = (pts, k) => (mc(k) === 'p' ? `<path d="${smooth([...pts, pts[0]])}Z" fill="${PAL.glow}" opacity="${(0.12 + 0.28 * pulse).toFixed(2)}"/>` : '');
  const R = {
    abs: [pt(0.05, 9), pt(0.1, 15), pt(0.4, 14), pt(0.62, 15), pt(0.62, 5), pt(0.3, 4)],
    obliques: [pt(0.1, 3), pt(0.3, 10), pt(0.55, 10), pt(0.6, 0), pt(0.35, -6), pt(0.12, -5)],
    chest: [pt(0.64, 15), pt(0.8, 20), pt(0.96, 13), pt(0.92, 4), pt(0.68, 5)],
    erectors: [pt(0.0, -12), pt(0.25, -13), pt(0.5, -12), pt(0.5, -5), pt(0.2, -5)],
    lats: [pt(0.42, -12), pt(0.7, -17), pt(0.88, -14), pt(0.82, -3), pt(0.5, -3)],
    upperback: [pt(0.82, -16), pt(0.98, -16), pt(1.06, -6), pt(0.9, -4)],
    glutes: [pt(-0.1, -12), pt(0.08, -21), pt(0.2, -14), pt(0.12, -4), pt(-0.04, -3)],
    glutemed: [pt(0.06, -6), pt(0.18, -10), pt(0.2, 0), pt(0.08, 2)],
    hipflex: [pt(-0.02, 8), pt(0.1, 12), pt(0.12, 4), pt(0.0, 2)],
  };
  // anatómiai rajzolat az alapon
  o += `<path d="${smooth([pt(0.08, 13), pt(0.35, 12), pt(0.6, 13)])}" stroke="${PAL.tendon}" stroke-width="1.6" fill="none" opacity=".7"/>`;
  for (const s of [0.22, 0.38, 0.52]) o += `<path d="M${f1(pt(s, 5))}L${f1(pt(s, 14))}" stroke="${PAL.tendon}" stroke-width="1.4" opacity=".55"/>`;
  o += `<path d="${smooth([pt(0.02, -6), pt(0.5, -8), pt(0.95, -6)])}" stroke="${PAL.tendon}" stroke-width="2" fill="none" opacity=".6"/>`;
  for (const [k, pts] of Object.entries(R)) {
    const ck = k === 'abs' ? (C('abs') || C('core')) : C(k);
    if (ck) o += region(pts, ck) + glowR(pts, k === 'abs' && mc('core') === 'p' ? 'core' : k);
  }
  return o;
}

function headSVG(head, spine, face, r, col = PAL.muscle) {
  const nose = add(add(head, mul(face, r + 4)), mul(spine, -2));
  const chin = add(add(head, mul(face, r * 0.55)), mul(spine, -r * 0.9));
  let o = `<circle cx="${r1(head.x)}" cy="${r1(head.y)}" r="${r}" fill="${col}" stroke="${PAL.muscleDark}" stroke-width="4"/>`;
  o += `<path d="M${f1(add(head, mul(face, r * 0.6)))}Q${f1(nose)} ${f1(chin)}" fill="${col}" stroke="${PAL.muscleDark}" stroke-width="3"/>`;
  // koponyatető (világos) és fül
  o += `<path d="M${f1(add(head, mul(spine, r * 0.55)))}A${r * 0.85} ${r * 0.85} 0 0 1 ${f1(add(head, mul(face, -r * 0.6)))}" stroke="${PAL.tendon}" stroke-width="5" fill="none" opacity=".75"/>`;
  o += `<circle cx="${r1(head.x - face.x * 3)}" cy="${r1(head.y - face.y * 3)}" r="4.5" fill="${PAL.fiber}"/>`;
  const eye = add(add(head, mul(face, r * 0.55)), mul(spine, r * 0.2));
  o += `<circle cx="${r1(eye.x)}" cy="${r1(eye.y)}" r="2.6" fill="#3a1610"/>`;
  return o;
}

/**
 * Oldalnézeti figura. p: póz (anim.js), mc(kulcs) → 'p' | 's' | null, pulse 0..1.
 */
export function sideFigure(p, mc, pulse) {
  const [hip, sh, nk] = p.body[0];
  const spine = unit(sub(sh, hip));
  let front = unit(perp(spine));
  if (p.dir < 0) front = mul(front, -1);
  if (p.supine) front = mul(front, -1);
  const [legF, armF] = p.far;
  const [legN, armN] = p.near;
  let o = '';
  o += leg(legF, front, mc, true, pulse * 0.6);
  o += arm(armF, front, mc, true, pulse * 0.6);
  // nyak
  o += `<path d="M${f1(sh)}L${f1(nk)}" stroke="${PAL.muscleDark}" stroke-width="20" stroke-linecap="round"/><path d="M${f1(sh)}L${f1(nk)}" stroke="${PAL.muscle}" stroke-width="14" stroke-linecap="round"/>`;
  o += torso(hip, sh, front, mc, pulse);
  o += leg(legN, front, mc, false, pulse);
  // váll (deltoid) a kar mögött
  const D = mc('delts') || mc('reardelts');
  const delt = add(sh, mul(front, mc('reardelts') && !mc('delts') ? -5 : 2));
  o += `<circle cx="${r1(delt.x)}" cy="${r1(delt.y)}" r="12" fill="${D === 'p' ? PAL.primary : D === 's' ? PAL.secondary : PAL.muscle}" stroke="${PAL.muscleDark}" stroke-width="3.5"/>`;
  o += arm(armN, front, mc, false, pulse);
  const face = unit(add(front, mul(spine, 0.25)));
  o += headSVG(p.head, spine, face, 24);
  return o;
}

/** Szemből/hátulról látott figura (terpeszállás, térdelés oldalra nézve) – a referencia hátulnézete szerint. */
export function frontFigure(p, mc, pulse) {
  const [hipLine, spineL, shLine] = p.body;
  const [hipC, shC] = spineL;
  const up = unit(sub(shC, hipC));
  const n = perp(up);
  let o = '';
  const legs = p.near.slice(0, 2), arms = p.near.slice(2);
  for (const L of legs) {
    const [hj, knee, ank] = L;
    const out = sideN(hj, knee, sub(hj, hipC));
    o += segment(knee, ank, out, [8, 5], 4, 4, ['calves', 'calves'], mc, false, 0.3, pulse);
    o += segment(hj, knee, out, [13, 8], 4, 4, ['abductors', mc('adductors') ? 'adductors' : 'hams'], mc, false, 0.4, pulse);
    o += joint(knee, 6, PAL.tendon, PAL.tendonDark);
    o += `<circle cx="${r1(ank.x)}" cy="${r1(ank.y)}" r="7" fill="${PAL.tendon}" stroke="${PAL.tendonDark}" stroke-width="2.5"/>`;
  }
  // törzs (V-alak) hátulról: far, hátizmok
  const pt = (s, f) => add(add(hipC, mul(up, len(sub(shC, hipC)) * s)), mul(n, f));
  const outline = [pt(-0.15, -30), pt(0.1, -28), pt(0.45, -24), pt(0.8, -34), pt(1.02, -38), pt(1.08, 0), pt(1.02, 38), pt(0.8, 34), pt(0.45, 24), pt(0.1, 28), pt(-0.15, 30), pt(-0.22, 0)];
  o += `<path d="${smooth([...outline, outline[0]])}Z" fill="${PAL.muscle}" stroke="${PAL.muscleDark}" stroke-width="4.5"/>`;
  const C = (k) => (mc(k) === 'p' ? PAL.primary : mc(k) === 's' ? PAL.secondary : null);
  const reg = (pts, col) => (col ? `<path d="${smooth([...pts, pts[0]])}Z" fill="${col}"/>` : '');
  for (const s of [-1, 1]) {
    o += reg([pt(-0.18, s * 3), pt(-0.15, s * 28), pt(0.1, s * 26), pt(0.12, s * 3)], C('glutes') || C('glutemed'));
    o += reg([pt(0.35, s * 6), pt(0.45, s * 22), pt(0.8, s * 32), pt(0.82, s * 8)], C('lats'));
    o += reg([pt(0.82, s * 4), pt(0.98, s * 30), pt(1.04, s * 4)], C('upperback'));
    o += reg([pt(0.15, s * 12), pt(0.35, s * 18), pt(0.5, s * 14), pt(0.3, s * 9)], C('obliques'));
  }
  o += reg([pt(0.12, -5), pt(0.7, -5), pt(0.7, 5), pt(0.12, 5)], C('erectors') || C('core') || C('abs'));
  o += `<path d="M${f1(pt(0.05, 0))}L${f1(pt(1.0, 0))}" stroke="${PAL.tendon}" stroke-width="3" opacity=".8"/>`;
  o += `<path d="${smooth([pt(-0.12, 0), pt(0.02, 14), pt(0.0, 28)])}" stroke="${PAL.muscleDark}" stroke-width="2" fill="none"/><path d="${smooth([pt(-0.12, 0), pt(0.02, -14), pt(0.0, -28)])}" stroke="${PAL.muscleDark}" stroke-width="2" fill="none"/>`;
  for (const A of arms) {
    const [s, el, hand] = A;
    const out = sideN(s, el, sub(s, shC));
    o += segment(el, hand, out, [6, 4], 2, 2, [null, null], mc, false, 0.3, pulse);
    o += segment(s, el, out, [8, 5.5], 3, 3, ['triceps', 'biceps'], mc, false, 0.5, pulse);
    const D = mc('delts') || mc('reardelts');
    o += `<circle cx="${r1(s.x)}" cy="${r1(s.y)}" r="11" fill="${D === 'p' ? PAL.primary : D === 's' ? PAL.secondary : PAL.muscle}" stroke="${PAL.muscleDark}" stroke-width="3"/>`;
    o += `<circle cx="${r1(hand.x)}" cy="${r1(hand.y)}" r="7" fill="${PAL.tendon}" stroke="${PAL.tendonDark}" stroke-width="2.5"/>`;
  }
  o += `<path d="M${f1(shC)}L${f1(add(shC, mul(up, 16)))}" stroke="${PAL.muscleDark}" stroke-width="20" stroke-linecap="round"/><path d="M${f1(shC)}L${f1(add(shC, mul(up, 16)))}" stroke="${PAL.muscle}" stroke-width="14" stroke-linecap="round"/>`;
  o += `<circle cx="${r1(p.head.x)}" cy="${r1(p.head.y)}" r="24" fill="${PAL.muscle}" stroke="${PAL.muscleDark}" stroke-width="4"/>`;
  o += `<path d="M${f1(add(p.head, P(-18, -8)))}Q${f1(add(p.head, P(0, -30)))} ${f1(add(p.head, P(18, -8)))}" stroke="${PAL.tendon}" stroke-width="5" fill="none" opacity=".75"/>`;
  return o;
}
