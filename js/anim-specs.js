// Gyakorlat → mozgássablon hozzárendelés (az anim.js sablonjaihoz).
// Pontok: C(u) = a kocsi u-adik pontja (0 = elülső szél, 330 = hátsó szél),
// ['FP', x] elülső platform, ['RP', x] hátsó platform, ['F', x] padló, ['FH'] / ['RH'] fogantyú, ['G'] gránát-fogantyú.
// A gép eleje bal oldalt van; dir: -1 = előre néz (a gép eleje felé), +1 = hátrafelé néz.

const C = (u, dy = 0) => ['C', u, dy];
const FP = (x = 150) => ['FP', x];
const RP = (x = 860) => ['RP', x];
const F = (x) => ['F', x];
const FH = ['FH'];
const RH = ['RH'];
const G = ['G'];

const tw = ([tpl, o, extra]) => [tpl, { ...o, twist: true }, extra];
const fly = ([tpl, o, extra]) => [tpl, { ...o, fly: true }, extra];
const slow = ([tpl, o]) => [tpl, o, { period: 6 }];

// ---- Támaszok (plank-család) ----
const WHEELBARROW = ['plank', { hands: FH, base: C(40), kneel: true }];
const REV_WHEELBARROW = ['plank', { hands: C(40), base: FP(185), kneel: true }];
const GIANT_WHEELBARROW = ['plank', { hands: C(290), base: RP(850), kneel: true }];
const GIANT_REV_WHEELBARROW = ['plank', { hands: RH, base: C(290), kneel: true }];
const SAW = ['plank', { hands: FP(170), base: C(40), kneel: true, fore: true, e: [0.62, 0.8] }];
const REV_SAW = ['plank', { hands: C(40), base: FP(185), kneel: true, fore: true, e: [0.62, 0.8] }];
const GIANT_SAW = ['plank', { hands: C(290), base: RP(860), kneel: true, fore: true, e: [0.62, 0.8] }];
const GIANT_REV_SAW = ['plank', { hands: RP(830), base: C(260), kneel: true, fore: true, e: [0.62, 0.8] }];
const KCRUNCH = ['plank', { hands: FP(170), base: C(40), kneel: true, fore: true, style: 'tuck' }];
const REV_KCRUNCH = ['plank', { hands: C(40), base: FP(185), kneel: true, fore: true, style: 'tuck' }];
const GIANT_KCRUNCH = ['plank', { hands: C(290), base: RP(860), kneel: true, fore: true, style: 'tuck' }];
const GIANT_REV_KCRUNCH = ['plank', { hands: RP(830), base: C(260), kneel: true, fore: true, style: 'tuck' }];
const BEAR = ['plank', { hands: FP(160), base: C(40), style: 'bear' }];
const REV_BEAR = ['plank', { hands: C(40), base: FP(130), style: 'bear' }];
const GIANT_BEAR = ['plank', { hands: C(280), base: RP(870), style: 'bear' }];
const GIANT_REV_BEAR = ['plank', { hands: RP(840), base: C(270), style: 'bear' }];
const PIKE = ['plank', { hands: FP(170), base: C(40), fore: true, style: 'pike' }];
const REV_PIKE = ['plank', { hands: C(40), base: FP(120), style: 'pike' }];
const GIANT_PIKE = ['plank', { hands: C(290), base: RP(880), fore: true, style: 'pike' }];
const GIANT_REV_PIKE = ['plank', { hands: RP(830), base: C(260), style: 'pike' }];
const MEGA_PIKE = ['plank', { hands: G, base: C(300), style: 'pike' }];
const CATFISH = ['plank', { hands: FH, base: C(40), style: 'catfish' }];
const PLANK = ['plank', { hands: FH, base: C(40), style: 'line' }];
const REV_PLANK = ['plank', { hands: C(40), base: FP(130), style: 'line' }];
const GIANT_PLANK = ['plank', { hands: C(290), base: RP(870), style: 'line' }];
const GIANT_REV_PLANK = ['plank', { hands: RH, base: C(290), kneel: true }];
const SNAKE = ['plank', { hands: FP(160), base: C(40), style: 'bear', twist: true }];
const REV_SNAKE = ['plank', { hands: C(40), base: FP(130), style: 'bear', twist: true }];
const GIANT_SNAKE = ['plank', { hands: C(280), base: RP(870), style: 'bear', twist: true }];
const GIANT_REV_SNAKE = ['plank', { hands: RP(840), base: C(270), style: 'bear', twist: true }];
const COBRA = ['plank', { hands: FP(190), base: C(40), kneel: true, style: 'sag' }];
const REV_COBRA = ['plank', { hands: C(60), base: FP(185), kneel: true, style: 'sag' }];
const GIANT_COBRA = ['plank', { hands: C(270), base: RP(850), kneel: true, style: 'sag' }];
const TCOBRA = ['plank', { hands: FP(190), base: C(40), style: 'sag', twist: true }];
const REV_TCOBRA = ['plank', { hands: C(60), base: FP(130), style: 'sag', twist: true }];
const GIANT_TCOBRA = ['plank', { hands: C(270), base: RP(860), style: 'sag', twist: true }];
const GIANT_REV_TCOBRA = ['plank', { hands: RP(830), base: C(260), style: 'sag', twist: true }];

// ---- Kábeles térdelés / állás / ülés ----
const kneelRear = (arms, o = {}) => ['kneel', { knee: C(150), dir: 1, arms, hold: 'cable', c: [20, 110], ...o }];
const kneelFront = (arms, o = {}) => ['kneel', { knee: C(170), dir: -1, arms, hold: 'cable', c: [20, 110], ...o }];
const standBehind = (arms, o = {}) => ['stand', { at: F(1090), dir: -1, arms, hold: 'cable', c: [20, 110], ...o }];
const seatRP = (arms, o = {}) => ['seat', { at: RP(920), dir: 1, legs: 'hang', arms, hold: 'cable', c: [20, 110], ...o }];

// ---- Kitörések ----
const ELEVATOR = ['lunge', { front: FP(110), back: C(40), W: [170, 320], Lf: [0.94, 0.7], Lb: [0.95, 0.97], lean: [5, 15] }];
const ESCALATOR = ['lunge', { front: C(100), back: FP(120), W: [200, 330], Lf: [0.94, 0.7], Lb: [0.95, 0.97], lean: [5, 15] }];
const XPRESS = ['lunge', { front: RP(830), back: C(280), W: [170, 320], Lf: [0.94, 0.7], Lb: [0.95, 0.97], lean: [5, 15] }];
const up = ([tpl, o]) => [tpl, { ...o, lean: [0, 2] }];
const kicks = ([tpl, o]) => [tpl, { ...o, W: [250, 330], Lf: [0.72, 0.7] }];

// ---- Hasprés ülésben ----
const SUPER_CRUNCH = ['seat', { at: RP(880), dir: -1, legs: 'hook', feet: C(300), D: [0.95, 0.6], lean: [-30, 25], arms: 'reach', strap: true }];
const REV_SUPER_CRUNCH = ['seat', { at: C(250), dir: 1, legs: 'hook', feet: RP(830), D: [0.95, 0.6], lean: [-30, 25], arms: 'reach', strap: true }];

// ---- Négykézláb rúgások ----
const SCRAMBLED = ['quad', { knee: C(150), dir: 1, kick: 'free', from: [0.1, -0.5], to: [-0.8, -0.15], bungee: true, c: [30, 110] }];
const FROGGY = ['quad', { knee: C(150), dir: 1, kick: 'free', from: [0.05, -0.45], to: [-0.72, -0.3], bungee: true, c: [30, 110] }];
const DONKEY = ['quad', { knee: C(150), dir: 1, kick: 'pad', target: ['FP', 192, -10], D: [0.55, 0.97] }];
const SPIDER = ['quad', { knee: C(150), dir: 1, kick: 'pad', target: ['FP', 192, -10], D: [0.55, 0.95] }];
const BUNGEE_KICK = ['quad', { knee: C(120), dir: 1, fore: true, kick: 'free', from: [0.1, -0.5], to: [-0.6, 0.45], bungee: true, c: [20, 20] }];

// ---- Állások szemből ----
const SQUAT = (o = {}) => ['stance', { a: FP(150), b: C(40), W: [140, 260], ra: [0.97, 0.72], rb: [0.97, 0.72], arms: 'prayer', ...o }];

export const SPECS = {
  // Has (core)
  wheelbarrow: WHEELBARROW,
  'reverse-wheelbarrow': REV_WHEELBARROW,
  'giant-wheelbarrow': GIANT_WHEELBARROW,
  'giant-reverse-wheelbarrow': GIANT_REV_WHEELBARROW,
  saw: SAW,
  'reverse-saw': REV_SAW,
  'giant-saw': GIANT_SAW,
  'giant-reverse-saw': GIANT_REV_SAW,
  'kneeling-crunch': KCRUNCH,
  'reverse-kneeling-crunch': REV_KCRUNCH,
  'giant-kneeling-crunch': GIANT_KCRUNCH,
  'giant-reverse-kneeling-crunch': GIANT_REV_KCRUNCH,
  bear: BEAR,
  'reverse-bear': REV_BEAR,
  'giant-bear': GIANT_BEAR,
  'giant-reverse-bear': GIANT_REV_BEAR,
  'plank-to-pike': PIKE,
  'reverse-plank-to-pike': REV_PIKE,
  'giant-plank-to-pike': GIANT_PIKE,
  'giant-reverse-plank-to-pike': GIANT_REV_PIKE,
  'mega-plank-to-pike': MEGA_PIKE,
  catfish: CATFISH,
  'reverse-catfish': ['plank', { hands: RH, base: C(300), style: 'catfish' }],
  'catfish-push-ups': ['plank', { hands: FH, base: C(40), style: 'push' }],
  'mini-catfish': ['plank', { hands: FH, base: C(60), style: 'catfish', e: [0.95, 0.7] }],
  'mega-catfish': ['plank', { hands: FH, base: C(300), style: 'line', e: [0.75, 0.98] }],
  'twisted-catfish': tw(CATFISH),
  'ice-breaker': ['plank', { hands: FH, base: C(170), kneel: true, e: [0.7, 0.96] }],
  spoon: ['plank', { hands: FH, base: C(10), style: 'pike' }],
  'spoon-triceps-dips': ['plank', { hands: FH, base: C(10), style: 'push' }],
  'giant-spoon': ['plank', { hands: RH, base: C(300), style: 'pike' }],
  'giant-spoon-triceps-dips': ['plank', { hands: RH, base: C(300), style: 'push' }],
  cobra: COBRA,
  'reverse-cobra': REV_COBRA,
  'giant-cobra': GIANT_COBRA,
  'super-crunch': SUPER_CRUNCH,
  'reverse-super-crunch': REV_SUPER_CRUNCH,
  's-crunch': ['seat', { at: C(200), dir: -1, legs: 'hook', feet: C(20), lean: [-35, 20], arms: 'reach', strap: true, c: [30, 30] }],
  'giant-crunch': ['seat', { at: RP(930), dir: -1, legs: 'hook', feet: RP(810), lean: [-40, 15], arms: 'reach', strap: true }],
  'mega-crunch': ['seat', { at: C(200), dir: -1, legs: 'hook', feet: C(20), lean: [-40, 10], arms: 'hold', hold: 'cable', strap: true, c: [40, 140] }],
  'mega-leg-lift': ['supine', { at: C(260), headDir: 1, thigh: [15, 80], knee: [0, 0], arms: 'reach', hold: 'cable', c: [40, 120] }],
  'straight-arm-crunch': ['supine', { at: C(260), headDir: 1, curl: [0, 30], thigh: [45, 45], knee: [0, 0], arms: 'angel', armT: [1, 0], hold: 'cable', c: [30, 110] }],
  'leg-extensions': ['supine', { at: C(60), headDir: -1, thigh: [90, 30], knee: [90, 0], arms: 'side', footCable: true, c: [10, 120] }],
  'knee-strap-crunch': ['supine', { at: C(250), headDir: 1, curl: [0, 30], thigh: [90, 90], knee: [90, 90], arms: 'reach', strap: true, c: [20, 70] }],
  'reverse-crunch': ['supine', { at: C(250), headDir: 1, thigh: [75, 130], knee: [80, 110], arms: 'side', c: [10, 60] }],
  'bungee-roll-down': ['seat', { at: C(100), dir: -1, legs: 'hook', feet: FP(170), D: [0.6, 0.92], lean: [15, -45], arms: 'hold', hold: 'bungee' }],
  teaser: ['plank', { hands: ['FH', 0, -30], base: C(40), style: 'pike' }],
  'mini-teaser': ['plank', { hands: FH, base: C(160), style: 'pike', e: [0.9, 0.6] }],
  burpee: ['sequence', {
    keys: [
      ['stand', { at: FP(110), dir: 1, arms: 'down' }, 0],
      ['plank', { hands: C(30), base: FP(110), style: 'pike', e: [0.5, 0.5] }, 0],
      ['plank', { hands: C(30), base: FP(110), style: 'line' }, 1],
    ],
  }, { period: 5 }],
  superhuman: ['kneel', { knee: C(200), dir: -1, tilt: [0, 38], lean: [0, 38], arms: 'reach', c: [0, 0] }],
  superman: ['prone', { at: C(110), headDir: -1, lift: [0, 18], legLift: [0, 12], arms: 'reachUp' }],

  // Ferde hasizom
  'twisted-wheelbarrow': tw(WHEELBARROW),
  'reverse-twisted-wheelbarrow': tw(REV_WHEELBARROW),
  'giant-twisted-wheelbarrow': tw(GIANT_WHEELBARROW),
  'giant-reverse-twisted-wheelbarrow': tw(GIANT_REV_WHEELBARROW),
  'twisted-plank': tw(PLANK),
  'reverse-twisted-plank': tw(REV_PLANK),
  'giant-twisted-plank': tw(GIANT_PLANK),
  'giant-reverse-twisted-plank': tw(GIANT_REV_PLANK),
  'twisted-saw': tw(SAW),
  'giant-reverse-twisted-saw': tw(GIANT_REV_SAW),
  'giant-twisted-kneeling-crunch': tw(GIANT_KCRUNCH),
  'giant-reverse-twisted-kneeling-crunch': tw(GIANT_REV_KCRUNCH),
  'side-plank': ['plank', { hands: FP(170), base: C(40), fore: true, side: true }],
  'leaning-tower': ['plank', { hands: FH, base: C(40), side: true, e: [0.75, 0.97] }],
  nighthawk: ['plank', { hands: FP(170), base: C(40), fore: true, style: 'pike', side: true }],
  'twisted-plank-to-pike': tw(PIKE),
  'reverse-twisted-plank-to-pike': ['plank', { hands: C(40), base: FP(120), fore: true, style: 'pike', twist: true }],
  'giant-twisted-plank-to-pike': tw(GIANT_PIKE),
  'giant-reverse-twisted-plank-to-pike': tw(GIANT_REV_PIKE),
  'mega-twisted-plank-to-pike': tw(MEGA_PIKE),
  'dancing-bear': tw(BEAR),
  'reverse-dancing-bear': tw(REV_BEAR),
  'giant-dancing-bear': tw(GIANT_BEAR),
  'giant-reverse-dancing-bear': tw(GIANT_REV_BEAR),
  snake: SNAKE,
  'reverse-snake': REV_SNAKE,
  'giant-snake': GIANT_SNAKE,
  'giant-reverse-snake': GIANT_REV_SNAKE,
  'twisted-cobra': TCOBRA,
  'reverse-twisted-cobra': REV_TCOBRA,
  'giant-twisted-cobra': GIANT_TCOBRA,
  'giant-reverse-twisted-cobra': GIANT_REV_TCOBRA,
  'french-twist': ['plank', { hands: RH, base: C(300), style: 'pike', twist: true }],
  'scrambled-eggs': SCRAMBLED,
  'flying-scrambled-eggs': fly(SCRAMBLED),
  'froggy-kicks': FROGGY,
  'flying-froggy-kicks': fly(FROGGY),
  'flying-froggy-kicks-push-up': fly(FROGGY),
  'kneeling-torso-twist': ['frontal', { pose: 'kneel', at: C(160), arms: 'twist', hold: 'cable', c: [40, 120] }],
  'leaning-torso-twist': ['frontal', { pose: 'kneel', at: C(160), arms: 'twist', lean: [30, 30], hold: 'cable', c: [40, 120] }],
  'tailbone-torso-twist': ['frontal', { pose: 'v', at: C(160), arms: 'twist', hold: 'cable', c: [40, 120] }],
  mermaid: ['frontal', { at: C(150), bend: [-5, 30] }, { period: 5 }],
  'mermaid-crunch': ['frontal', { at: RP(880), bend: [0, 32], lean: [0, 25] }],
  'carriage-mermaid': ['frontal', { at: C(160), bend: [-5, 30] }, { period: 5 }],
  'twisted-mermaid-crunch': ['frontal', { at: RP(880), bend: [5, 35], lean: [10, 35] }],
  'soul-train': ['seat', { at: RP(880), dir: -1, legs: 'hook', feet: C(300), D: [0.95, 0.6], lean: [-25, 15], arms: 'reach', strap: true }],
  'reverse-soul-train': REV_SUPER_CRUNCH,
  'smooth-criminal': ['stance', { a: FP(150), b: C(30), W: [130, 270], ra: [0.95, 0.8], rb: [0.97, 0.95], arms: 'out' }],

  // Kitörések
  'elevator-lunge': ELEVATOR,
  'elevator-lunge-carriage-kicks': kicks(ELEVATOR),
  'upright-elevator-lunge': up(ELEVATOR),
  'escalator-lunge': ESCALATOR,
  'escalator-lunge-moonwalker': ['lunge', { ...ESCALATOR[1], W: [180, 330], lean: [10, 10] }],
  'escalator-lunge-carriage-kicks': kicks(ESCALATOR),
  'upright-escalator-lunge': up(ESCALATOR),
  'runners-lunge': ['lunge', { front: FP(120), back: C(20), W: [180, 330], Lf: [0.62, 0.6], Lb: [0.92, 0.97], lean: [55, 60], handsTo: FP(56) }],
  'reverse-runners-lunge': ['lunge', { front: RP(840), back: C(300), W: [180, 330], Lf: [0.62, 0.6], Lb: [0.92, 0.97], lean: [55, 60], handsTo: RP(905) }],
  'curtsy-lunge': ['lunge', { ...ELEVATOR[1], arms: 'hold' }],
  'fifth-lunge': ['lunge', { ...ELEVATOR[1], arms: 'hold', lean: [0, 6] }],
  'xpress-lunge': XPRESS,
  'xpress-lunge-carriage-kicks': kicks(XPRESS),
  'upright-xpress-lunge': up(XPRESS),
  'giant-curtsy-lunge': ['lunge', { ...XPRESS[1], arms: 'hold' }],
  'side-lunge': ['stance', { a: C(290), b: RP(870), W: [150, 300], ra: [0.97, 0.97], rb: [0.95, 0.68], arms: 'prayer' }],
  'back-lunge': ['lunge', { front: F(480), back: C(300), W: [100, 240], Lf: [0.95, 0.7], Lb: [0.8, 0.85], lean: [5, 15] }],
  'super-lunge': ['lunge', { front: C(250), back: C(20), W: 230, Lf: [0.92, 0.66], Lb: [0.75, 0.62], lean: [5, 10], c: [20, 20] }],
  'super-lunge-standing-row': ['lunge', { front: C(250), back: C(20), W: 230, Lf: [0.85, 0.85], Lb: [0.72, 0.72], lean: [20, 20], arms: 'row', hold: 'cable', c: [20, 100] }],
  'super-lunge-bicep-curl': ['lunge', { front: C(250), back: C(20), W: 230, Lf: [0.85, 0.85], Lb: [0.72, 0.72], lean: [10, 10], arms: 'curl', hold: 'cable', c: [20, 100] }],
  'stationary-lunge': ['lunge', { front: F(1040), back: F(1200), Lf: [0.95, 0.68], Lb: [0.95, 0.72], lean: [5, 10], arms: 'hold', hold: 'cable', c: [20, 80] }],
  'spider-lunge': ['stance', { a: C(300), b: F(820), W: [200, 314], ra: [0.97, 0.97], rb: [0.95, 0.66], arms: 'prayer' }],
  'floor-lunge': ['lunge', { front: F(120), back: C(150), W: [240, 330], Lf: [0.95, 0.72], Lb: [0.85, 0.92], lean: [10, 25] }],
  'reverse-floor-lunge': ['lunge', { front: F(700), back: C(60), W: [180, 300], Lf: [0.95, 0.72], Lb: [0.85, 0.92], lean: [10, 25] }],
  'floor-lunge-long-jump-hold': ['lunge', { front: F(120), back: C(150), W: [300, 330], Lf: [0.74, 0.7], Lb: [0.9, 0.92], lean: [25, 28] }],

  // Farizom
  'spider-kicks': SPIDER,
  'flying-spider-kicks': fly(SPIDER),
  'side-spider-kick': ['stance', { a: F(600), b: C(300), W: [150, 280], ra: [0.95, 0.85], rb: [0.97, 0.97], arms: 'hips' }],
  'mega-donkey-kicks': DONKEY,
  'flying-mega-donkey-kicks': fly(DONKEY),
  'bungee-kicks': BUNGEE_KICK,
  'flying-bungee-kicks': fly(BUNGEE_KICK),
  'bungee-kick-hamstring-curl': ['quad', { knee: C(120), dir: 1, fore: true, kick: 'free', from: [-0.9, 0.05], to: [-0.5, 0.35], bungee: true, c: [20, 20] }],
  'lateral-bungee-raise': ['sideLie', { elbow: C(260), headDir: 1, mode: 'lift', lift: [5, 40], strap: true }],
  'carriage-kick': ['lunge', { front: FP(110), back: C(40), W: [200, 330], Lf: [0.74, 0.72], Lb: [0.9, 0.97], lean: [20, 22] }],
  'hamstring-curls': ['supine', { at: C(130), headDir: 1, bridge: [22, 26], legs: 'feet', feet: FH, D: [0.97, 0.6], arms: 'side' }],
  'mega-hamstring-curls': ['supine', { at: RP(880), headDir: 1, bridge: [20, 25], legs: 'feet', feet: C(150), D: [0.97, 0.6], arms: 'side' }],
  'reverse-mega-hamstring-curls': ['supine', { at: C(60), headDir: -1, bridge: [10, 18], legs: 'feet', feet: RP(830), D: [0.97, 0.62], arms: 'side' }],
  'glute-bridge': ['supine', { at: C(130), headDir: 1, bridge: [5, 28], legs: 'feet', feet: FP(180), D: [0.62, 0.62], arms: 'side' }],
  'side-lying-leg-press-footbar': ['sideLie', { elbow: C(150), headDir: 1, mode: 'press', target: FH, D: [0.68, 0.97] }],
  'side-lying-leg-press-footstrap': ['sideLie', { elbow: C(200), headDir: 1, mode: 'lift', lift: [-5, 25], strap: true, c: [10, 60] }],
  'side-lying-leg-sweep': ['sideLie', { elbow: C(200), headDir: 1, mode: 'lift', lift: [0, 35], strap: true, c: [10, 60] }],
  clamshell: ['sideLie', { elbow: C(200), headDir: 1, mode: 'clam', lift: [5, 50], strap: true }],
  'broken-clamshell': ['sideLie', { elbow: C(200), headDir: 1, mode: 'clam', lift: [10, 40], strap: true }],

  // Comb
  'standing-inner-thighs': ['stance', { a: FP(150), b: C(40), W: [120, 260], ra: [0.98, 0.98], rb: [0.98, 0.98], arms: 'prayer' }],
  'reverse-standing-inner-thighs': ['stance', { a: C(290), b: RP(870), W: [120, 260], ra: [0.98, 0.98], rb: [0.98, 0.98], arms: 'cable' }],
  'reverse-kneeling-inner-thighs': ['stance', { a: C(300), b: RP(870), W: [60, 160], kneel: true, arms: 'cable' }],
  'standing-outer-thighs': ['stance', { a: FP(150), b: C(30), W: [140, 240], ra: [0.98, 0.98], rb: [0.98, 0.98], arms: 'hips' }],
  skater: ['stance', { a: FP(160), b: C(20), W: [140, 300], ra: [0.85, 0.66], rb: [0.98, 0.98], arms: 'prayer' }],
  'baby-skater': ['stance', { a: FP(170), b: C(10), W: [120, 220], ra: [0.9, 0.78], rb: [0.98, 0.98], arms: 'prayer' }],
  'side-kicks': ['stance', { a: F(150), b: C(20), W: [110, 260], ra: [0.97, 0.95], rb: [0.97, 0.97], arms: 'hips' }],
  'light-squat': SQUAT(),
  'super-squat': SQUAT({ a: C(300), b: RP(870), arms: 'cable' }),
  'narrow-squat': SQUAT({ a: FP(180), b: C(10), W: [60, 150], ra: [0.97, 0.7], rb: [0.97, 0.7] }),
  'heavy-squat': SQUAT({ ra: [0.97, 0.66], rb: [0.97, 0.66] }),
  'giant-squats': ['stand', { at: F(1090), dir: -1, depth: [0, 0.8], arms: 'reach', hold: 'cable', c: [20, 120] }],
  'single-leg-squat': ['stand', { at: RP(880), dir: -1, depth: [0, 0.6], freeLeg: 'back', arms: 'reach', hold: 'cable', c: [20, 100] }],
  deadlift: ['stand', { at: RP(880), dir: -1, hinge: [0, 70], freeLeg: 'back', arms: 'down', hold: 'cable', c: [20, 100] }],

  // Kar
  'tailbone-biceps-curl': ['seat', { at: C(150), dir: 1, legs: 'v', lean: [-25, -25], arms: 'curl', hold: 'cable', c: [20, 110] }],
  'giant-biceps-curl': standBehind('curl'),
  'lying-biceps-curl': ['supine', { at: C(60), headDir: -1, thigh: 90, knee: 90, arms: 'curl', hold: 'cable', c: [20, 110] }],
  'kneeling-biceps-pulldown': ['kneel', { knee: C(200), dir: 1, lean: [30, 30], handAt: RH, D: [0.97, 0.55], arms: 'curl' }],
  'kneeling-biceps-curl': kneelRear('curl'),
  'mega-preacher-curl': kneelRear('preacher', { lean: [25, 25], c: [20, 100] }),
  'kneeling-triceps-pulldown': kneelRear('triPush', { lean: [15, 15], c: [20, 100] }),
  'kneeling-triceps-extension': kneelFront('triExt', { c: [20, 100] }),
  'giant-triceps-extension': seatRP('triExt', { c: [20, 100] }),
  'triceps-dips': ['dips', {}],
  'swimming-triceps-press': ['prone', { at: C(250), headDir: 1, lift: [12, 12], arms: 'pronePress', hold: 'cable', c: [20, 110] }],
  'lying-triceps-press': ['supine', { at: C(250), headDir: 1, thigh: 90, knee: 90, arms: 'skull', hold: 'cable', c: [20, 110] }],
  'triceps-press-handlebars': ['plank', { hands: FH, base: C(130), kneel: true, style: 'push' }],
  'flying-push-ups': ['plank', { hands: FH, base: C(160), style: 'push' }],

  // Hát, mellkas, váll
  'sexy-back': kneelRear('sweepBack', { tilt: [10, 10], lean: [50, 50] }),
  'leaning-sexy-back': kneelRear('sweepBack', { knee: C(120), tilt: [-25, -25], lean: [-25, -25] }),
  'giant-sexy-back': standBehind('sweepBack', { hinge: [45, 45] }),
  'kneeling-lat-pulldown': ['kneel', { knee: C(200), dir: 1, lean: [25, 25], handAt: ['RH', 0, -20], D: [0.97, 0.6], arms: 'row' }],
  'mega-lats-pulldown': ['supine', { at: C(250), headDir: 1, thigh: 90, knee: 90, arms: 'pulldown', hold: 'cable', c: [20, 110] }],
  'seated-row': ['seat', { at: C(60), dir: 1, legs: 'long', lean: [5, -5], arms: 'row', hold: 'cable', c: [20, 110] }],
  'one-arm-row': kneelRear('row', { lean: [30, 30], oneArm: true, c: [20, 100] }),
  'mega-rows': ['seat', { at: C(60), dir: 1, legs: 'fold', arms: 'row', hold: 'cable', c: [20, 110] }],
  swimmer: ['prone', { at: C(250), headDir: 1, lift: [10, 14], legLift: [0, 8], arms: 'swim', hold: 'cable', c: [20, 100] }],
  sphinx: ['plank', { hands: RP(820), base: C(180), kneel: true, style: 'push' }],
  'chest-opener': kneelRear('opener'),
  'giant-chest-opener': standBehind('opener'),
  newspaper: kneelRear('newspaper', { c: [20, 90] }),
  'mega-chest-fly': ['seat', { at: C(200), dir: -1, legs: 'hook', feet: C(20), arms: 'fly', hold: 'cable', strap: true, c: [20, 110] }],
  'giant-chest-press': seatRP('chestPress', { lean: [-10, -10] }),
  'chest-press-c-curve': ['plank', { hands: FH, base: C(130), kneel: true, style: 'push' }],
  'tree-hugger': kneelFront('fly'),
  'kneeling-shoulder-press': kneelFront('press'),
  'giant-shoulder-press': seatRP('press'),
  'lying-shoulder-press': ['supine', { at: C(10), headDir: -1, thigh: 90, knee: 90, handAt: FH, armD: [0.86, 0.99] }],
  'giant-lateral-raise': standBehind('raise', { c: [20, 100] }),
  'arm-circles': [...kneelRear('circle', { c: [40, 70] }), { period: 3 }],
  'serve-the-platter': kneelFront('platter'),
  'giant-serve-the-platter': kneelFront('platter', { knee: RP(900) }),
  'giant-reverse-serve-the-platter': seatRP('platter'),
  'tailbone-angel': ['seat', { at: C(200), dir: -1, legs: 'hook', feet: C(20), lean: [-25, -25], arms: 'angel', hold: 'cable', c: [20, 110] }],
  'reverse-tailbone-angel': ['seat', { at: C(60), dir: 1, legs: 'hook', feet: C(250), lean: [-25, -25], arms: 'angel', hold: 'cable', c: [20, 110] }],

  // Nyújtás
  'downward-dog-stretch': slow(['plank', { hands: FP(150), base: C(60), style: 'pike', e: [0.55, 0.62] }]),
  'pigeon-stretch': slow(['seat', { at: C(120), dir: -1, legs: 'fold', lean: [10, 55], arms: 'down' }]),
  'psoas-stretch': slow(['lunge', { front: FP(130), back: C(80), backMode: 'knee', W: [180, 260], Lf: [0.8, 0.62], lean: [0, -8], arms: 'reachUp' }]),
  'scissor-stretch': slow(['lunge', { front: FP(110), back: C(40), W: [220, 340], Lf: [0.97, 0.97], Lb: [0.97, 0.97], lean: [5, 5] }]),
  'sit-and-stretch': slow(['seat', { at: C(60), dir: 1, legs: 'long', lean: [5, 45], arms: 'hold' }]),
  'kneeling-hamstring-stretch': slow(['lunge', { front: FP(150), frontMode: 'heel', back: C(60), backMode: 'knee', W: [150, 230], Lf: [0.9, 0.97], lean: [10, 45], arms: 'down' }]),
  'chest-stretch': slow(['kneel', { knee: C(120), dir: -1, lean: [0, 10], arms: 'back', c: [0, 0] }]),
};

// ---- Javítások a 2026-12-05-i gyakorlat-kutatás alapján (Lagree West oktatói kártyák, hivatalos videócímek) ----
const crunchOnly = ([tpl, o]) => [tpl, { ...o, e: [0.97, 0.86] }];
const cobraPush = (hands, base, o = {}) => ['plank', { hands, base, style: 'push', armR: [0.97, 0.52], ...o }];
const holdIt = ([tpl, o]) => [tpl, { ...o, style: 'hold', e: [0.94, 0.95] }, { period: 6 }];
Object.assign(SPECS, {
  'kneeling-crunch': crunchOnly(KCRUNCH),
  'reverse-kneeling-crunch': crunchOnly(REV_KCRUNCH),
  'giant-kneeling-crunch': crunchOnly(GIANT_KCRUNCH),
  'giant-reverse-kneeling-crunch': crunchOnly(GIANT_REV_KCRUNCH),
  'giant-twisted-kneeling-crunch': tw(crunchOnly(GIANT_KCRUNCH)),
  'giant-reverse-twisted-kneeling-crunch': tw(crunchOnly(GIANT_REV_KCRUNCH)),
  cobra: cobraPush(FP(190), C(40), { kneel: true }),
  'reverse-cobra': cobraPush(C(60), FP(185), { kneel: true }),
  'giant-cobra': cobraPush(C(270), RP(850), { kneel: true }),
  'giant-reverse-cobra': cobraPush(RP(830), C(260), { kneel: true }),
  'twisted-cobra': cobraPush(FP(190), C(40), { twist: true }),
  'reverse-twisted-cobra': cobraPush(C(60), FP(130), { twist: true }),
  'giant-twisted-cobra': cobraPush(C(270), RP(860), { twist: true }),
  'giant-reverse-twisted-cobra': cobraPush(RP(830), C(260), { twist: true }),
  'mega-catfish': ['sequence', {
    keys: [
      ['plank', { hands: FH, base: C(170), kneel: true, e: [0.7, 0.7] }, 0],
      ['plank', { hands: FH, base: C(170), style: 'line', e: [0.97, 0.97] }, 1],
    ],
  }, { period: 6 }],
  spoon: ['plank', { hands: FH, base: C(120), style: 'spoon', supine: true, look: 0 }],
  'spoon-triceps-dips': ['plank', { hands: FH, base: C(120), style: 'spoon', supine: true, look: 0, e: [0, 0.5] }],
  'giant-spoon-triceps-dips': ['plank', { hands: RH, base: C(200), style: 'spoon', supine: true, look: 0, e: [0, 0.5] }],
  'giant-spoon': ['plank', { hands: RH, base: C(200), style: 'spoon', supine: true, look: 0 }],
  teaser: ['plank', { hands: FH, base: C(40), style: 'line', side: true, e: [0.86, 0.7] }],
  'mini-teaser': ['plank', { hands: FH, base: C(80), style: 'line', side: true, e: [0.84, 0.74] }],
  'french-twist': ['plank', { hands: RH, base: C(290), style: 'line', side: true, e: [0.86, 0.7] }],
  'leg-extensions': ['supine', { at: C(60), headDir: -1, curl: [0, 25], thigh: [90, 80], knee: [90, 0], arms: 'side', footCable: true, c: [40, 40] }],
  'knee-strap-crunch': ['supine', { at: C(250), headDir: 1, curl: [0, 32], thigh: [90, 90], knee: [90, 90], arms: 'reach', strap: true, c: [40, 40] }],
  superhuman: ['kneel', { knee: C(200), dir: -1, tilt: [0, 32], lean: [0, 32], arms: 'reachUp', hold: 'cable', c: [30, 30] }],
  superman: slow(['kneel', { knee: C(200), dir: -1, tilt: [0, 30], lean: [0, 30], arms: 'hips', c: [0, 0] }]),
  'twisted-plank': holdIt(SPECS['twisted-plank']),
  'reverse-twisted-plank': holdIt(SPECS['reverse-twisted-plank']),
  'giant-twisted-plank': holdIt(SPECS['giant-twisted-plank']),
  'giant-reverse-twisted-plank': holdIt(SPECS['giant-reverse-twisted-plank']),
  'side-plank': ['plank', { hands: FP(170), base: C(40), fore: true, side: true, style: 'hold', e: [0.93, 0.97] }, { period: 3 }],
  nighthawk: ['plank', { hands: C(40), base: FP(130), fore: true, style: 'bear', side: true }],
  'escalator-lunge-moonwalker': ['lunge', { ...ESCALATOR[1], W: [300, 300], Lf: [0.72, 0.72], Lb: [0.97, 0.7], lean: [8, 8] }],
  'super-lunge': ['lunge', { front: C(250), back: C(20), W: 230, Lf: [0.66, 0.92], Lb: [0.62, 0.75], lean: [5, 5], arms: 'row', hold: 'cable', c: [20, 90] }],
  'light-squat': SQUAT({ W: [240, 240] }),
  'heavy-squat': SQUAT({ W: [250, 250], ra: [0.97, 0.66], rb: [0.97, 0.66] }),
  'narrow-squat': SQUAT({ a: FP(180), b: C(10), W: [130, 130], ra: [0.97, 0.7], rb: [0.97, 0.7] }),
  'sexy-back': kneelRear('kickback', { tilt: [10, 10], lean: [50, 50] }),
  'leaning-sexy-back': kneelRear('kickback', { knee: C(160), tilt: [10, 10], lean: [40, 40] }),
  'giant-sexy-back': standBehind('kickback', { hinge: [45, 45] }),
  'chest-opener': kneelRear('extBack'),
  'tailbone-angel': ['seat', { at: C(200), dir: -1, legs: 'hook', feet: C(20), lean: [-25, -25], arms: 'opener', hold: 'cable', c: [20, 110] }],
  'reverse-tailbone-angel': ['seat', { at: C(60), dir: 1, legs: 'hook', feet: C(250), lean: [-25, -25], arms: 'opener', hold: 'cable', c: [20, 110] }],
  'mega-chest-fly': ['seat', { at: C(200), dir: -1, legs: 'hook', feet: C(20), arms: 'fly', lean: [-35, 5], hold: 'cable', strap: true, c: [20, 110] }],
  'kneeling-triceps-pulldown': ['kneel', { knee: C(200), dir: 1, lean: [35, 35], handAt: RH, D: [0.97, 0.62], arms: 'triPush' }],
  sphinx: ['kneel', { knee: C(180), dir: 1, lean: [40, 18], handAt: RH, D: [0.97, 0.97], arms: 'reach' }],
  'pigeon-stretch': slow(['lunge', { front: FP(185), back: C(40), backMode: 'knee', W: [120, 200], Lf: [0.55, 0.55], lean: [15, 35], arms: 'down' }]),
  'psoas-stretch': slow(['lunge', { front: F(150), back: C(60), backMode: 'knee', W: [130, 220], Lf: [0.85, 0.72], lean: [0, -6], arms: 'reachUp' }]),
  'chest-stretch': slow(['seat', { at: C(40), dir: 1, legs: 'hang', lean: [0, 12], handsTo: FH }]),
  // új gyakorlatok
  'flying-wheelbarrow': PLANK,
  'flying-reverse-wheelbarrow': REV_PLANK,
  'single-knee-wheelbarrow': ['plank', { hands: FH, base: C(40), kneel: true, twist: true }],
  'kneeling-inner-thighs': ['stance', { a: FP(150), b: C(40), W: [60, 160], kneel: true, arms: 'hips' }],
  'mega-front-lunge': ['lunge', { front: F(-30), back: C(20), W: [250, 330], Lf: [0.95, 0.7], Lb: [0.9, 0.95], lean: [10, 15], arms: 'hips' }],
  'childs-pose-stretch': slow(['plank', { hands: FP(170), base: C(60), kneel: true, style: 'tuck', e: [0.9, 0.7] }]),
  'side-lunge-stretch': slow(SQUAT({ W: [160, 280], ra: [0.9, 0.9], rb: [0.98, 0.98] })),
});
for (const id of ['reverse-crunch', 'glute-bridge', 'sit-and-stretch', 'carriage-kick', 'reverse-runners-lunge']) delete SPECS[id];

/** Ha egy (később hozzáadott) gyakorlathoz nincs saját sablon: a gépen elfoglalt hely alapján választunk. */
export function fallbackSpec(ex) {
  const pos = String(ex?.position || '');
  if (pos.startsWith('Elöl')) return WHEELBARROW;
  if (pos.startsWith('Hátul')) return GIANT_WHEELBARROW;
  if (pos.startsWith('Gépen kívül')) return standBehind('curl');
  if (pos.startsWith('Oldalt')) return SQUAT();
  return kneelRear('curl');
}
