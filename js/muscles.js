// Izomcsoportok: a gyakorlat-adatbázis magyar izomnevei → kulcsok, elöl-hátul izomtérkép.
import { esc } from './util.js';

export const MUSCLES = {
  abs: { name: 'egyenes hasizom', view: 'front' },
  core: { name: 'haránt hasizom (mély has)', view: 'front' },
  obliques: { name: 'ferde hasizom', view: 'front' },
  chest: { name: 'mellizom', view: 'front' },
  delts: { name: 'váll', view: 'front' },
  biceps: { name: 'bicepsz', view: 'front' },
  hipflex: { name: 'csípőhajlító', view: 'front' },
  quads: { name: 'combfeszítő', view: 'front' },
  adductors: { name: 'belső comb', view: 'front' },
  abductors: { name: 'külső comb', view: 'front' },
  upperback: { name: 'felső hát', view: 'back' },
  reardelts: { name: 'hátsó váll', view: 'back' },
  triceps: { name: 'tricepsz', view: 'back' },
  lats: { name: 'széles hátizom', view: 'back' },
  erectors: { name: 'hátfeszítők', view: 'back' },
  glutemed: { name: 'középső farizom', view: 'back' },
  glutes: { name: 'farizom', view: 'back' },
  hams: { name: 'combhajlító', view: 'back' },
  calves: { name: 'vádli', view: 'back' },
};
const BY_NAME = {
  'egyenes hasizom': 'abs', 'haránt hasizom': 'core', 'ferde hasizom': 'obliques', 'ferde hasizmok': 'obliques', mellizom: 'chest', 'váll': 'delts',
  bicepsz: 'biceps', 'csípőhajlító': 'hipflex', 'combfeszítő': 'quads', 'belső comb': 'adductors', 'külső comb': 'abductors',
  'felső hát': 'upperback', 'hátsó váll': 'reardelts', tricepsz: 'triceps', 'széles hátizom': 'lats', 'hátfeszítők': 'erectors',
  'középső farizom': 'glutemed', farizom: 'glutes', 'combhajlító': 'hams', 'vádli': 'calves',
};

/** A gyakorlat izmai: { primary: Set, secondary: Set } – az első két felsorolt izom a fő mozgató. */
export function musclesOf(ex) {
  const keys = (ex?.muscles || []).map((m) => BY_NAME[String(m).trim().toLowerCase()]).filter(Boolean);
  const primary = new Set(keys.slice(0, 2));
  const secondary = new Set(keys.slice(2).filter((k) => !primary.has(k)));
  return { primary, secondary, all: [...new Set(keys)] };
}

export const COL = { primary: '#e03131', secondary: '#ff8f6b', idle: '#e6e2ec', outline: '#c4bfcc' };

// Egyszerű anatómiai alak két nézetben (100 × 210-es mezőben). [kulcs, alak, …]; e = ellipszis [cx, cy, rx, ry, forgatás]
const FRONT = [
  ['delts', 'e', 29, 47, 8, 6.5, -20], ['delts', 'e', 71, 47, 8, 6.5, 20],
  ['chest', 'e', 41, 56, 9.5, 7, 8], ['chest', 'e', 59, 56, 9.5, 7, -8],
  ['biceps', 'e', 23.5, 66, 4.8, 10, 12], ['biceps', 'e', 76.5, 66, 4.8, 10, -12],
  [null, 'e', 19.5, 88, 4, 11, 14], [null, 'e', 80.5, 88, 4, 11, -14],
  ['obliques', 'e', 37.5, 81, 4.5, 12, 6], ['obliques', 'e', 62.5, 81, 4.5, 12, -6],
  ['abs', 'r', 44, 64, 12, 34],
  ['hipflex', 'e', 43, 103, 4.5, 6.5, -25], ['hipflex', 'e', 57, 103, 4.5, 6.5, 25],
  ['abductors', 'e', 33.5, 119, 3.6, 14, 4], ['abductors', 'e', 66.5, 119, 3.6, 14, -4],
  ['quads', 'e', 40.5, 130, 7, 20, 4], ['quads', 'e', 59.5, 130, 7, 20, -4],
  ['adductors', 'e', 47.3, 121, 2.8, 13, -6], ['adductors', 'e', 52.7, 121, 2.8, 13, 6],
  [null, 'e', 40, 174, 4.5, 15, 2], [null, 'e', 60, 174, 4.5, 15, -2],
];
const BACK = [
  ['upperback', 'p', 'M50 36 L64 44 L56 62 L50 66 L44 62 L36 44 Z'],
  ['reardelts', 'e', 29, 48, 8, 6.5, -20], ['reardelts', 'e', 71, 48, 8, 6.5, 20],
  ['triceps', 'e', 23.5, 66, 4.8, 10.5, 12], ['triceps', 'e', 76.5, 66, 4.8, 10.5, -12],
  [null, 'e', 19.5, 88, 4, 11, 14], [null, 'e', 80.5, 88, 4, 11, -14],
  ['lats', 'e', 38.5, 72, 7.5, 15, 14], ['lats', 'e', 61.5, 72, 7.5, 15, -14],
  ['erectors', 'e', 46.6, 88, 3, 13, 0], ['erectors', 'e', 53.4, 88, 3, 13, 0],
  ['glutemed', 'e', 36, 101, 6, 5, -20], ['glutemed', 'e', 64, 101, 6, 5, 20],
  ['glutes', 'e', 42, 111, 9, 9, 0], ['glutes', 'e', 58, 111, 9, 9, 0],
  ['hams', 'e', 41, 140, 6.8, 18, 3], ['hams', 'e', 59, 140, 6.8, 18, -3],
  ['calves', 'e', 40.5, 173, 6, 12, 2], ['calves', 'e', 59.5, 173, 6, 12, -2],
];
const SIL = `<g fill="#f6f4f9" stroke="#f6f4f9" stroke-linecap="round">
  <path d="M28 40 Q50 34 72 40 L68 70 Q64 92 66 108 L34 108 Q36 92 32 70 Z" stroke-width="2"/>
  <line x1="27" y1="45" x2="17" y2="102" stroke-width="10"/><line x1="73" y1="45" x2="83" y2="102" stroke-width="10"/>
  <line x1="41" y1="108" x2="40" y2="200" stroke-width="16"/><line x1="59" y1="108" x2="60" y2="200" stroke-width="16"/>
  <rect x="45" y="22" width="10" height="16" stroke-width="0"/><circle cx="50" cy="14" r="10" stroke-width="0"/>
</g>`;

function shapes(list, mus) {
  return list.map(([k, kind, ...a]) => {
    const col = k && mus.primary.has(k) ? COL.primary : k && mus.secondary.has(k) ? COL.secondary : COL.idle;
    const cls = k && (mus.primary.has(k) || mus.secondary.has(k)) ? ' class="mm-on"' : '';
    if (kind === 'e') return `<ellipse${cls} cx="${a[0]}" cy="${a[1]}" rx="${a[2]}" ry="${a[3]}" transform="rotate(${a[4]} ${a[0]} ${a[1]})" fill="${col}"/>`;
    if (kind === 'r') return `<rect${cls} x="${a[0]}" y="${a[1]}" width="${a[2]}" height="${a[3]}" rx="4" fill="${col}"/>`;
    return `<path${cls} d="${a[0]}" fill="${col}"/>`;
  }).join('');
}

/** Elöl és hátul nézet, a dolgozó izmok kiemelésével. */
export function muscleMapHTML(ex) {
  const mus = musclesOf(ex);
  if (!mus.all.length) return '';
  // a haránt hasizom a has mélyén van: az egyenes hasizom helyén jelöljük
  if (mus.primary.has('core') && !mus.primary.has('abs')) mus.secondary.add('abs');
  if (mus.secondary.has('core')) mus.secondary.add('abs');
  const fig = (list, label) => `
    <figure class="mm-fig">
      <svg viewBox="0 0 100 212" role="img" aria-label="${label}">
        ${SIL}
        ${shapes(list, mus)}
      </svg>
      <figcaption>${label}</figcaption>
    </figure>`;
  const chip = (k, p) => `<span class="mm-chip ${p ? 'mm-p' : 'mm-s'}">${esc(MUSCLES[k].name)}</span>`;
  return `
    <section class="mm">
      <div class="mm-figs">${fig(FRONT, 'Elöl')}${fig(BACK, 'Hátul')}</div>
      <div class="mm-list">
        <h3 class="sub">Dolgozó izmok</h3>
        <div class="mm-chips">${[...mus.primary].map((k) => chip(k, true)).join('')}${[...mus.secondary].filter((k) => !(k === 'abs' && !ex.muscles.includes('egyenes hasizom'))).map((k) => chip(k, false)).join('')}</div>
        <p class="mm-legend"><i style="background:${COL.primary}"></i>fő izom <i style="background:${COL.secondary}"></i>segítő izom</p>
      </div>
    </section>`;
}
