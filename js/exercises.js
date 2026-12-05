// A beépített Lagree gyakorlat-adatbázis (data/exercises.json) betöltése és keresés.
import { searchKey } from './util.js';

export const lib = {
  meta: null,
  categories: [],
  exercises: [],
  byId: new Map(),
  catById: new Map(),
  positions: [],
  loadError: null,
};

export const LEVELS = [
  { id: 'alap', label: 'Alap', cls: 'lvl-basic' },
  { id: 'közép', label: 'Közép', cls: 'lvl-mid' },
  { id: 'haladó', label: 'Haladó', cls: 'lvl-adv' },
];
export const levelOf = (ex) => LEVELS.find((l) => l.id === String(ex?.difficulty || '').trim().toLowerCase()) || null;

export const positionShort = (ex) => (ex?.position ? ex.position.split(' – ')[0].trim() : '');

// Kategóriánként egy szín (a vázlatok megoszlás-sávjához és a címkékhez).
const CAT_COLORS = {
  core: '#6d4fc2',
  obliques: '#9a5bd6',
  lunges: '#e0823d',
  glutes: '#d4577b',
  thighs: '#d9a43a',
  arms: '#3f8fd2',
  'back-chest-shoulders': '#2e9e8f',
  stretch: '#7aa35a',
};
const FALLBACK = ['#8a8f98', '#5c7cfa', '#f06595', '#20c997'];
export const catColor = (id) => CAT_COLORS[id] || FALLBACK[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % FALLBACK.length];

// Rövid, ikonként használt jel a kategóriákhoz.
const CAT_ICONS = {
  core: '◎', obliques: '⟲', lunges: '↗', glutes: '◗', thighs: '⧖', arms: '✦', 'back-chest-shoulders': '⬆', stretch: '〰',
};
export const catIcon = (id) => CAT_ICONS[id] || '•';

export async function loadExercises() {
  try {
    const res = await fetch('data/exercises.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    apply(await res.json());
  } catch (e) {
    console.error(e);
    lib.loadError = 'A gyakorlat-adatbázis nem tölthető be. Ellenőrizd a kapcsolatot, majd töltsd újra az oldalt.';
  }
}

function apply(db) {
  lib.meta = db.meta || null;
  const cats = [...(db.categories || [])];
  const catIds = new Set(cats.map((c) => c.id));
  for (const ex of db.exercises || []) {
    if (!catIds.has(ex.category)) {
      catIds.add(ex.category);
      cats.push({ id: ex.category, name: ex.category, sortOrder: 9999 });
    }
  }
  lib.categories = cats.sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999) || searchKey(a.name).localeCompare(searchKey(b.name)));
  lib.catById = new Map(lib.categories.map((c) => [c.id, c]));
  lib.exercises = (db.exercises || [])
    .map((ex) => ({
      ...ex,
      _search: searchKey([ex.name, ex.nameHu, ex.subcategory, ...(ex.aliases || []), ...(ex.muscles || []), ...(ex.variations || [])].join(' ')),
    }))
    .sort((a, b) => searchKey(a.name).localeCompare(searchKey(b.name)));
  lib.byId = new Map(lib.exercises.map((e) => [e.id, e]));
  // Megszüntetett / összevont gyakorlatok: a régi id a helyettesítőre mutat (a régi vázlatok így is működnek).
  for (const [oldId, newId] of Object.entries(db.replaced || {})) if (!lib.byId.has(oldId) && lib.byId.has(newId)) lib.byId.set(oldId, lib.byId.get(newId));
  lib.positions = [...new Set(lib.exercises.map(positionShort).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'hu'));
}

export const getExercise = (id) => lib.byId.get(id) || null;
export const getCategory = (id) => lib.catById.get(id) || null;

export function searchExercises(text, { category = null, level = null, position = null } = {}) {
  const tokens = searchKey(text).split(/\s+/).filter(Boolean);
  return lib.exercises.filter((ex) => {
    if (category && ex.category !== category) return false;
    if (level && levelOf(ex)?.id !== level) return false;
    if (position && positionShort(ex) !== position) return false;
    return tokens.every((t) => ex._search.includes(t));
  });
}

/** Csoportosítás kategóriánként, a kategóriák sorrendjében. */
export function groupByCategory(list) {
  const groups = new Map();
  for (const c of lib.categories) groups.set(c.id, []);
  for (const ex of list) groups.get(ex.category)?.push(ex);
  return [...groups.entries()].filter(([, l]) => l.length).map(([id, items]) => ({ cat: getCategory(id), items }));
}
