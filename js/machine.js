// Lagree gépek (Megaformer-típusok): rugószínek, alkatrésznevek, műszaki adatok.
// Források: lagreefitness.com/mega-pro, lagreefitness.com/spring-changes, pilatesmatters.com (gépösszehasonlítás).
import { state } from './store.js';
import { esc } from './util.js';

const SP = {
  white: { name: 'fehér', color: '#f4f4f6' },
  black: { name: 'fekete', color: '#26262b' },
  gray: { name: 'szürke', color: '#9aa0a8' },
  silver: { name: 'szürke (ezüst)', color: '#b9bec6' },
  yellow: { name: 'sárga', color: '#f2c230' },
  red: { name: 'piros', color: '#e03131' },
};

export const MACHINES = [
  {
    id: 'megapro-old',
    name: 'Mega Pro – 1 szürke, 4 fehér, 3 fekete rugó',
    short: 'Mega Pro',
    light: SP.white,
    heavy: SP.black,
    springs: [
      { ...SP.silver, count: 1, level: 'szuperkönnyű („Silver Spring”)' },
      { ...SP.white, count: 4, level: 'könnyű' },
      { ...SP.black, count: 3, level: 'nehéz' },
    ],
  },
  {
    id: 'megapro',
    name: 'Mega Pro – új rugókiosztás (1 fehér, 5 fekete, 2 szürke)',
    short: 'Mega Pro (új rugók)',
    light: SP.black,
    heavy: SP.gray,
    springs: [
      { ...SP.white, count: 1, level: 'szuperkönnyű' },
      { ...SP.black, count: 5, level: 'könnyű' },
      { ...SP.gray, count: 2, level: 'nehéz (közepesen nehéz)' },
    ],
  },
  {
    id: 'evopro',
    name: 'EVO Pro – új rugókiosztás',
    short: 'EVO Pro',
    light: SP.black,
    heavy: SP.gray,
    springs: [
      { ...SP.white, count: 1, level: 'szuperkönnyű' },
      { ...SP.black, count: 5, level: 'könnyű' },
      { ...SP.gray, count: 2, level: 'nehéz' },
    ],
  },
  {
    id: 'm3',
    name: 'M3 / M3S / M3K – klasszikus Megaformer',
    short: 'M3 (klasszikus)',
    light: SP.yellow,
    heavy: SP.red,
    springs: [
      { ...SP.yellow, count: null, level: 'könnyű' },
      { ...SP.red, count: null, level: 'nehéz' },
    ],
    note: '8 rugós rendszer a gép közepén; a sárga és piros rugók aránya gépenként eltérhet.',
  },
];

// Áron Mega Pro-ján 1 szürke, 4 fehér és 3 fekete rugó van (2026-12-05), ez az alapértelmezés.
export const DEFAULT_MACHINE = 'megapro-old';
export const currentMachine = () => {
  const s = state.settings || {};
  const id = s.machineChosen ? s.machine : DEFAULT_MACHINE;
  return MACHINES.find((m) => m.id === id) || MACHINES.find((m) => m.id === DEFAULT_MACHINE);
};

/** A gyakorlat-adatbázis klasszikus jelölését (sárga = könnyű, piros = nehéz) átírja a kiválasztott gép színeire. */
export function springText(text, m = currentMachine()) {
  if (!text) return '';
  return String(text)
    .replace(/4–5 könnyű rugó \(Micro\/Mini: 1 szürke\)/, '4–5 sárga (könnyű)')
    .replace(/sárga|piros/g, (w) => (w === 'sárga' ? m.light.name : m.heavy.name));
}

export const springColors = (m = currentMachine()) => ({ light: m.light.color, heavy: m.heavy.color });

const dot = (c) => `<i class="spring-dot" style="--sc:${c.color}"></i>`;

/** Rugó-sor HTML a gyakorlat részleteihez (színes jelölővel). */
export function springRowHTML(text, m = currentMachine()) {
  if (!text) return '';
  const t = springText(text, m);
  const hasL = /sárga|könnyű/.test(text);
  const hasH = /piros|nehéz/.test(text);
  const marks = [hasL && dot(m.light), hasH && dot(m.heavy)].filter(Boolean).join('');
  const orig = m.id === 'm3' ? '' : `<div class="muted small">Klasszikus (M3) jelöléssel: ${esc(text)}</div>`;
  return `${marks}${esc(t)}${orig}`;
}

export function springLegendHTML(m = currentMachine()) {
  return `<ul class="spring-legend">${m.springs.map((s) => `<li>${dot(s)}<b>${s.count ? `${s.count} ${esc(s.name)}` : esc(s.name)}</b> – ${esc(s.level)}</li>`).join('')}</ul>${m.note ? `<p class="muted small">${esc(m.note)}</p>` : ''}`;
}

/** A Mega Pro részletes leírása (alkatrészek magyar és angol néven, műszaki adatok). */
export function machineInfoHTML() {
  const m = currentMachine();
  return `
    <div class="machine-info">
      <p>A <b>Mega Pro</b> a Lagree Fitness Megaformer-sorozatának nyolcadik gépe. Az M3 vázára épül, ezért minden M3-as gyakorlat ugyanúgy végezhető rajta; külseje az EVO-gépekhez hasonlóan letisztultabb.</p>
      <h3 class="sub">A gép részei</h3>
      <dl class="parts">
        <dt>Elülső platform <span class="muted">(front platform)</span></dt><dd>A gép elején lévő rögzített platform. Kitöréseknél, guggolásoknál, alkar- és kéztámaszoknál használjuk. Felemelhető (Platform Lift).</dd>
        <dt>Hátsó platform <span class="muted">(back platform)</span></dt><dd>A gép végén lévő rögzített platform, a „Giant” és „Xpress” gyakorlatok helye. Ez is billenthető.</dd>
        <dt>Kocsi <span class="muted">(carriage)</span></dt><dd>A sínen guruló, párnázott mozgó rész a két platform között. A rugók az elülső platform felé húzzák.</dd>
        <dt>Rugók <span class="muted">(springs)</span></dt><dd>8 rugó a kocsi alatt; ezekkel állítjuk az ellenállást vagy a stabilitást.</dd>
        <dt>Fogantyúk <span class="muted">(static handles)</span></dt><dd>Rögzített kapaszkodók az elülső és a hátsó platformon. A Mega Prón újratervezve, kényelmesebb fogással.</dd>
        <dt>Kábelek <span class="muted">(cables)</span></dt><dd>Hosszú fekete és rövid piros kábelek fogantyúval a karmunkához; húzásukkal a kocsi is mozdul.</dd>
        <dt>Pántok <span class="muted">(straps)</span></dt><dd>Kocsipánt / S-pánt és lábpánt: lábfej-, sarok- és térdrögzítéshez (pl. Super Crunch, rúgások).</dd>
        <dt>Jelölések <span class="muted">(indicia)</span></dt><dd>Vonalak és számok a kocsin a pontos kéz- és lábhelyzethez. A Mega Prón csoportos órákhoz újratervezve.</dd>
        <dt>Ring of Fire</dt><dd>Az EVO-ból átvett, körbefutó kapaszkodókeret.</dd>
        <dt>Quick Release</dt><dd>Gyorskioldó és cserélhető kiegészítők (az M3-ból átvéve).</dd>
      </dl>
      <h3 class="sub">Rugók – ${esc(m.short)}</h3>
      ${springLegendHTML(m)}
      ${m.id === 'megapro' || m.id === 'megapro-old' ? `<p class="muted small">A Lagree a Mega Pro és az EVO Pro rugóit átalakította: régi 1 szürke (ezüst) / 4 fehér / 3 fekete → új 1 fehér / 5 fekete / 2 szürke. A szuperkönnyű rugó ellenállása ugyanaz maradt, csak a színe változott; könnyűből eggyel több, nehézből eggyel kevesebb van. A gyártó az új kiosztást javasolja.</p>` : ''}
      <h3 class="sub">Műszaki adatok (Mega Pro)</h3>
      <div class="kv-list">
        <div class="kv"><div class="k">Hossz</div><div class="v">125″ ≈ 318 cm</div></div>
        <div class="kv"><div class="k">Szélesség</div><div class="v">35″ ≈ 89 cm</div></div>
        <div class="kv"><div class="k">Alapterület</div><div class="v">≈ 2,8 m² (30 sq ft); ajánlott hely ≈ 9,3 m² (100 sq ft)</div></div>
        <div class="kv"><div class="k">Tömeg</div><div class="v">395 lb ≈ 179 kg (gyártói adat; padlóhoz rögzítés nélkül is stabil)</div></div>
        <div class="kv"><div class="k">Kocsi magassága</div><div class="v">kb. 16″ ≈ 41 cm a padlótól (forgalmazói adat)</div></div>
        <div class="kv"><div class="k">Rugók</div><div class="v">8 db</div></div>
        <div class="kv"><div class="k">Kiegészítők</div><div class="v">Tempo Lights, Megaformer Ramp, R.O.M. Lights. A Superfast és a Lightning rugócsere nem szerelhető rá.</div></div>
      </div>
      <p class="muted small">Az animációk egyszerűsített oldalnézetek: a gép eleje (elülső platform) mindig bal oldalt van.</p>
    </div>`;
}
