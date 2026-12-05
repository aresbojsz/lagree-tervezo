// Könnyített változatok és ízület-kímélő tippek minden gyakorlathoz.
// A tippek a gyakorlat mozgássablonjából (anim-specs.js) és a nevéből készülnek,
// kiegészítve kézzel megadott könnyebb alternatívákkal.
// Források: Lagree oktatói anyagok és edzői gyakorlat (lásd a kutatási jelentést).
// Ez nem orvosi tanács: sérülésnél az orvos/gyógytornász engedélye az irányadó.
import { SPECS, fallbackSpec } from './anim-specs.js';
import { esc } from './util.js';
import { lib } from './exercises.js';

export const JOINTS = {
  wrist: 'Csukló',
  elbow: 'Könyök',
  shoulder: 'Váll',
  back: 'Derék / hát',
  hip: 'Csípő',
  knee: 'Térd',
};
const ORDER = ['wrist', 'elbow', 'shoulder', 'back', 'hip', 'knee'];

// Könnyebb alternatíva (azonos izomcsoport, kisebb terhelés vagy kevesebb ízületi igény).
const ALT = {
  // plank-család
  catfish: 'ice-breaker', 'mini-catfish': 'ice-breaker', 'mega-catfish': 'catfish', 'twisted-catfish': 'catfish',
  'catfish-push-ups': 'triceps-press-handlebars', 'reverse-catfish': 'giant-reverse-wheelbarrow',
  bear: 'wheelbarrow', 'reverse-bear': 'reverse-wheelbarrow', 'giant-bear': 'giant-wheelbarrow', 'giant-reverse-bear': 'giant-reverse-wheelbarrow',
  'dancing-bear': 'bear', 'reverse-dancing-bear': 'reverse-bear', 'giant-dancing-bear': 'giant-bear', 'giant-reverse-dancing-bear': 'giant-reverse-bear',
  'plank-to-pike': 'kneeling-crunch', 'reverse-plank-to-pike': 'reverse-kneeling-crunch', 'giant-plank-to-pike': 'giant-kneeling-crunch',
  'giant-reverse-plank-to-pike': 'giant-reverse-kneeling-crunch', 'mega-plank-to-pike': 'giant-reverse-plank-to-pike',
  'twisted-plank-to-pike': 'plank-to-pike', 'reverse-twisted-plank-to-pike': 'reverse-plank-to-pike',
  'giant-twisted-plank-to-pike': 'giant-plank-to-pike', 'giant-reverse-twisted-plank-to-pike': 'giant-reverse-plank-to-pike',
  'mega-twisted-plank-to-pike': 'mega-plank-to-pike',
  snake: 'plank-to-pike', 'reverse-snake': 'reverse-plank-to-pike', 'giant-snake': 'giant-plank-to-pike', 'giant-reverse-snake': 'giant-reverse-plank-to-pike',
  'kneeling-crunch': 'saw', 'reverse-kneeling-crunch': 'reverse-saw', 'giant-kneeling-crunch': 'giant-saw', 'giant-reverse-kneeling-crunch': 'giant-reverse-saw',
  saw: 'wheelbarrow', 'reverse-saw': 'reverse-wheelbarrow', 'giant-saw': 'giant-wheelbarrow', 'giant-reverse-saw': 'giant-reverse-wheelbarrow',
  cobra: 'wheelbarrow', 'reverse-cobra': 'reverse-wheelbarrow', 'giant-cobra': 'giant-wheelbarrow',
  'twisted-cobra': 'cobra', 'reverse-twisted-cobra': 'reverse-cobra', 'giant-twisted-cobra': 'giant-cobra', 'giant-reverse-twisted-cobra': 'giant-reverse-wheelbarrow',
  'twisted-wheelbarrow': 'wheelbarrow', 'reverse-twisted-wheelbarrow': 'reverse-wheelbarrow',
  'giant-twisted-wheelbarrow': 'giant-wheelbarrow', 'giant-reverse-twisted-wheelbarrow': 'giant-reverse-wheelbarrow',
  'twisted-plank': 'twisted-wheelbarrow', 'reverse-twisted-plank': 'reverse-twisted-wheelbarrow',
  'giant-twisted-plank': 'giant-twisted-wheelbarrow', 'giant-reverse-twisted-plank': 'giant-reverse-wheelbarrow',
  'twisted-saw': 'saw', 'giant-reverse-twisted-saw': 'giant-reverse-saw',
  'giant-twisted-kneeling-crunch': 'giant-kneeling-crunch', 'giant-reverse-twisted-kneeling-crunch': 'giant-reverse-kneeling-crunch',
  spoon: 'kneeling-crunch', 'giant-spoon': 'giant-reverse-kneeling-crunch', 'spoon-triceps-dips': 'triceps-press-handlebars',
  'giant-spoon-triceps-dips': 'giant-triceps-extension',
  'french-twist': 'giant-reverse-wheelbarrow', nighthawk: 'side-plank', 'leaning-tower': 'side-plank',
  teaser: 'mini-teaser', 'mini-teaser': 'knee-strap-crunch', 'flying-push-ups': 'triceps-press-handlebars',
  burpee: 'reverse-wheelbarrow', superman: 'swimmer', sphinx: 'triceps-press-handlebars',
  // has
  'giant-crunch': 'super-crunch', 'mega-crunch': 's-crunch', 's-crunch': 'super-crunch', 'mega-leg-lift': 'knee-strap-crunch',
  'straight-arm-crunch': 'knee-strap-crunch', 'reverse-crunch': 'knee-strap-crunch',
  'twisted-mermaid-crunch': 'mermaid-crunch', 'mermaid-crunch': 'mermaid', 'leaning-torso-twist': 'kneeling-torso-twist',
  // repülő (flying) → alapváltozat
  'flying-scrambled-eggs': 'scrambled-eggs', 'flying-froggy-kicks': 'froggy-kicks', 'flying-froggy-kicks-push-up': 'flying-froggy-kicks',
  'flying-spider-kicks': 'spider-kicks', 'flying-mega-donkey-kicks': 'mega-donkey-kicks', 'flying-bungee-kicks': 'bungee-kicks',
  // láb
  'elevator-lunge-carriage-kicks': 'elevator-lunge', 'escalator-lunge-carriage-kicks': 'escalator-lunge',
  'xpress-lunge-carriage-kicks': 'xpress-lunge', 'escalator-lunge-moonwalker': 'escalator-lunge',
  'floor-lunge-long-jump-hold': 'floor-lunge', 'super-lunge': 'elevator-lunge', 'super-lunge-standing-row': 'super-lunge',
  'super-lunge-bicep-curl': 'super-lunge', 'spider-lunge': 'side-lunge', 'runners-lunge': 'elevator-lunge',
  'reverse-runners-lunge': 'xpress-lunge', 'giant-curtsy-lunge': 'curtsy-lunge', 'fifth-lunge': 'elevator-lunge',
  'curtsy-lunge': 'elevator-lunge', 'carriage-kick': 'elevator-lunge',
  skater: 'baby-skater', 'heavy-squat': 'light-squat', 'super-squat': 'light-squat', 'narrow-squat': 'light-squat',
  'single-leg-squat': 'giant-squats', deadlift: 'giant-sexy-back', 'side-spider-kick': 'side-kicks',
  'mega-hamstring-curls': 'hamstring-curls', 'reverse-mega-hamstring-curls': 'hamstring-curls',
  'bungee-kick-hamstring-curl': 'hamstring-curls', 'broken-clamshell': 'clamshell',
  'reverse-kneeling-inner-thighs': 'standing-inner-thighs',
  // kar / felsőtest: térdelő → álló vagy ülő (térdkímélő) változat
  'kneeling-biceps-curl': 'giant-biceps-curl', 'kneeling-biceps-pulldown': 'giant-biceps-curl', 'mega-preacher-curl': 'giant-biceps-curl',
  'kneeling-triceps-pulldown': 'giant-triceps-extension', 'kneeling-triceps-extension': 'giant-triceps-extension',
  'triceps-dips': 'triceps-press-handlebars', 'swimming-triceps-press': 'lying-triceps-press',
  'sexy-back': 'giant-sexy-back', 'leaning-sexy-back': 'giant-sexy-back', 'kneeling-lat-pulldown': 'mega-lats-pulldown',
  'one-arm-row': 'seated-row', 'chest-opener': 'giant-chest-opener', 'tree-hugger': 'mega-chest-fly',
  'kneeling-shoulder-press': 'giant-shoulder-press', 'serve-the-platter': 'giant-reverse-serve-the-platter',
  'giant-serve-the-platter': 'giant-reverse-serve-the-platter', 'arm-circles': 'giant-lateral-raise',
  newspaper: 'giant-chest-opener', 'chest-press-c-curve': 'giant-chest-press', swimmer: 'seated-row',
  superhuman: 'chest-stretch', 'tailbone-angel': 'reverse-tailbone-angel',
};

// Egyedi, gyakorlat-specifikus könnyítés (felülírja az általános első mondatot).
const EASIER = {
  burpee: 'Ugrás nélkül: lépj hátra egyenként a plankbe és lépj vissza; a fekvőtámaszt hagyd el.',
  'side-plank': 'Térdelő oldalsó plank: az alsó térd a kocsin, felső láb nyújtva; rövidebb kitartás.',
  nighthawk: 'Oldalsó plank térdre ereszkedve, a csípőemelés nélkül.',
  'leaning-tower': 'Kisebb dőlés, a kocsi alig mozdul; térdre ereszkedve is tartható.',
  skater: 'Baby Skater: kisebb terpesz, magasabb guggolás, rövidebb kitolás.',
  'single-leg-squat': 'Két lábon guggolj (Giant Squat), vagy csak negyed mélységig menj.',
  deadlift: 'Kisebb előredőlés, enyhén hajlított térd, mindkét láb a talajon.',
  teaser: 'Mini Teaser: kisebb hátradőlés, a láb lehet behajlítva.',
  superman: 'Csak a karokat vagy csak a lábakat emeld, felváltva, kis magasságig.',
  'triceps-dips': 'Kisebb süllyedés (csak 45°-ig hajlíts), a lábak közelebb a géphez.',
  'downward-dog-stretch': 'Behajlított térddel, a sarkak felemelve; a kezek a fogantyún is lehetnek.',
  'pigeon-stretch': 'A hátsó láb térde behajlítva maradhat, a csípő alá párna/törölköző.',
  'psoas-stretch': 'A hátsó térd alá dupla törölköző, kisebb előretolás.',
  'scissor-stretch': 'Rövidebb terpesz, a fogantyút kapaszkodásra használva.',
  'sit-and-stretch': 'Behajlított térddel, egyenes háttal; az előrehajlás csak a fájdalomhatárig.',
  'kneeling-hamstring-stretch': 'A térd alá törölköző, kisebb előrehajlás egyenes háttal.',
  'chest-stretch': 'Ülve vagy állva is végezhető, kisebb hátrafelé nyújtással.',
};

const T = {
  wrist: {
    flat: 'Alkarra ereszkedés (alkartámasz), vagy ökölbe zárt kéz; ha lehet, a kezek a fogantyún (semleges csukló).',
    fore: 'Alkartámasz: a csuklót nem terheli. Ha mégis érzékeny, laza ököl, a tenyér nem nyomódik.',
    handle: 'A fogantyút a függőleges részén fogd, semleges csuklóval; ha fáj, alkarra ereszkedve a platformon.',
    cable: 'Semleges fogás, egyenes csukló (ne hajlítsd be); könnyebb rugó, a kábelt a fogantyú helyett a csuklópántnál is lehet fogni.',
    quad: 'Alkartámasz a kocsin, vagy ökölbe zárt kéz; a súly menjen hátrább, a térdre.',
  },
  elbow: {
    straight: 'Ne zárd be a könyököt: mikrohajlítás tartás közben.',
    fore: 'Összehajtott törölköző a könyök alá; ha így is fáj, nyújtott karral a fogantyún támaszkodj.',
    push: 'Kisebb hajlítás (fél fekvőtámasz), a könyök a test mellett.',
    cable: 'Kisebb mozgástartomány, a végpontokon ne feszítsd ki teljesen; könnyebb rugó.',
  },
  shoulder: {
    plank: 'Váll a csukló/könyök fölött (Blue Line), lapockák lent; rövidebb kitartás. Magasabb támasz (fogantyú) kisebb vállterhelést ad.',
    overhead: 'Fej fölé ne nyúlj: csak vállmagasságig emelj, kisebb ív; a váll ne húzódjon a fül felé.',
    cable: 'Lapockák lent és hátul, vállmagasság alatt dolgozz; könnyebb rugó, kisebb ív.',
    side: 'A fejet a kinyújtott alsó karra hajtsd, ne támaszkodj a könyökre.',
  },
  back: {
    plank: 'Köldök be, a derék ne süllyedjen; ha fáj, térdre ereszkedve (wheelbarrow-tartás), rövidebb kitartás.',
    sag: 'Kisebb ív: csak a mellkas emelkedjen, a derék ne törjön meg; derékfájásnál válaszd az alternatívát.',
    twist: 'A csavarást hagyd el, egyenes vonalban dolgozz.',
    crunch: 'Kisebb hátradőlés, a fej a kézben megtámasztva; derékfájásnál a hát végig a kocsin maradhat.',
    lunge: 'Egyenes törzs (Silver Angle), a has tart; ne dőlj előre és ne homoríts.',
    hinge: 'Semleges gerinc, kis előredőlés; inkább a térd hajoljon.',
    prone: 'Kis emelés, a szeméremcsont a kocsin marad; derékfájásnál fektében, emelés nélkül.',
    supine: 'A derék végig a kocsin (neutrális gerinc); a lábat magasabban tartva kisebb a derékterhelés.',
    bridge: 'Csak alacsony híd, a bordák le; derékfájásnál a csípőt alig emeld.',
    stretch: 'Csak a fájdalommentes tartományig, lassan, rugózás nélkül.',
  },
  hip: {
    lunge: 'Rövidebb lépés, sekélyebb lunge (ne menj le 90°-ig); a hátsó láb kisebb kitolással.',
    pike: 'Fél pike/tuck: kisebb csípőhajlítás, a kocsi csak részben jön be.',
    stance: 'Kisebb terpesz és sekélyebb guggolás; a kocsit csak részben told ki.',
    side: 'Kisebb emelés, a térd behajlítva rövidíti az emelőkart; párna a térdek közé.',
    kick: 'Kisebb rúgás, a csípő ne forduljon ki; a láb hajlítva maradhat.',
    seat: 'Párna a csípő alá, kisebb előrehajlás.',
    supine: 'Kisebb lábemelés, behajlított térd (rövidebb kar).',
  },
  knee: {
    kneel: 'Összehajtott törölköző vagy pad a térd alá; ha így is fáj, válaszd az álló/ülő alternatívát.',
    lunge: 'Green Line: a térd a boka fölött maradjon, ne előzze meg a lábujjat; sekélyebb lunge (Golden Angle helyett magasabban).',
    stance: 'A térd a lábfej irányába nézzen, kisebb mélység; ne zárd be a térdet a kinyújtásnál.',
    quad: 'Pad vagy törölköző a támaszkodó térd alá; a rúgásnál kisebb hajlítás.',
    curl: 'Kisebb hajlítási tartomány, lassan; könnyebb rugó.',
    plank: 'Ha a térd a kocsira kerül: törölköző alá.',
  },
};

const SPRINGS = {
  hold: 'Rugó: tartásoknál és plankeknél egy rugóval több általában stabilabb, könnyebb.',
  move: 'Rugó: húzó/toló gyakorlatnál kevesebb rugó = könnyebb.',
  balance: 'Rugó: egyensúlyt igénylő lábgyakorlatnál a túl könnyű rugó instabilabb, nehezebb; sérülésnél inkább egy rugóval stabilabb beállítás.',
  stretch: 'Rugó: nyújtásnál stabil, nehezebb beállítás, hogy a kocsi ne csússzon el.',
};

const isHandle = (p) => p && ['FH', 'RH', 'G'].includes(p[0]);

/** Egy gyakorlat könnyítései. */
export function modsOf(ex) {
  if (!ex) return null;
  const spec = SPECS[ex.id] || fallbackSpec(ex);
  const [tpl, o = {}] = spec || [];
  const tips = {};
  const add = (k, t) => { if (t && !tips[k]) tips[k] = t; };
  let easier = '';
  let springs = SPRINGS.move;
  const twist = !!o.twist || /twist/.test(ex.id);
  const stretch = ex.category === 'stretch';

  switch (tpl) {
    case 'plank': {
      add('wrist', isHandle(o.hands) ? T.wrist.handle : o.fore ? T.wrist.fore : T.wrist.flat);
      add('elbow', o.fore ? T.elbow.fore : o.style === 'push' ? T.elbow.push : T.elbow.straight);
      add('shoulder', T.shoulder.plank);
      add('back', o.style === 'sag' ? T.back.sag : twist ? T.back.twist : T.back.plank);
      if (['pike', 'tuck', 'bear'].includes(o.style)) add('hip', T.hip.pike);
      if (o.kneel) add('knee', T.knee.kneel);
      easier = o.kneel
        ? 'Rövidebb kitartás vagy kisebb mozgás; a csípő kicsit magasabban.'
        : o.style === 'bear' ? 'Baby Bear: a térdek alacsonyan, kisebb tartományban mozogj; vagy térdelő (wheelbarrow) változat.'
          : 'Térdre ereszkedve (kneeling) végezd, vagy rövidebb kitartással.';
      if (o.style === 'pike' || o.style === 'tuck') easier = 'Fél tartomány: a kocsit csak félig húzd be; térdelő változat (kneeling crunch) is jó.';
      if (o.side) easier = 'Térdelő oldalsó plank, rövidebb kitartás.';
      springs = SPRINGS.hold;
      break;
    }
    case 'lunge': {
      const kneelBack = o.backMode === 'knee';
      add('knee', kneelBack ? T.knee.kneel + ' Az elülső térd a boka fölött.' : T.knee.lunge);
      add('hip', T.hip.lunge);
      add('back', o.arms === 'row' || (o.lean && o.lean[1] > 30) ? T.back.hinge : T.back.lunge);
      if (o.hold === 'cable' || o.arms === 'row' || o.arms === 'curl') { add('shoulder', T.shoulder.cable); add('elbow', T.elbow.cable); add('wrist', T.wrist.cable); }
      else if (o.handsTo) add('wrist', 'A kéz a fogantyún, ne a platformon (semleges csukló).');
      easier = 'Rövidebb lépés és sekélyebb lunge; az egyik kézzel fogd a fogantyút az egyensúlyért.';
      springs = SPRINGS.balance;
      break;
    }
    case 'stance':
      add('knee', o.kneel ? T.knee.kneel : T.knee.stance);
      add('hip', T.hip.stance);
      add('back', T.back.lunge);
      easier = 'Kisebb terpesz és mélység; a kocsit csak részben told ki, kapaszkodj a fogantyúba.';
      springs = SPRINGS.balance;
      break;
    case 'stand':
      add('knee', o.depth ? T.knee.stance : 'Enyhén hajlított, nem bezárt térd.');
      add('back', o.hinge ? T.back.hinge : T.back.lunge);
      if (o.hold === 'cable') { add('shoulder', ['press', 'raise'].includes(o.arms) ? T.shoulder.overhead : T.shoulder.cable); add('elbow', T.elbow.cable); add('wrist', T.wrist.cable); }
      easier = o.depth ? 'Kisebb mélység, két lábon, a kábel könnyebb rugóval.' : 'Könnyebb rugó, kisebb ív; vállszélességű, stabil állás.';
      break;
    case 'kneel': {
      add('knee', T.knee.kneel);
      if (o.hold === 'cable') {
        add('shoulder', ['press', 'platter', 'pulldown', 'circle', 'sweepBack'].includes(o.arms) ? T.shoulder.overhead : T.shoulder.cable);
        add('elbow', T.elbow.cable); add('wrist', T.wrist.cable);
      }
      add('back', (o.lean && Math.abs(o.lean[1]) > 20) || o.tilt ? T.back.hinge : T.back.lunge);
      easier = 'Könnyebb rugó, kisebb ív; térdfájásnál az álló vagy ülő változat.';
      if (ex.id === 'superhuman') easier = 'Kisebb előre-dőlés, a csípő végig nyújtva; csak pár fokot dőlj.';
      break;
    }
    case 'seat': {
      const crunch = /crunch|soul-train|roll-down/.test(ex.id);
      if (crunch) { add('back', T.back.crunch); add('hip', 'Behajlított, lazán rögzített láb; a csípőhajlító ne vegye át a munkát.'); easier = 'Kisebb hátradőlés és visszagörgetés, a kezek a tarkón megtámasztják a fejet.'; springs = SPRINGS.hold; }
      else if (stretch) { add('back', T.back.stretch); add('hip', T.hip.seat); }
      else {
        add('back', 'Egyenes, magas ülés (Silver Angle), a has tart; ha fáj, támaszd a hátad.');
        if (o.hold === 'cable') { add('shoulder', ['press', 'platter', 'angel'].includes(o.arms) ? T.shoulder.overhead : T.shoulder.cable); add('elbow', T.elbow.cable); add('wrist', T.wrist.cable); }
        if (o.legs === 'v') add('hip', 'Talpak a kocsin, behajlított térd – így a csípőhajlító és a derék is kíméltebb.');
        easier = o.legs === 'v' ? 'Talpak a kocsin (nem V-ülés), könnyebb rugó, kisebb ív.' : 'Könnyebb rugó, kisebb ív, egyenes háttal.';
      }
      break;
    }
    case 'supine':
      if (o.bridge) {
        add('back', T.back.bridge); add('knee', T.knee.curl); add('hip', 'Kisebb csípőemelés; a talp a fogantyún/platformon teljes felülettel.');
        easier = 'Alacsonyabb híd, kisebb hajlítás, lassabb tempó.';
      } else if (o.hold === 'cable' || o.handAt) {
        add('shoulder', ['pulldown', 'press', 'skull'].includes(o.arms) || o.handAt ? T.shoulder.overhead : T.shoulder.cable);
        add('elbow', T.elbow.cable); add('wrist', T.wrist.cable); add('back', T.back.supine);
        if (o.thigh != null && !o.footCable) add('hip', 'A talpak le is tehetők a kocsira (behajlított térd), így a derék és a csípő pihen.');
        easier = 'Talpak a kocsin, könnyebb rugó, kisebb ív.';
      } else {
        add('back', T.back.supine); add('hip', T.hip.supine);
        if (o.footCable) add('knee', T.knee.curl);
        easier = 'Behajlított térd, kisebb lábemelés; a fej a kocsin is maradhat.';
        springs = SPRINGS.hold;
      }
      break;
    case 'prone':
      add('back', T.back.prone); add('shoulder', T.shoulder.cable);
      if (o.hold === 'cable') { add('elbow', T.elbow.cable); add('wrist', T.wrist.cable); }
      easier = 'Kisebb emelés, a homlok pihenhet a kocsin a mozdulatok között.';
      break;
    case 'quad':
      add('wrist', o.fore ? T.wrist.fore : T.wrist.quad);
      add('knee', T.knee.quad);
      add('hip', T.hip.kick);
      add('back', 'Semleges gerinc, a derék ne homorodjon a rúgásnál.');
      if (o.fore) add('elbow', T.elbow.fore); else add('elbow', T.elbow.straight);
      add('shoulder', 'Váll a kéz/könyök fölött, lapockák lent.');
      easier = 'Kisebb rúgás, lassabb tempó; a kocsi csak részben mozduljon.';
      if (o.fly) easier = 'A támaszkodó térd maradjon a kocsin (nem „repülő" változat).';
      springs = SPRINGS.hold;
      break;
    case 'sideLie':
      add('hip', T.hip.side); add('shoulder', T.shoulder.side);
      add('back', 'A csípők egymás fölött, a derék ne forduljon ki.');
      if (o.mode === 'press') add('knee', T.knee.stance);
      easier = 'Kisebb emelés vagy tolás, behajlított térd; a fej a karon pihen.';
      break;
    case 'frontal':
      add('back', o.arms === 'twist' ? 'Kisebb csavarás, egyenes törzs; derékfájásnál csak a karok mozogjanak.' : 'Kisebb oldalra hajlás, a csípő végig a helyén.');
      if (o.pose === 'kneel' || !o.pose) add('knee', T.knee.kneel);
      if (o.pose === 'v') add('hip', 'Talpak a kocsin, behajlított térd.');
      if (o.hold === 'cable') { add('shoulder', T.shoulder.cable); add('wrist', T.wrist.cable); }
      else add('shoulder', 'Ha a kéz támaszkodik: a váll a kéz fölött, nyújtott, de nem bezárt könyök.');
      easier = 'Kisebb mozgástartomány, lassabb tempó; ülve is végezhető.';
      break;
    case 'dips':
      add('shoulder', 'Csak kis mélységig, a váll ne essen előre; vállfájásnál hagyd ki.');
      add('elbow', T.elbow.push); add('wrist', T.wrist.handle);
      easier = EASIER[ex.id];
      break;
    case 'sequence':
      add('wrist', T.wrist.flat); add('knee', 'Ugrás nélkül, lépésekkel; a guggolás csak félig.');
      add('back', T.back.plank); add('shoulder', T.shoulder.plank);
      break;
    default:
      easier = 'Kisebb mozgástartomány, lassabb tempó, könnyebb beállítás.';
  }
  if (stretch) { add('back', T.back.stretch); springs = SPRINGS.stretch; }
  if (twist && tpl !== 'plank') add('back', T.back.twist);
  if (EASIER[ex.id]) easier = EASIER[ex.id];

  const altId = ALT[ex.id];
  const alt = altId && lib.byId?.get(altId) ? lib.byId.get(altId) : null;
  const joints = ORDER.filter((k) => tips[k]).map((k) => ({ key: k, label: JOINTS[k], tip: tips[k] }));
  const free = ORDER.filter((k) => !tips[k]).map((k) => JOINTS[k]);
  return { easier, alt, joints, free, springs };
}

/** A „Könnyített változat" blokk HTML-je a gyakorlat részleteihez. */
export function modsHTML(ex) {
  const m = modsOf(ex);
  if (!m) return '';
  const altName = (a) => `${esc(a.name)}${a.nameHu ? ` <span class="muted">(${esc(a.nameHu)})</span>` : ''}`;
  return `
    <section class="mods">
      <h3 class="sub">Könnyített változat</h3>
      ${m.easier ? `<p class="mods-easy">${esc(m.easier)}</p>` : ''}
      ${m.alt ? `<p class="mods-alt">Könnyebb alternatíva: <a href="#/gyakorlatok/${encodeURIComponent(m.alt.id)}">${altName(m.alt)}</a></p>` : ''}
      <div class="mods-list">
        ${m.joints.map((j) => `
          <details class="mod" data-joint="${j.key}">
            <summary><span class="mod-dot"></span>${esc(j.label)} fájdalom / sérülés esetén</summary>
            <p>${esc(j.tip)}</p>
          </details>`).join('')}
      </div>
      ${m.free.length ? `<p class="mods-free">Kevéssé terheli: ${m.free.map(esc).join(', ')}.</p>` : ''}
      <p class="mods-spring">${esc(m.springs)}</p>
      <p class="mods-note">Nem orvosi tanács. Friss sérülésnél orvosi engedély kell; éles, szúró fájdalomnál azonnal hagyd abba (az izomégés rendben van, a fájdalom nem).</p>
    </section>`;
}
