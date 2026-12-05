// Gyakorlat-animációk: egyszerűsített oldalnézeti Megaformer (Mega Pro) és pálcikaember.
// Minden gyakorlathoz egy mozgássablon tartozik (lásd anim-specs.js), paraméterekkel.
// A koordináták SVG-egységek (y lefelé nő). A gép eleje (elülső platform) a bal oldalon van.

import { SPECS, fallbackSpec } from './anim-specs.js';
import { musclesOf, COL } from './muscles.js';

// ---------------- Gép geometria ----------------
export const FLOOR = 410;
export const TOP = 290;              // platformok és kocsi teteje
const CX0 = 206;                     // kocsi elülső széle nyugalmi helyzetben
const CW = 330;                      // kocsi hossza
const CMAX = 257;                    // a kocsi legnagyobb elmozdulása hátrafelé
const FH = { x: 62, y: 238 };        // elülső fogantyú
const RH = { x: 938, y: 238 };       // hátsó fogantyú
const PULLEY = { x: 968, y: 304 };   // kábelcsiga a gép végén
const GRENADE = { x: 992, y: 296 };  // gránát-fogantyú a hátsó platform mögött
const SPRING_ANCHOR = 150;           // rugók rögzítése az elülső platform alatt

// ---------------- Testméretek ----------------
const B = { thigh: 118, shin: 118, torso: 140, neck: 16, head: 25, upper: 84, fore: 86 };
const ARM = B.upper + B.fore;
const LEG = B.thigh + B.shin;

// ---------------- Vektorok ----------------
const P = (x, y) => ({ x, y });
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const mul = (a, k) => P(a.x * k, a.y * k);
const len = (a) => Math.hypot(a.x, a.y);
const dist = (a, b) => len(sub(a, b));
const unit = (a) => { const l = len(a) || 1; return P(a.x / l, a.y / l); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerpP = (a, b, t) => P(lerp(a.x, b.x, t), lerp(a.y, b.y, t));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rad = (d) => (d * Math.PI) / 180;
const along = (a, b, l) => add(a, mul(unit(sub(b, a)), l));
const rng = (r, t, def = 0) => (Array.isArray(r) ? lerp(r[0], r[1], t) : r ?? def);
/** Irányvektor a függőlegeshez (felfelé) mért szögből; pozitív szög = `dir` irányába dől. */
const tilt = (deg, dir, l) => P(dir * Math.sin(rad(deg)) * l, -Math.cos(rad(deg)) * l);

/** Kétszegmenses inverz kinematika: a középső ízület (térd/könyök) a `hint` ponthoz közelebbi megoldás. */
function ik(a, b, l1, l2, hint) {
  let d = dist(a, b);
  const u = d > 1e-6 ? mul(sub(b, a), 1 / d) : P(1, 0);
  d = clamp(d, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const base = add(a, mul(u, x));
  const n = P(-u.y, u.x);
  const c1 = add(base, mul(n, h));
  const c2 = sub(base, mul(n, h));
  return dist(c1, hint) <= dist(c2, hint) ? c1 : c2;
}
/** Végtag: [gyökér, középső ízület, vég]. Ha a cél elérhetetlen, a végtag a cél felé nyúlik. */
function limb(a, b, l1, l2, hint) {
  const m = ik(a, b, l1, l2, hint);
  return [a, m, along(m, b, l2)];
}

/** Pont a gépen: ['C', u] kocsi, ['FP', x] / ['RP', x] platform, ['F', x] padló, ['FH'] / ['RH'] fogantyú, ['G'] gránát-fogantyú. */
function at(sp, c) {
  const [k, v = 0, dy = 0] = sp;
  switch (k) {
    case 'C': return P(CX0 + c + v, TOP + dy);
    case 'FH': return P(FH.x + v, FH.y + dy);
    case 'RH': return P(RH.x + v, RH.y + dy);
    case 'G': return P(GRENADE.x + v, GRENADE.y + dy);
    case 'F': return P(v, FLOOR + dy);
    default: return P(v, TOP + dy); // FP, RP
  }
}

/**
 * A kocsi helyzete úgy, hogy A(c) és B(c) távolsága D legyen (az egyik pont a kocsin mozog).
 * `horizontal`: csak a vízszintes távolságot nézzük.
 */
function cFor(D, A, B, fallback = 0, horizontal = false) {
  const a0 = A(0), b0 = B(0);
  const aMov = Math.abs(A(10).x - a0.x) > 1e-6;
  const bMov = Math.abs(B(10).x - b0.x) > 1e-6;
  if (aMov === bMov) return fallback;
  const fixed = aMov ? b0 : a0;
  const mov = aMov ? a0 : b0;
  const dy = mov.y - fixed.y;
  const dx = horizontal ? D : Math.sqrt(Math.max(0, D * D - dy * dy));
  const side = Math.sign(mov.x + CMAX / 2 - fixed.x) || 1;
  return clamp(fixed.x + side * dx - mov.x, 0, CMAX);
}

// ---------------- Kar-mozdulatok ----------------
// Kézcél a vállhoz képest, a kar hosszának arányában: [f = előre, u = felfelé] a test saját irányaiban.
// hint: a könyök iránya ugyanebben a rendszerben.
const MOVES = {
  curl: { a: [0.2, -0.95], b: [0.28, 0.04], hint: [-0.3, -1] },
  row: { a: [0.95, -0.2], b: [0.12, -0.3], hint: [-1, -0.2] },
  pulldown: { a: [0.35, 0.92], b: [0.18, -0.2], hint: [-0.7, -0.6] },
  triExt: { a: [-0.2, 0.42], b: [0.3, 0.93], hint: [0.3, 1.6] },
  triPush: { a: [0.32, -0.28], b: [0.05, -0.98], hint: [-1, 0.1] },
  press: { a: [0.14, 0.08], b: [0.14, 0.97], hint: [-0.4, -1] },
  chestPress: { a: [0.18, -0.18], b: [0.97, -0.12], hint: [-0.9, -0.4] },
  fly: { a: [0.12, -0.2], b: [0.95, -0.2], hint: [-0.4, -1] },
  opener: { a: [0.95, -0.12], b: [0.1, -0.12], hint: [-0.4, -1] },
  raise: { a: [0.08, -0.97], b: [0.45, -0.05], hint: [0.6, -1] },
  frontRaise: { a: [0.1, -0.97], b: [0.97, 0.05], hint: [0, -1] },
  platter: { a: [0.3, -0.35], b: [0.95, -0.05], hint: [-0.5, -1] },
  sweepBack: { a: [0.6, -0.75], b: [-0.5, -0.82], hint: [0, -2] },
  newspaper: { a: [0.5, -0.05], b: [0.18, -0.05], hint: [-0.3, -1] },
  angel: { a: [0.95, -0.1], b: [0.25, 0.92], hint: [0, -2] },
  preacher: { a: [0.95, -0.3], b: [0.55, 0.15], hint: [0.6, -1] },
  circle: { circle: true, c: [0.78, -0.05], r: 0.2, hint: [0, -2] },
  swim: { a: [-0.15, 0.95], b: [-0.15, -0.95], hint: [-1, 0] },
  pronePress: { a: [0.12, 0.3], b: [-0.12, -0.96], hint: [-1, 0] },
  skull: { a: [0.25, 0.3], b: [0.3, 0.92], hint: [0.9, 0.2] },
  reach: { a: [0.95, -0.12], b: [0.95, -0.12], hint: [0, -2] },
  reachUp: { a: [0.15, 0.95], b: [0.15, 0.95], hint: [0, -2] },
  hold: { a: [0.3, -0.3], b: [0.3, -0.3], hint: [-0.5, -1] },
  hips: { a: [-0.04, -0.62], b: [-0.04, -0.62], hint: [-1, 0] },
  down: { a: [0.06, -0.97], b: [0.06, -0.97], hint: [0, -2] },
  back: { a: [-0.45, -0.82], b: [-0.6, -0.72], hint: [0, -2] },
  kickback: { a: [-0.12, -0.5], b: [-0.72, -0.62], hint: [-1, 0.1] },
  extBack: { a: [0.12, -0.97], b: [-0.6, -0.78], hint: [0, -2] },
};

/** Kar(ok) a mozdulat szerint. F = „előre”, U = „fel” egységvektor. */
function armsFor(sh, F, U, moveName, t, oneArm = false) {
  const m = MOVES[moveName] || MOVES.hips;
  let f, u;
  if (m.circle) {
    const ang = Math.PI * t * 2;
    f = m.c[0] + Math.cos(ang) * m.r;
    u = m.c[1] + Math.sin(ang) * m.r;
  } else {
    f = lerp(m.a[0], m.b[0], t);
    u = lerp(m.a[1], m.b[1], t);
  }
  const target = add(sh, add(mul(F, f * ARM), mul(U, u * ARM)));
  const hint = add(sh, add(mul(F, m.hint[0] * 120), mul(U, m.hint[1] * 120)));
  const near = limb(sh, target, B.upper, B.fore, hint);
  if (!oneArm) return [near, null];
  const h = MOVES.hips;
  const far = limb(sh, add(sh, add(mul(F, h.a[0] * ARM), mul(U, h.a[1] * ARM))), B.upper, B.fore, add(sh, mul(F, -120)));
  return [near, far];
}

// ---------------- Lábfejek ----------------
const flatFoot = (contact, fwd) => ({ ankle: P(contact.x - fwd * 4, contact.y - 12), toe: P(contact.x + fwd * 28, contact.y - 2) });
const toeFoot = (contact, heelDir) => ({ ankle: P(contact.x + heelDir * 12, contact.y - 30), toe: P(contact.x, contact.y - 2) });
const heelFoot = (contact, fwd) => ({ ankle: P(contact.x, contact.y - 10), toe: P(contact.x + fwd * 14, contact.y - 36) });
/** Szabad lábfej: nyújtott (point) vagy feszített (flex) a lábszárhoz képest. */
function freeToe(knee, ankle, fwd, flex = false) {
  const s = unit(sub(ankle, knee));
  if (!flex) return add(ankle, mul(s, 28));
  let n = P(-s.y, s.x);
  if (n.x * fwd < 0 || (Math.abs(n.x) < 0.25 && n.y > 0)) n = mul(n, -1);
  return add(ankle, mul(n, 28));
}
/** Láb csípőtől egy adott boka-pontig (térd a hint felé), a lábujj a bokával együtt mozog. */
function legTo(hip, ankle, toe, hint) {
  const [, knee, a] = limb(hip, ankle, B.thigh, B.shin, hint);
  const t = toe ? add(toe, sub(a, ankle)) : freeToe(knee, a, Math.sign(a.x - hip.x) || 1);
  return [hip, knee, a, t];
}
/** Térdelő láb: térd a felületen, lábszár hátrafelé a felületen fekszik. */
function kneelLeg(hip, knee, back) {
  const ankle = P(knee.x + back * (B.shin - 4), knee.y + 2);
  return [hip, knee, ankle, P(ankle.x + back * 24, ankle.y + 3)];
}
/** A vektorra merőleges, felfelé mutató egységvektor. */
const perpUp = (v) => { const n = P(-v.y, v.x); return n.y > 0 ? mul(n, -1) : n; };
const shift = (pts, d) => pts.map((p, i) => (i === 0 ? p : add(p, d)));
const FAR = P(5, -5);

// ---------------- Testfelépítés ----------------
function sideFig({ hip, sh, legs, arms, headTilt = 0, dir, extra = [], c, supine = false, guide = null }) {
  const up = unit(sub(sh, hip));
  const nk = add(sh, mul(up, B.neck));
  const a = rad(headTilt * dir);
  const hd = P(up.x * Math.cos(a) - up.y * Math.sin(a), up.x * Math.sin(a) + up.y * Math.cos(a));
  const head = add(nk, mul(hd, B.head));
  const [ln, lf] = legs;
  const [an, af] = arms;
  return {
    kind: 'side',
    dir,
    supine,
    guide,
    c,
    far: [lf || shift(ln, FAR), af || shift(an, FAR)],
    body: [[hip, sh, nk]],
    near: [ln, an],
    head,
    extra,
  };
}
function frontFig({ hipC, shC, legs, arms, extra = [], c, hipW = 22, shW = 34 }) {
  const up = unit(sub(shC, hipC));
  const n = P(-up.y, up.x);
  const nk = add(shC, mul(up, B.neck));
  const head = add(nk, mul(up, B.head));
  return {
    kind: 'front',
    c,
    far: [],
    body: [[sub(hipC, mul(n, hipW)), add(hipC, mul(n, hipW))], [hipC, shC, nk], [sub(shC, mul(n, shW)), add(shC, mul(n, shW))]],
    near: [...legs, ...arms],
    head,
    extra,
  };
}
const cable = (from, to) => ({ kind: 'cable', pts: [from, to] });
const strap = (from, to) => ({ kind: 'strap', pts: [from, to] });

// ================= Sablonok =================
// Mindegyik: (o) => (t) => póz; t ∈ [0,1] a mozdulat fázisa (0 = kiinduló, 1 = végpont).

/** Támasz (plank-család): kéz/alkar az egyik, térd/lábujj a másik felületen. */
function plank(o) {
  const style = o.style || 'line';
  const defE = { line: [0.62, 0.97], push: [0, 1], sag: [0.7, 0.98], pike: [0.98, 0.5], tuck: [0.98, 0.52], bear: [0.62, 0.95], hold: [0.95, 0.95] };
  const [e0, e1] = o.e || (o.kneel && style === 'line' ? [0.42, 0.97] : defE[style]);
  const h0 = at(o.hands, CMAX / 2), b0 = at(o.base, CMAX / 2);
  const dir = Math.sign(h0.x - b0.x) || -1;
  const back = -dir;
  const sup = (c) => { const h = at(o.hands, c); return P(h.x, h.y - 6); };
  const baseJ = (c) => {
    const b = at(o.base, c);
    return o.kneel ? P(b.x, b.y - 8) : P(b.x + back * 12, b.y - 30);
  };
  const armStraight = o.fore ? B.upper : ARM * 0.97;
  const legPart = o.kneel ? B.thigh : LEG * 0.985;
  const bodyLen = B.torso + legPart;
  const above = (c) => P(sup(c).x + dir * (o.fore ? 4 : 0), sup(c).y - armStraight);

  return (t) => {
    const e = lerp(e0, e1, t);
    let c, sh, hip, armLen = armStraight;
    if (style === 'line' || style === 'push' || style === 'sag' || style === 'hold') {
      if (style === 'push') armLen = lerp(...(o.armR || [0.97, 0.6]), t) * ARM;
      let D = style === 'push' ? (armLen + bodyLen) * 0.96 : e * (armLen + bodyLen);
      D = Math.max(D, Math.abs(bodyLen - armLen) + 40);
      c = cFor(D, sup, baseJ, o.c ?? 0);
      const s = sup(c), bj = baseJ(c);
      const mid = lerpP(s, bj, 0.5);
      const vert = P(s.x, s.y - armLen);
      if (o.kneel && style === 'line' && dist(vert, bj) <= bodyLen * 0.98) {
        // térdtámasz, behúzott kocsi: váll a kéz fölött, a csípő hajlik
        sh = vert;
        hip = ik(sh, bj, B.torso, legPart, P(lerp(sh.x, bj.x, 0.5), -600));
      } else if (style === 'sag') {
        sh = ik(s, bj, armLen, bodyLen * 0.94, P(mid.x, mid.y - 400));
        hip = ik(sh, bj, B.torso, legPart, P(lerp(sh.x, bj.x, 0.5), 600));
      } else {
        const bl = o.kneel && style === 'line' ? bodyLen * 0.98 : bodyLen;
        sh = ik(s, bj, armLen, bl, P(mid.x, mid.y - 400));
        hip = along(sh, bj, B.torso);
      }
    } else if (style === 'bear') {
      const hipOf = (cc) => { const a = above(cc); return P(a.x + back * B.torso * 0.985, a.y + B.torso * 0.17); };
      c = cFor(e * LEG, hipOf, baseJ, o.c ?? 0);
      sh = above(c);
      hip = hipOf(c);
    } else {
      // pike / tuck: váll a támasz fölött, a csípő felfelé tör
      c = cFor(e * bodyLen, above, baseJ, o.c ?? 0);
      sh = above(c);
      hip = ik(sh, baseJ(c), B.torso, legPart, P(lerp(sh.x, baseJ(c).x, 0.5), -600));
    }
    const s = sup(c), bj = baseJ(c);
    // kar
    let armN;
    if (o.fore) armN = [sh, s, P(s.x + dir * 82, s.y + 2)];
    else armN = limb(sh, s, B.upper, B.fore, add(lerpP(sh, s, 0.5), P(back * (style === 'push' ? 90 : 30), style === 'push' ? -30 : 0)));
    let armF = null;
    if (o.side) armF = [sh, add(sh, P(0, -B.upper)), add(sh, P(dir * 6, -ARM * 0.97))];
    // láb
    let legN, legF = null;
    if (o.kneel) {
      const knee = bj;
      legN = [hip, knee, ...kneelLeg(hip, knee, back).slice(2)];
      if (o.twist) legF = shift(legN, P(back * 26, -6));
    } else {
      const toe = P(at(o.base, c).x, at(o.base, c).y - 2);
      const hint = style === 'bear' ? add(lerpP(hip, bj, 0.5), P(dir * 90, 140)) : add(lerpP(hip, bj, 0.5), P(0, style === 'pike' ? -30 : 60));
      legN = legTo(hip, bj, toe, hint);
      if (o.twist || o.side) legF = shift(legN, P(back * 26, -8));
    }
    return sideFig({ hip, sh, legs: [legN, legF], arms: [armN, armF], dir, supine: !!o.supine, headTilt: o.look ?? (o.supine ? -10 : 25), c, guide: ['line', 'push', 'bear', 'hold'].includes(style) && !o.side ? 'blue' : null });
  };
}

/** Kitörés / terpesz oldalnézetből: első és hátsó láb két külön felületen. */
function lunge(o) {
  const f0 = at(o.front, CMAX / 2), b0 = at(o.back, CMAX / 2);
  const dir = o.dir ?? (Math.sign(f0.x - b0.x) || -1);
  const back = -dir;
  const bm = o.backMode || 'toe';
  const frontFoot = (c) => (o.frontMode === 'heel' ? heelFoot(at(o.front, c), dir) : flatFoot(at(o.front, c), dir));
  const backFoot = (c) => {
    const p = at(o.back, c);
    if (bm === 'knee') return { ankle: P(p.x, p.y - 8), toe: null };
    if (bm === 'flat') return flatFoot(p, dir);
    return toeFoot(p, back);
  };
  return (t) => {
    const W = rng(o.W, t, 220);
    const c = cFor(W, (cc) => at(o.front, cc), (cc) => at(o.back, cc), rng(o.c, t, 0), true);
    const ff = frontFoot(c), bf = backFoot(c);
    const Lf = rng(o.Lf, t, 0.8) * LEG;
    const Lb = bm === 'knee' ? B.thigh : rng(o.Lb, t, 0.97) * LEG;
    const mid = lerpP(ff.ankle, bf.ankle, 0.5);
    const hip = ik(ff.ankle, bf.ankle, Lf, Lb, P(mid.x, mid.y - 600));
    const lean = rng(o.lean, t, 8);
    const sh = add(hip, tilt(lean, dir, B.torso));
    const legN = legTo(hip, ff.ankle, ff.toe, P(hip.x + dir * 300, lerp(hip.y, ff.ankle.y, 0.5)));
    let legF;
    if (bm === 'knee') legF = kneelLeg(hip, bf.ankle, back);
    else legF = legTo(hip, bf.ankle, bf.toe, add(lerpP(hip, bf.ankle, 0.5), P(dir * 40, 140)));
    const extra = [];
    let arms;
    if (o.handsTo) {
      const hp = at(o.handsTo, c);
      arms = [limb(sh, P(hp.x, hp.y - 6), B.upper, B.fore, add(sh, P(back * 60, 40))), null];
    } else {
      arms = armsFor(sh, unit(tilt(lean + 90, dir, 1)), unit(tilt(lean, dir, 1)), o.arms || 'hips', rng(o.armT, t, t), o.oneArm);
    }
    if (o.hold === 'cable') extra.push(cable(PULLEY, arms[0][2]));
    return sideFig({ hip, sh, legs: [legN, legF], arms, dir, headTilt: o.look ?? 0, extra, c, guide: bm !== 'knee' && Math.max(...[].concat(o.lean ?? 8)) <= 20 && o.frontMode !== 'heel' ? 'lunge' : null });
  };
}

/** Állás (oldalnézet): mindkét láb egy ponton, guggolás / csípőhajlítás, karmozdulat. */
function stand(o) {
  const dir = o.dir ?? -1;
  return (t) => {
    const c = rng(o.c, t, 0);
    const p = at(o.at, c);
    const ft = flatFoot(p, dir);
    const depth = rng(o.depth, t, 0);
    const hinge = rng(o.hinge, t, 0);
    const reach = lerp(0.985, 0.6, depth) * LEG;
    const bx = depth * 85;
    const hip = add(ft.ankle, P(-dir * bx, -Math.sqrt(Math.max(0, reach * reach - bx * bx))));
    const lean = hinge + depth * 32;
    const sh = add(hip, tilt(lean, dir, B.torso));
    const legN = legTo(hip, ft.ankle, ft.toe, P(hip.x + dir * 300, lerp(hip.y, ft.ankle.y, 0.5)));
    let legF = null;
    if (o.freeLeg === 'back') {
      const a = lean * 0.95 + 6;
      const ankle = add(hip, P(-dir * Math.sin(rad(a)) * LEG * 0.97, Math.cos(rad(a)) * LEG * 0.97));
      legF = legTo(hip, ankle, null, add(lerpP(hip, ankle, 0.5), P(0, 60)));
    }
    const F = unit(tilt(lean + 90, dir, 1)), U = unit(tilt(lean, dir, 1));
    const arms = armsFor(sh, F, U, o.arms || 'hips', rng(o.armT, t, t), o.oneArm);
    const extra = [];
    if (o.hold === 'cable') extra.push(cable(PULLEY, arms[0][2]));
    return sideFig({ hip, sh, legs: [legN, legF], arms, dir, headTilt: o.look ?? 0, extra, c });
  };
}

/** Térdelés (oldalnézet): térd a kocsin/platformon, kábeles vagy fogantyús karmunka. */
function kneel(o) {
  const dir = o.dir ?? 1;
  const back = -dir;
  return (t) => {
    const tiltA = rng(o.tilt, t, 0);
    const lean = rng(o.lean, t, 0);
    const shOf = (cc) => {
      const k = at(o.knee, cc);
      const knee = P(k.x, k.y - 8 - (o.fly ? 14 : 0));
      const hip = add(knee, tilt(tiltA, dir, B.thigh));
      return add(hip, tilt(lean, dir, B.torso));
    };
    let c;
    let handFixed = null;
    if (o.handAt) {
      const D = rng(o.D, t, 0.8) * ARM;
      c = cFor(D, shOf, (cc) => { const h = at(o.handAt, cc); return P(h.x, h.y - 4); }, rng(o.c, t, 0));
      const h = at(o.handAt, c);
      handFixed = P(h.x, h.y - 4);
    } else c = rng(o.c, t, 0);
    const k = at(o.knee, c);
    const knee = P(k.x, k.y - 8 - (o.fly ? 14 : 0));
    const hip = add(knee, tilt(tiltA, dir, B.thigh));
    const sh = add(hip, tilt(lean, dir, B.torso));
    const legN = o.fly ? [hip, knee, P(knee.x + back * 110, TOP - 14), P(knee.x + back * 136, TOP - 4)] : kneelLeg(hip, knee, back);
    let arms;
    const F = unit(tilt(lean + 90, dir, 1)), U = unit(tilt(lean, dir, 1));
    if (handFixed) {
      const m = MOVES[o.arms] || { hint: [-0.6, -1] };
      const hint = add(sh, add(mul(F, m.hint[0] * 120), mul(U, m.hint[1] * 120)));
      arms = [limb(sh, handFixed, B.upper, B.fore, hint), null];
    } else arms = armsFor(sh, F, U, o.arms || 'hold', rng(o.armT, t, t), o.oneArm);
    const extra = [];
    if (o.hold === 'cable') extra.push(cable(PULLEY, arms[0][2]));
    if (o.hold === 'bungee') extra.push(strap(P(196, TOP + 8), arms[0][2]));
    return sideFig({ hip, sh, legs: [legN, null], arms, dir, headTilt: o.look ?? 0, extra, c, guide: !tiltA && Math.abs(lean) < 5 ? 'silver' : null });
  };
}

/** Ülés: fenék a kocsin/platformon; láb nyújtva, akasztva (pánt alatt), V-ülés, lelógatva vagy keresztben. */
function seat(o) {
  const dir = o.dir ?? -1;
  return (t) => {
    const lean = rng(o.lean, t, 0);
    const hipOf = (cc) => { const p = at(o.at, cc); return P(p.x, p.y - 16); };
    let c = rng(o.c, t, 0);
    const feetPt = (cc) => { const p = at(o.feet, cc); return P(p.x, p.y - 14); };
    if (o.legs === 'hook' && o.D) c = cFor(rng(o.D, t) * LEG, hipOf, feetPt, c);
    const hip = hipOf(c);
    const sh = add(hip, tilt(lean, dir, B.torso));
    let legN;
    const legs = o.legs || 'long';
    if (legs === 'hook') {
      const a = feetPt(c);
      legN = legTo(hip, a, P(a.x + dir * 26, a.y + 6), P(lerp(hip.x, a.x, 0.5), hip.y - 300));
    } else if (legs === 'v') {
      const ang = rng(o.legAng, t, 38);
      const a = add(hip, P(dir * Math.cos(rad(ang)) * LEG * 0.9, -Math.sin(rad(ang)) * LEG * 0.9));
      legN = legTo(hip, a, null, P(lerp(hip.x, a.x, 0.5), hip.y - 300));
    } else if (legs === 'hang') {
      const knee = add(hip, P(dir * B.thigh, 4));
      const ankle = P(knee.x + dir * 6, Math.min(FLOOR - 12, knee.y + B.shin));
      legN = [hip, knee, ankle, P(ankle.x + dir * 28, ankle.y + 10)];
    } else if (legs === 'fold') {
      const knee = add(hip, P(dir * 104, -14));
      const ankle = add(hip, P(dir * 30, 4));
      legN = [hip, knee, ankle, P(ankle.x - dir * 22, ankle.y + 4)];
    } else {
      const a = P(hip.x + dir * LEG * 0.95, hip.y + 4);
      legN = legTo(hip, a, null, P(lerp(hip.x, a.x, 0.5), hip.y - 300));
      legN[3] = P(a.x + dir * 6, a.y - 26);
    }
    const F = unit(tilt(lean + 90, dir, 1)), U = unit(tilt(lean, dir, 1));
    let arms;
    if (o.handsTo) {
      const hp = at(o.handsTo, c);
      arms = [limb(sh, P(hp.x, hp.y - 6), B.upper, B.fore, add(sh, P(-dir * 60, 60))), null];
    } else arms = armsFor(sh, F, U, o.arms || 'hold', rng(o.armT, t, t), o.oneArm);
    const extra = [];
    if (o.hold === 'cable') extra.push(cable(PULLEY, arms[0][2]));
    if (o.hold === 'bungee') extra.push(strap(P(196, TOP + 8), arms[0][2]));
    if (legs === 'hook' && o.strap) extra.push(strap(P(legN[2].x - 10, legN[2].y + 6), P(legN[2].x + 14, legN[2].y + 6)));
    return sideFig({ hip, sh, legs: [legN, null], arms, dir, headTilt: o.look ?? 0, extra, c });
  };
}

/** Hanyatt fekvés: lapocka a kocsin; híd, felülés, lábmunka (FK vagy rögzített talp), kar a fekvő testhez mérten. */
function supine(o) {
  const hd = o.headDir ?? 1; // fej iránya: +1 = hátsó vég felé
  const away = -hd;
  return (t) => {
    const bridge = rng(o.bridge, t, 0);
    const curl = rng(o.curl, t, 0);
    const body = (cc) => {
      const p = at(o.at, cc);
      const shRest = P(p.x, p.y - 14);
      let hip = add(shRest, P(away * Math.cos(rad(bridge)) * B.torso, -Math.sin(rad(bridge)) * B.torso));
      if (!bridge) hip = add(shRest, P(away * B.torso, 0));
      const sh = curl ? add(hip, P(hd * Math.cos(rad(curl)) * B.torso, -Math.sin(rad(curl)) * B.torso)) : shRest;
      return { hip, sh };
    };
    let c = rng(o.c, t, 0);
    if (o.legs === 'feet' && o.D) c = cFor(rng(o.D, t) * LEG, (cc) => body(cc).hip, (cc) => at(o.feet, cc), c);
    if (o.handAt && o.armD) c = cFor(rng(o.armD, t) * ARM, (cc) => body(cc).sh, (cc) => at(o.handAt, cc), c);
    const { hip, sh } = body(c);
    // lábak
    let legN;
    if (o.legs === 'feet') {
      const f = at(o.feet, c);
      const ankle = P(f.x, f.y - 10);
      legN = legTo(hip, ankle, P(ankle.x + away * 10, ankle.y - 26), P(lerp(hip.x, ankle.x, 0.5), -400));
    } else {
      const a = rng(o.thigh, t, 90);
      const b = rng(o.knee, t, 90);
      const knee = add(hip, P(away * Math.cos(rad(a)) * B.thigh, -Math.sin(rad(a)) * B.thigh));
      const ankle = add(knee, P(away * Math.cos(rad(a - b)) * B.shin, -Math.sin(rad(a - b)) * B.shin));
      legN = [hip, knee, ankle, freeToe(knee, ankle, away, !!o.flex)];
    }
    // karok: F = mellkas iránya (a plafon felé), U = a fej felé
    const tor = unit(sub(sh, hip));
    const Fdir = perpUp(tor);
    let arms;
    if (o.handAt) {
      const h = at(o.handAt, c);
      arms = [limb(sh, P(h.x, h.y - 4), B.upper, B.fore, add(sh, P(away * 60, -80))), null];
    } else if (o.arms === 'side') {
      arms = [[sh, add(sh, P(away * B.upper, 6)), add(sh, P(away * ARM * 0.97, 10))], null];
    } else arms = armsFor(sh, Fdir, tor, o.arms || 'reachUp', rng(o.armT, t, t), o.oneArm);
    const extra = [];
    if (o.hold === 'cable') extra.push(cable(PULLEY, arms[0][2]));
    if (o.footCable) extra.push(cable(PULLEY, legN[2]));
    if (o.strap) extra.push(strap(legN[1], P(legN[1].x + hd * 40, TOP - 2)));
    return sideFig({ hip, sh, legs: [legN, null], arms, dir: hd, headTilt: o.look ?? (curl ? 10 : 0), extra, c, supine: true });
  };
}

/** Hason fekvés a kocsin: mellkasemelés, lábemelés, karmozdulat (úszás, tricepsz). */
function prone(o) {
  const hd = o.headDir ?? 1;
  const away = -hd;
  return (t) => {
    const c = rng(o.c, t, 0);
    const p = at(o.at, c);
    const lift = rng(o.lift, t, 0);
    const chest = P(p.x, p.y - 16);
    const hip = add(chest, P(away * B.torso, 2));
    const sh = add(hip, P(hd * Math.cos(rad(lift)) * B.torso, -Math.sin(rad(lift)) * B.torso));
    const g = rng(o.legLift, t, 0);
    const ankle = add(hip, P(away * Math.cos(rad(g)) * LEG * 0.97, -Math.sin(rad(g)) * LEG * 0.97 - 4));
    const legN = legTo(hip, ankle, null, add(lerpP(hip, ankle, 0.5), P(0, -40)));
    const tor = unit(sub(sh, hip));
    const arms = armsFor(sh, mul(perpUp(tor), -1), tor, o.arms || 'swim', rng(o.armT, t, t), o.oneArm);
    const extra = [];
    if (o.hold === 'cable') extra.push(cable(PULLEY, arms[0][2]));
    return sideFig({ hip, sh, legs: [legN, null], arms, dir: hd, headTilt: -10, extra, c });
  };
}

/** Négykézláb a kocsin, egy dolgozó lábbal (rúgások). */
function quad(o) {
  const dir = o.dir ?? 1;
  const back = -dir;
  return (t) => {
    const frame = (cc) => {
      const k = at(o.knee, cc);
      const knee = P(k.x, k.y - 8 - (o.fly ? 16 : 0));
      const hip = P(knee.x, knee.y - B.thigh * (o.fly ? 0.97 : 0.99));
      const supY = TOP - 6;
      const shY = supY - (o.fore ? B.upper : ARM * 0.96);
      const dy = clamp(hip.y - shY, -B.torso * 0.9, B.torso * 0.9);
      const sh = P(hip.x + dir * Math.sqrt(B.torso * B.torso - dy * dy), shY);
      return { knee, hip, sh, supY };
    };
    let c = rng(o.c, t, 0);
    const kick = o.kick || 'pad';
    if ((kick === 'pad' || kick === 'strap') && o.target) {
      c = cFor(rng(o.D, t, 0.8) * LEG, (cc) => frame(cc).hip, (cc) => at(o.target, cc), c);
    }
    const { knee, hip, sh, supY } = frame(c);
    let armN;
    if (o.fore) armN = [sh, P(sh.x, supY), P(sh.x + dir * 82, supY + 2)];
    else armN = limb(sh, P(sh.x, supY), B.upper, B.fore, add(sh, P(back * 40, 80)));
    const support = o.fly ? [hip, knee, P(knee.x + back * 108, TOP - 14), P(knee.x + back * 132, TOP - 4)] : kneelLeg(hip, knee, back);
    let work;
    const extra = [];
    if (kick === 'pad' || kick === 'strap') {
      const tp = at(o.target, c);
      const ankle = P(tp.x, tp.y - 6);
      work = legTo(hip, ankle, P(ankle.x + back * 8, ankle.y + 26), add(lerpP(hip, ankle, 0.5), P(dir * 20, 140)));
      if (kick === 'strap') extra.push(strap(work[2], P(196, TOP + 8)));
    } else {
      const A = o.from || [0.15, -0.55];
      const Bp = o.to || [-0.85, 0.2];
      const f = rng([A[0], Bp[0]], t), u = rng([A[1], Bp[1]], t);
      const ankle = add(hip, P(dir * f * LEG, -u * LEG));
      work = legTo(hip, ankle, null, add(lerpP(hip, ankle, 0.5), P(dir * 30, 160)));
      if (o.bungee) extra.push(strap(work[2], P(196, TOP + 8)));
    }
    return sideFig({ hip, sh, legs: [work, support], arms: [armN, null], dir, headTilt: 30, extra, c });
  };
}

/** Oldalfekvés a kocsin, alkaron támaszkodva; a felső láb dolgozik. */
function sideLie(o) {
  const hd = o.headDir ?? 1;
  const away = -hd;
  return (t) => {
    const frame = (cc) => {
      const e = at(o.elbow, cc);
      const elbow = P(e.x, e.y - 6);
      const sh = P(elbow.x, elbow.y - B.upper);
      const hipY = TOP - 24;
      const dy = hipY - sh.y;
      const hip = P(sh.x + away * Math.sqrt(Math.max(0, B.torso * B.torso - dy * dy)), hipY);
      return { elbow, sh, hip };
    };
    let c = rng(o.c, t, 0);
    if (o.mode === 'press') c = cFor(rng(o.D, t, 0.8) * LEG, (cc) => frame(cc).hip, (cc) => at(o.target, cc), c);
    const { elbow, sh, hip } = frame(c);
    const bAnkle = P(hip.x + away * LEG * 0.94, TOP - 12);
    const bottom = legTo(hip, bAnkle, null, P(lerp(hip.x, bAnkle.x, 0.5), -200));
    let top;
    const extra = [];
    if (o.mode === 'press') {
      const tp = at(o.target, c);
      const ankle = P(tp.x, tp.y - 4);
      top = legTo(hip, ankle, P(ankle.x + away * 4, ankle.y - 28), P(lerp(hip.x, ankle.x, 0.5), -400));
    } else if (o.mode === 'clam') {
      const a = rng(o.lift, t, 20);
      const kneeB = add(hip, P(away * B.thigh * 0.75, 8));
      const knee = add(hip, P(away * Math.cos(rad(a)) * B.thigh * 0.75, -Math.sin(rad(a)) * B.thigh * 0.9));
      const ankle = add(hip, P(away * 150, -4));
      top = [hip, knee, ankle, P(ankle.x + away * 24, ankle.y + 2)];
      bottom[1] = kneeB; bottom[2] = add(ankle, P(0, 10)); bottom[3] = add(ankle, P(away * 24, 12));
    } else {
      const a = rng(o.lift, t, 20);
      const ankle = add(hip, P(away * Math.cos(rad(a)) * LEG * 0.97, -Math.sin(rad(a)) * LEG * 0.97));
      top = legTo(hip, ankle, null, add(lerpP(hip, ankle, 0.5), P(0, -60)));
    }
    if (o.strap) extra.push(strap(top[2], P(196, TOP + 8)));
    const armN = [sh, add(lerpP(sh, hip, 0.5), P(0, -26)), add(hip, P(hd * 12, -14))];
    const armF = [sh, elbow, P(elbow.x + hd * 80, elbow.y + 2)];
    return sideFig({ hip, sh, legs: [top, bottom], arms: [armN, armF], dir: hd, headTilt: 0, extra, c });
  };
}

/** Szemből látott állás (a géppel oldalt állva): guggolás, korcsolyázó, belső comb. */
function stance(o) {
  return (t) => {
    const W = rng(o.W, t, 200);
    const c = cFor(W, (cc) => at(o.a, cc), (cc) => at(o.b, cc), rng(o.c, t, 0), true);
    let pa = at(o.a, c), pb = at(o.b, c);
    if (pa.x > pb.x) [pa, pb] = [pb, pa];
    const kn = !!o.kneel;
    const aA = P(pa.x, pa.y - (kn ? 8 : 12)), aB = P(pb.x, pb.y - (kn ? 8 : 12));
    const ra = kn ? B.thigh * 0.98 : rng(o.ra, t, 0.9) * LEG;
    const rb = kn ? B.thigh * 0.98 : rng(o.rb, t, 0.9) * LEG;
    const hw = 22;
    const mid = lerpP(aA, aB, 0.5);
    const hipC = ik(add(aA, P(hw, 0)), sub(aB, P(hw, 0)), ra, rb, P(mid.x, mid.y - 600));
    const hl = P(hipC.x - hw, hipC.y), hr = P(hipC.x + hw, hipC.y);
    const legL = kn ? [hl, along(hl, aA, B.thigh), P(aA.x - 6, aA.y + 6)] : legTo(hl, aA, P(pa.x - 14, pa.y - 2), P(lerp(hl.x, aA.x, 0.5) - 90, lerp(hl.y, aA.y, 0.5)));
    const legR = kn ? [hr, along(hr, aB, B.thigh), P(aB.x + 6, aB.y + 6)] : legTo(hr, aB, P(pb.x + 14, pb.y - 2), P(lerp(hr.x, aB.x, 0.5) + 90, lerp(hr.y, aB.y, 0.5)));
    const lean = rng(o.lean, t, 0);
    const shC = add(hipC, P(0, -B.torso * Math.cos(rad(lean))));
    const sl = add(shC, P(-34, 0)), sr = add(shC, P(34, 0));
    const extra = [];
    let arms;
    const mode = o.arms || 'prayer';
    if (mode === 'hips') arms = [[sl, add(sl, P(-34, 64)), add(hl, P(-10, -4))], [sr, add(sr, P(34, 64)), add(hr, P(10, -4))]];
    else if (mode === 'cable') {
      const hand = add(sr, mul(unit(sub(PULLEY, sr)), ARM * 0.95));
      arms = [[sl, add(sl, P(-34, 64)), add(hl, P(-10, -4))], limb(sr, hand, B.upper, B.fore, add(sr, P(60, -40)))];
      extra.push(cable(PULLEY, arms[1][2]));
    } else if (mode === 'out') {
      arms = [[sl, add(sl, P(-80, 10)), add(sl, P(-160, 16))], [sr, add(sr, P(80, 10)), add(sr, P(160, 16))]];
    } else {
      arms = [[sl, add(sl, P(-30, 62)), add(shC, P(-4, 66))], [sr, add(sr, P(30, 62)), add(shC, P(4, 66))]];
    }
    return frontFig({ hipC, shC, legs: [legL, legR], arms, extra, c });
  };
}

/** Szemből látott térdelés / ülés (törzscsavarás, sellő). */
function frontal(o) {
  return (t) => {
    const c = rng(o.c, t, 0);
    const p = at(o.at, c);
    let hipC, legs;
    if (o.pose === 'kneel') {
      const kl = P(p.x - 22, p.y - 8), kr = P(p.x + 22, p.y - 8);
      hipC = P(p.x, p.y - 8 - B.thigh * 0.98);
      legs = [[P(hipC.x - 22, hipC.y), kl, P(kl.x - 4, kl.y + 2)], [P(hipC.x + 22, hipC.y), kr, P(kr.x + 4, kr.y + 2)]];
    } else if (o.pose === 'v') {
      hipC = P(p.x, p.y - 16);
      legs = [[P(hipC.x - 22, hipC.y), P(hipC.x - 34, hipC.y - 70), P(hipC.x - 26, hipC.y - 40)], [P(hipC.x + 22, hipC.y), P(hipC.x + 34, hipC.y - 70), P(hipC.x + 26, hipC.y - 40)]];
    } else {
      hipC = P(p.x, p.y - 16);
      legs = [[P(hipC.x - 22, hipC.y), P(hipC.x - 96, hipC.y + 6), P(hipC.x - 18, hipC.y + 12)], [P(hipC.x + 22, hipC.y), P(hipC.x + 96, hipC.y + 6), P(hipC.x + 18, hipC.y + 12)]];
    }
    const bend = rng(o.bend, t, 0);
    const shrink = Math.cos(rad(rng(o.lean, t, 0)));
    const shC = add(hipC, P(Math.sin(rad(bend)) * B.torso, -Math.cos(rad(bend)) * B.torso * shrink));
    const up = unit(sub(shC, hipC));
    const n = P(-up.y, up.x);
    const sl = sub(shC, mul(n, 34)), sr = add(shC, mul(n, 34));
    let arms;
    const extra = [];
    if (o.arms === 'twist') {
      const s = lerp(-1, 1, t);
      const hand = add(shC, P(s * 120, 58));
      arms = [limb(sl, hand, B.upper, B.fore, add(sl, P(-20, 90))), limb(sr, add(hand, P(6, 4)), B.upper, B.fore, add(sr, P(20, 90)))];
      if (o.hold === 'cable') extra.push(cable(PULLEY, hand));
    } else {
      // sellő: a hajlással ellentétes kar a fej fölött ível, a másik a felületen támaszkodik
      const side = Math.sign(bend) || 1;
      const overArm = side > 0 ? sl : sr;
      const supArm = side > 0 ? sr : sl;
      const dirUp = unit(add(up, mul(n, side * 0.35)));
      const handUp = add(overArm, mul(dirUp, ARM * 0.95));
      const a1 = limb(overArm, handUp, B.upper, B.fore, add(overArm, mul(n, -side * 120)));
      const handDown = P(hipC.x + side * 120, p.y - 6);
      const a2 = limb(supArm, handDown, B.upper, B.fore, add(supArm, P(side * 120, 0)));
      arms = [a1, a2];
      if (o.hold === 'cable') extra.push(cable(PULLEY, handUp));
    }
    return frontFig({ hipC, shC, legs, arms, extra, c });
  };
}

/** Tricepsz-tolódzkodás a gép elején: kéz a platform szélén, talp a padlón. */
function dips(o) {
  const dir = -1;
  return (t) => {
    const hand = P(44, TOP - 4);
    const armLen = lerp(0.97, 0.6, t) * ARM;
    const sh = P(hand.x - 14, hand.y - Math.sqrt(armLen * armLen - 14 * 14));
    const hip = P(sh.x - 10, sh.y + B.torso);
    const ankle = P(hip.x - 170, FLOOR - 12);
    const legN = legTo(hip, ankle, P(ankle.x - 28, FLOOR - 2), P(hip.x - 100, -200));
    const armN = limb(sh, hand, B.upper, B.fore, add(sh, P(120, 40)));
    return sideFig({ hip, sh, legs: [legN, null], arms: [armN, null], dir, headTilt: 0, c: o.c ?? 0 });
  };
}

// ---------- Összetett mozdulatok (pózok keverése) ----------
function mixPose(a, b, k) {
  const mp = (p, q) => lerpP(p, q, k);
  const ml = (la, lb) => la.map((pl, i) => pl.map((p, j) => mp(p, lb[i]?.[j] ?? p)));
  return {
    ...(k < 0.5 ? a : b),
    c: lerp(a.c, b.c, k),
    far: ml(a.far, b.far),
    body: ml(a.body, b.body),
    near: ml(a.near, b.near),
    head: mp(a.head, b.head),
    extra: k < 0.5 ? a.extra : b.extra,
  };
}
/** Pózok sorozata: [[sablon, t], ...] egyenletes időközökkel. */
function sequence(o) {
  const keys = o.keys.map(([tpl, opt, tt]) => () => TEMPLATES[tpl](opt)(tt));
  return (t) => {
    const n = keys.length - 1;
    const x = clamp(t, 0, 1) * n;
    const i = Math.min(n - 1, Math.floor(x));
    const k = x - i;
    const e = k * k * (3 - 2 * k);
    return mixPose(keys[i](), keys[i + 1](), e);
  };
}

const TEMPLATES = { plank, lunge, stand, kneel, seat, supine, prone, quad, sideLie, stance, frontal, dips, sequence };

export function poseFn(spec) {
  const [tpl, opts] = spec;
  return (TEMPLATES[tpl] || TEMPLATES.kneel)(opts || {});
}


// ---------------- Test, izmok, szögek rajzolása ----------------
const SKIN = { near: '#f3a86b', nearO: '#a9532a', far: '#c9d2de', farO: '#7c889a' };
const f1 = (p) => `${r1(p.x)} ${r1(p.y)}`;
const ln = (a, b, w, col) => `<line x1="${r1(a.x)}" y1="${r1(a.y)}" x2="${r1(b.x)}" y2="${r1(b.y)}" stroke="${col}" stroke-width="${w}"/>`;
const perp = (v) => P(-v.y, v.x);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
/** A szakasz (a→b) felé mutató normálisa, amely a `ref` vektorral egy irányba néz. */
function sideN(a, b, ref) { let n = unit(perp(sub(b, a))); if (dot(n, ref) < 0) n = mul(n, -1); return n; }

function limbSVG(pts, widths, fill, outline) {
  let o = '', f = '';
  for (let i = 0; i < pts.length - 1; i++) {
    o += ln(pts[i], pts[i + 1], widths[i] + 5, outline);
    f += ln(pts[i], pts[i + 1], widths[i], fill);
  }
  return o + f;
}
function band(a, b, s0, s1, n, off, w, col, op) {
  const p0 = add(lerpP(a, b, s0), mul(n, off)), p1 = add(lerpP(a, b, s1), mul(n, off));
  const m = add(lerpP(p0, p1, 0.5), mul(n, w * 0.3));
  return `<path d="M${f1(p0)}Q${f1(m)} ${f1(p1)}" stroke="${col}" stroke-width="${w}" opacity="${op.toFixed(2)}" fill="none" stroke-linecap="round"/>`;
}
const blob = (c, r, col, op) => `<circle cx="${r1(c.x)}" cy="${r1(c.y)}" r="${r}" fill="${col}" opacity="${op.toFixed(2)}"/>`;

function legMuscles(L, front, mc, k) {
  const [hip, knee, ankle, toe] = L;
  const th = sub(knee, hip), sh = sub(ankle, knee);
  const bent = Math.abs(cross(unit(th), unit(sh))) > 0.2;
  const nq = bent ? sideN(hip, knee, mul(sh, -1)) : sideN(hip, knee, front);
  let o = '';
  const c = (key) => mc(key);
  if (c('quads')) o += band(hip, knee, 0.15, 0.88, nq, 7, 13, c('quads'), k);
  if (c('hams')) o += band(hip, knee, 0.15, 0.85, mul(nq, -1), 7, 13, c('hams'), k);
  if (c('adductors')) o += band(hip, knee, 0.3, 0.85, nq, 0, 8, c('adductors'), k);
  if (c('abductors')) o += band(hip, knee, 0.05, 0.5, mul(nq, -1), 2, 11, c('abductors'), k);
  if (c('calves') && toe) o += band(knee, ankle, 0.12, 0.55, sideN(knee, ankle, sub(ankle, toe)), 5, 11, c('calves'), k);
  return o;
}
function armMuscles(A, front, mc, k) {
  const [sh, el, hand] = A;
  const bent = Math.abs(cross(unit(sub(el, sh)), unit(sub(hand, el)))) > 0.2;
  const nb = bent ? sideN(sh, el, sub(hand, el)) : sideN(sh, el, front);
  let o = '';
  if (mc('biceps')) o += band(sh, el, 0.2, 0.85, nb, 4, 9, mc('biceps'), k);
  if (mc('triceps')) o += band(sh, el, 0.2, 0.85, mul(nb, -1), 4, 9, mc('triceps'), k);
  return o;
}

/** Oldalnézeti test: túloldali végtagok (szürkék), törzs, közeli végtagok, fej; rajta a dolgozó izmok. */
function figureSVG(p, mus, t, showGuides) {
  const k = 0.45 + 0.55 * t;
  const mc = (key) => (mus.primary.has(key) ? COL.primary : mus.secondary.has(key) ? COL.secondary : null);
  const kFar = k * 0.55;
  let out = '';
  if (p.kind === 'front') {
    const [hipLine, spine, shLine] = p.body;
    const [hipC, shC] = spine;
    const up = unit(sub(shC, hipC));
    const n = perp(up);
    for (const L of p.near.slice(0, 2)) out += limbSVG(L, [24, 18, 10], SKIN.near, SKIN.nearO);
    const poly = [hipLine[0], hipLine[1], shLine[1], shLine[0]];
    out += `<polygon points="${poly.map(f1).join(' ')}" fill="${SKIN.near}" stroke="${SKIN.nearO}" stroke-width="5" stroke-linejoin="round"/>`;
    out += ln(shC, add(shC, mul(up, B.neck)), 14, SKIN.near);
    // izmok
    for (const L of p.near.slice(0, 2)) {
      const [hj, knee] = L;
      const inner = sideN(hj, knee, sub(hipC, hj));
      if (mc('quads')) out += band(hj, knee, 0.15, 0.85, inner, 0, 12, mc('quads'), k);
      if (mc('adductors')) out += band(hj, knee, 0.2, 0.75, inner, 7, 7, mc('adductors'), k);
      if (mc('abductors')) out += band(hj, knee, 0.05, 0.55, mul(inner, -1), 7, 8, mc('abductors'), k);
      if (mc('glutemed') || mc('glutes')) out += blob(add(hj, mul(inner, -8)), 9, mc('glutemed') || mc('glutes'), k);
      if (mc('hipflex')) out += blob(add(lerpP(hj, knee, 0.08), mul(inner, 5)), 7, mc('hipflex'), k);
    }
    if (mc('abs') || mc('core')) out += band(hipC, shC, 0.08, 0.62, n, 0, 14, mc('abs') || mc('core'), k);
    if (mc('obliques')) { out += band(hipC, shC, 0.1, 0.55, n, 17, 7, mc('obliques'), k); out += band(hipC, shC, 0.1, 0.55, mul(n, -1), 17, 7, mc('obliques'), k); }
    if (mc('chest')) { out += blob(add(lerpP(hipC, shC, 0.82), mul(n, 15)), 10, mc('chest'), k); out += blob(add(lerpP(hipC, shC, 0.82), mul(n, -15)), 10, mc('chest'), k); }
    if (mc('lats')) { out += band(hipC, shC, 0.45, 0.85, n, 25, 7, mc('lats'), k); out += band(hipC, shC, 0.45, 0.85, mul(n, -1), 25, 7, mc('lats'), k); }
    for (const A of p.near.slice(2)) out += limbSVG(A, [15, 12], SKIN.near, SKIN.nearO);
    for (const A of p.near.slice(2)) {
      if (mc('delts') || mc('reardelts')) out += blob(A[0], 10, mc('delts') || mc('reardelts'), k);
      if (mc('biceps')) out += band(A[0], A[1], 0.2, 0.85, P(0, 0), 0, 9, mc('biceps'), k);
      if (mc('triceps')) out += band(A[0], A[1], 0.2, 0.85, P(0, 0), 0, 7, mc('triceps'), k * 0.8);
    }
    out += `<circle cx="${r1(p.head.x)}" cy="${r1(p.head.y)}" r="${B.head}" fill="${SKIN.near}" stroke="${SKIN.nearO}" stroke-width="4"/>`;
    out += blob(add(p.head, P(-8, -2)), 2.6, '#5a2c14', 1) + blob(add(p.head, P(8, -2)), 2.6, '#5a2c14', 1);
    return out;
  }
  const [hip, sh, nk] = p.body[0];
  const spine = unit(sub(sh, hip));
  let front = unit(perp(spine));
  if (p.dir < 0) front = mul(front, -1);
  if (p.supine) front = mul(front, -1);
  const [legF, armF] = p.far;
  const [legN, armN] = p.near;
  // túloldali végtagok
  out += limbSVG(legF, [24, 18, 10], SKIN.far, SKIN.farO) + legMuscles(legF, front, mc, kFar);
  out += limbSVG(armF, [15, 12], SKIN.far, SKIN.farO) + armMuscles(armF, front, mc, kFar);
  // törzs
  out += ln(hip, sh, 47, SKIN.nearO) + ln(sh, nk, 19, SKIN.nearO) + ln(hip, sh, 42, SKIN.near) + ln(sh, nk, 14, SKIN.near);
  const C = (key) => mc(key);
  if (C('abs') || C('core')) out += band(hip, sh, 0.12, 0.62, front, 14, 12, C('abs') || C('core'), k);
  if (C('obliques')) out += band(hip, sh, 0.18, 0.62, front, 2, 13, C('obliques'), k);
  if (C('erectors')) out += band(hip, sh, 0.05, 0.5, mul(front, -1), 14, 10, C('erectors'), k);
  if (C('lats')) out += band(hip, sh, 0.42, 0.85, mul(front, -1), 11, 14, C('lats'), k);
  if (C('upperback')) out += band(hip, sh, 0.75, 1.0, mul(front, -1), 12, 12, C('upperback'), k);
  if (C('chest')) out += band(hip, sh, 0.68, 0.95, front, 14, 13, C('chest'), k);
  if (C('glutes')) out += blob(add(add(hip, mul(front, -13)), mul(spine, -6)), 16, C('glutes'), k);
  if (C('glutemed')) out += blob(add(hip, mul(spine, 14)), 10, C('glutemed'), k);
  if (C('hipflex')) out += blob(add(add(hip, mul(front, 13)), mul(spine, 2)), 9, C('hipflex'), k);
  // közeli láb és kar
  out += limbSVG(legN, [26, 19, 11], SKIN.near, SKIN.nearO) + legMuscles(legN, front, mc, k);
  out += limbSVG(armN, [16, 13], SKIN.near, SKIN.nearO) + armMuscles(armN, front, mc, k);
  if (C('delts')) out += blob(add(sh, mul(front, 3)), 12, C('delts'), k);
  if (C('reardelts')) out += blob(add(sh, mul(front, -7)), 11, C('reardelts'), k);
  // fej arccal
  const face = unit(add(mul(front, 1), mul(spine, 0.25)));
  out += `<circle cx="${r1(p.head.x)}" cy="${r1(p.head.y)}" r="${B.head}" fill="${SKIN.near}" stroke="${SKIN.nearO}" stroke-width="4"/>`;
  out += blob(add(add(p.head, mul(face, 13)), mul(spine, 5)), 3, '#5a2c14', 1);
  out += ln(add(p.head, mul(face, 20)), add(add(p.head, mul(face, 28)), mul(spine, -4)), 5, SKIN.nearO);
  if (showGuides) out += guidesSVG(p, t);
  return out;
}

/** Lagree igazítási jelzések: Silver Angle, Golden Angle, Green Line, Blue Line. */
function guidesSVG(p, t) {
  if (!p.guide) return '';
  const [hip, sh] = p.body[0];
  const lab = (pt, txt, col, anchor = 'start') => `<text x="${r1(pt.x)}" y="${r1(pt.y)}" class="a-glabel" fill="${col}" text-anchor="${anchor}">${txt}</text>`;
  const dl = (a, b, col, w = 5) => `<line x1="${r1(a.x)}" y1="${r1(a.y)}" x2="${r1(b.x)}" y2="${r1(b.y)}" stroke="${col}" stroke-width="${w}" stroke-dasharray="10 7" stroke-linecap="round" opacity=".95"/>`;
  let o = '';
  const back = -p.dir;
  if (p.guide === 'blue') {
    const a = add(sh, mul(unit(sub(sh, hip)), 30)), b = add(hip, mul(unit(sub(hip, sh)), 40));
    o += dl(a, b, '#1c7ed6', 6);
    o += lab(add(lerpP(a, b, 0.5), P(0, -34)), 'Blue Line', '#1c7ed6', 'middle');
  }
  if (p.guide === 'silver' || p.guide === 'lunge') {
    const top = P(hip.x, hip.y - B.torso - 40);
    o += dl(P(hip.x, hip.y + 10), top, '#868e96', 5);
    o += lab(add(top, P(back * 12, -8)), 'Silver Angle', '#868e96', back > 0 ? 'start' : 'end');
  }
  if (p.guide === 'lunge') {
    const [, knee, ankle] = p.near[0];
    o += dl(P(ankle.x, ankle.y + 8), P(ankle.x, knee.y - 34), '#2f9e44', 6);
    o += lab(P(ankle.x + p.dir * 14, knee.y - 40), 'Green Line', '#2f9e44', p.dir > 0 ? 'start' : 'end');
    // térdszög
    const a1 = Math.atan2(hip.y - knee.y, hip.x - knee.x), a2 = Math.atan2(ankle.y - knee.y, ankle.x - knee.x);
    const deg = Math.round(Math.abs(((a1 - a2) * 180) / Math.PI + 540) % 360 - 180);
    const r = 34;
    const pA = add(knee, P(Math.cos(a1) * r, Math.sin(a1) * r)), pB = add(knee, P(Math.cos(a2) * r, Math.sin(a2) * r));
    const sweep = cross(sub(pA, knee), sub(pB, knee)) > 0 ? 1 : 0;
    const gold = '#f08c00';
    o += `<path d="M${f1(pA)}A${r} ${r} 0 0 ${sweep} ${f1(pB)}" stroke="${gold}" stroke-width="6" fill="none"/>`;
    o += lab(add(knee, P(-p.dir * 6 + (p.dir > 0 ? -150 : 40), 54)), `Golden Angle ${deg}°`, gold, 'start');
  }
  return o;
}

// ================= Rajzolás =================

const r1 = (v) => Math.round(v * 10) / 10;
const poly = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${r1(p.x)} ${r1(p.y)}`).join('');
const polys = (list) => list.filter(Boolean).map(poly).join('');

function springPath(x0, x1, y, coils = 12, amp = 3.2) {
  const L = Math.max(2, x1 - x0);
  let d = `M${r1(x0)} ${y}`;
  for (let i = 1; i <= coils * 2; i++) d += `L${r1(x0 + (L * i) / (coils * 2))} ${r1(y + (i % 2 ? -amp : amp))}`;
  return d;
}

function machineSVG() {
  return `
    <line class="a-floor" x1="-400" y1="${FLOOR}" x2="1500" y2="${FLOOR}"/>
    <rect class="a-frame" x="20" y="${FLOOR - 16}" width="960" height="14" rx="5"/>
    <rect class="a-ped" x="48" y="${TOP + 12}" width="136" height="${FLOOR - TOP - 28}" rx="8"/>
    <rect class="a-ped" x="816" y="${TOP + 12}" width="136" height="${FLOOR - TOP - 28}" rx="8"/>
    <rect class="a-rail" x="180" y="${TOP + 34}" width="640" height="9" rx="4"/>
    <circle class="a-pulley" cx="${PULLEY.x}" cy="${PULLEY.y}" r="9"/>
    <path class="a-handle" d="M78 ${TOP}L${FH.x} ${FH.y + 6}M922 ${TOP}L${RH.x} ${RH.y + 6}"/>
    <circle class="a-grip" cx="${FH.x}" cy="${FH.y}" r="8"/><circle class="a-grip" cx="${RH.x}" cy="${RH.y}" r="8"/>
    <rect class="a-plat" x="40" y="${TOP}" width="160" height="13" rx="4"/>
    <rect class="a-plat" x="800" y="${TOP}" width="160" height="13" rx="4"/>
    <g class="a-springs"></g>
    <g class="a-car">
      <rect class="a-carbody" x="${CX0}" y="${TOP}" width="${CW}" height="20" rx="5"/>
      <rect class="a-stripe" x="${CX0 + 44}" y="${TOP}" width="5" height="6"/>
      <rect class="a-stripe" x="${CX0 + 162}" y="${TOP}" width="5" height="6"/>
      <rect class="a-stripe" x="${CX0 + 281}" y="${TOP}" width="5" height="6"/>
      <circle class="a-wheel" cx="${CX0 + 34}" cy="${TOP + 27}" r="6"/>
      <circle class="a-wheel" cx="${CX0 + CW - 34}" cy="${TOP + 27}" r="6"/>
      <text class="a-label" x="${CX0 + CW / 2}" y="${FLOOR + 34}" text-anchor="middle">Kocsi</text>
    </g>
    <text class="a-label" x="120" y="${FLOOR + 34}" text-anchor="middle">Elülső platform</text>
    <text class="a-label" x="880" y="${FLOOR + 34}" text-anchor="middle">Hátsó platform</text>`;
}

/** A rugók száma és színe a gyakorlat rugóleírásából (klasszikus jelölés: sárga = könnyű, piros = nehéz). */
export function parseSprings(text) {
  const s = String(text || '').toLowerCase();
  const num = (re) => { const m = s.match(re); return m ? Number(m[1]) : 0; };
  let light = num(/(\d+)(?:\s*[–-]\s*\d+)?\s*(?:sárga|könnyű rugó)/);
  const heavy = num(/(\d+)(?:\s*[–-]\s*\d+)?\s*piros/);
  if (!light && !heavy && !/nincs rugó/.test(s)) light = 1;
  return { light, heavy };
}

/**
 * Animáció beillesztése egy elembe.
 * @param host  HTMLElement
 * @param ex    gyakorlat (id, springs …)
 * @param opts  { springColors: {light, heavy}, autoplay }
 */
export function mountAnimation(host, ex, { springColors = { light: '#222', heavy: '#9aa0a6' }, still = null, note = 'Egyszerűsített oldalnézet' } = {}) {
  const spec = SPECS[ex.id] || fallbackSpec(ex);
  const fn = poseFn(spec);
  const period = (spec[2]?.period || 4.2) * 1000;
  const springs = parseSprings(ex.springs);
  const mus = musclesOf(ex);
  const hasGuide = !!fn(1).guide;
  let showGuides = true;

  // nézet-keret: a gép + a mozgás teljes terjedelme
  let minX = 10, maxX = 990, minY = TOP - 60;
  for (let i = 0; i <= 8; i++) {
    const p = fn(i / 8);
    for (const pl of [...p.far, ...p.body, ...p.near]) for (const q of pl || []) { minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); }
    minX = Math.min(minX, p.head.x - 30); maxX = Math.max(maxX, p.head.x + 30); minY = Math.min(minY, p.head.y - 30);
  }
  const vb = [Math.floor(minX - 40), Math.floor(minY - 26), 0, 0];
  vb[2] = Math.ceil(maxX + 40) - vb[0];
  vb[3] = FLOOR + 48 - vb[1];

  host.classList.add('anim');
  host.innerHTML = `
    <svg class="anim-svg" viewBox="${vb.join(' ')}" role="img" aria-label="Animáció: ${ex.name}">
      ${machineSVG()}
      <g class="a-extra"></g>
      <g class="a-fig"></g>
    </svg>
    <div class="anim-bar">
      <button type="button" class="anim-btn" data-play aria-label="Szünet">❚❚</button>
      <button type="button" class="anim-btn anim-speed" data-speed>1×</button>
      ${hasGuide ? '<button type="button" class="anim-btn anim-guides on" data-guides>Szögek</button>' : ''}
      <span class="anim-note">${note}</span>
    </div>`;
  const svg = host.querySelector('svg');
  const car = svg.querySelector('.a-car');
  const springG = svg.querySelector('.a-springs');
  const extraG = svg.querySelector('.a-extra');
  const figG = svg.querySelector('.a-fig');

  // rugók (legfeljebb 4 látszik egymás mögött)
  const springList = [];
  for (let i = 0; i < Math.min(springs.light, 4); i++) springList.push(springColors.light);
  for (let i = 0; i < Math.min(springs.heavy, 3); i++) springList.push(springColors.heavy);
  const shown = springList.slice(0, 5);
  springG.innerHTML = shown.map((col, i) => {
    const y = TOP + 24 + (i - (shown.length - 1) / 2) * 6;
    return `<path class="a-spring-h" data-y="${y}"/><path class="a-spring" style="stroke:${col}" data-y="${y}"/>`;
  }).join('');
  const springEls = [...springG.children];

  let lastT = 0;
  const draw = (t) => {
    const p = fn(t);
    car.setAttribute('transform', `translate(${r1(p.c)} 0)`);
    for (const el of springEls) el.setAttribute('d', springPath(SPRING_ANCHOR, CX0 + p.c + 40, Number(el.dataset.y)));
    lastT = t;
    figG.innerHTML = figureSVG(p, mus, t, showGuides);
    extraG.innerHTML = p.extra.map((x) => `<path class="a-${x.kind}" d="${poly(x.pts)}"/>`).join('');
  };

  let playing = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let speed = 1;
  let phase = 0;
  let last = 0;
  let raf = 0;
  let visible = true;
  const loop = (now) => {
    raf = 0;
    if (!host.isConnected) { io?.disconnect(); return; }
    if (last) phase = (phase + ((now - last) * speed) / period) % 1;
    last = now;
    // oda-vissza, lassuló végpontokkal
    draw(0.5 - 0.5 * Math.cos(phase * Math.PI * 2));
    if (playing && visible) raf = requestAnimationFrame(loop);
  };
  const start = () => { if (!raf && playing && visible) { last = 0; raf = requestAnimationFrame(loop); } };
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((en) => { visible = en.some((e) => e.isIntersecting); start(); }) : null;
  io?.observe(host);

  const playBtn = host.querySelector('[data-play]');
  const syncBtn = () => { playBtn.textContent = playing ? '❚❚' : '▶'; playBtn.setAttribute('aria-label', playing ? 'Szünet' : 'Lejátszás'); };
  host.querySelector('[data-guides]')?.addEventListener('click', (e) => {
    showGuides = !showGuides;
    e.currentTarget.classList.toggle('on', showGuides);
    if (!playing) draw(lastT);
  });
  playBtn.addEventListener('click', () => { playing = !playing; syncBtn(); start(); });
  host.querySelector('[data-speed]').addEventListener('click', (e) => {
    speed = speed === 1 ? 0.5 : speed === 0.5 ? 1.5 : 1;
    e.currentTarget.textContent = `${speed === 0.5 ? '½' : speed}×`;
  });
  svg.addEventListener('click', () => { playing = !playing; syncBtn(); start(); });
  syncBtn();
  if (typeof still === 'number') { playing = false; draw(still); return { destroy() {} }; }
  draw(0);
  start();
  return { destroy() { io?.disconnect(); if (raf) cancelAnimationFrame(raf); } };
}
