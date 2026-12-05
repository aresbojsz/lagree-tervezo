// Helyi adattárolás (IndexedDB, tartalékként localStorage) – minden adat az eszközön marad.
import { uid, debounce, parseLocal } from './util.js';
import { claudeUse, HAS_CLAUDE } from './env.js';

const DB_NAME = 'lagree-tervezo';
const STORE = 'kv';
const KEY = 'state';
const LS_KEY = 'lagree-tervezo-state';
export const DATA_FORMAT = 'lagree-tervezo-backup';

const emptyState = () => ({
  version: 1,
  plans: [],
  sessions: [],
  settings: { gridStartHour: 6, pencilOnly: true, weekMode: 'grid', lastBackupAt: null, machine: 'megapro-old' },
});

export const state = emptyState();

let dbPromise = null;
const openDB = () => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('Nincs IndexedDB'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
};

const idbGet = async () => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const r = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
};

const idbPut = async (value) => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(value, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
};

let useLocalStorage = false;

const normalize = (raw) => {
  const s = emptyState();
  if (!raw || typeof raw !== 'object') return s;
  s.plans = Array.isArray(raw.plans) ? raw.plans.map(normalizePlan) : [];
  s.sessions = Array.isArray(raw.sessions) ? raw.sessions.filter((x) => x && x.start && x.end).map(normalizeSession) : [];
  s.settings = { ...s.settings, ...(raw.settings || {}) };
  return s;
};

const normalizePlan = (p) => ({
  id: p.id || uid(),
  name: p.name || '',
  notes: p.notes || '',
  ink: p.ink || null,
  isFavorite: !!p.isFavorite,
  createdAt: p.createdAt || new Date().toISOString(),
  updatedAt: p.updatedAt || new Date().toISOString(),
  items: Array.isArray(p.items)
    ? p.items.map((it) => ({
        id: it.id || uid(),
        exerciseId: it.exerciseId || '',
        exerciseName: it.exerciseName || '',
        durationSec: Number(it.durationSec) || 60,
        notes: it.notes || '',
      }))
    : [],
});

const normalizeSession = (x) => ({
  id: x.id || uid(),
  title: x.title ?? 'Lagree óra',
  start: x.start,
  end: x.end,
  location: x.location || '',
  notes: x.notes || '',
  ink: x.ink || null,
  planId: x.planId || null,
});

export async function load() {
  const raw = await loadLocal();
  Object.assign(state, normalize(raw));
  if (HAS_CLAUDE) await connectCloud(raw);
  // Tartós tárolás kérése (kevésbé törli a böngésző).
  try { await navigator.storage?.persist?.(); } catch { /* nem baj */ }
}

async function loadLocal() {
  let raw = null;
  try {
    raw = await idbGet();
  } catch (e) {
    console.warn('IndexedDB nem érhető el, localStorage-t használok', e);
    useLocalStorage = true;
    try {
      raw = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    } catch { raw = null; }
  }
  return raw;
}

const listeners = new Set();
export const subscribe = (fn) => (listeners.add(fn), () => listeners.delete(fn));

let saveError = null;
const writeNow = async () => {
  const snapshot = JSON.parse(JSON.stringify(state));
  try {
    if (useLocalStorage) localStorage.setItem(LS_KEY, JSON.stringify(snapshot));
    else await idbPut(snapshot);
    saveError = null;
  } catch (e) {
    saveError = e;
    console.error('Mentési hiba', e);
    // Felhős módban a helyi másolat csak gyorsítótár, a hibája nem riasztó.
    if (!cloud) window.dispatchEvent(new CustomEvent('lagree-save-error', { detail: e }));
  }
};
const debouncedWrite = debounce(writeNow, 300);

/** Változás jelzése: mentés (késleltetve) és a figyelők értesítése. */
export function commit({ silent = false } = {}) {
  debouncedWrite();
  if (cloud) { localDirty = true; debouncedCloud(); }
  if (!silent) listeners.forEach((fn) => fn());
}
export const flush = () => { debouncedWrite.flush(); if (cloud) debouncedCloud.flush(); };
export const lastSaveError = () => saveError;

window.addEventListener('pagehide', () => flush());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
});

// ---------------- Felhős mentés (ha Claude-ban nyílik meg az app) ----------------
// Minden vázlat, edzés és a beállítások külön dokumentum a felhasználó saját, privát
// tárolójában, így iPadről és Macről is ugyanazok az adatok látszanak.

let cloud = null; // { col }
let localDirty = false;
let cloudQueue = Promise.resolve();
const synced = new Map(); // dokumentumkulcs -> utoljára szinkronizált JSON
export const sync = { mode: 'local', state: 'ok', message: '' };

const setSync = (st, message = '') => {
  sync.state = st;
  sync.message = message;
  window.dispatchEvent(new CustomEvent('lagree-sync', { detail: { ...sync } }));
};

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej({ code: 'timeout' }), ms))]);

function docsFromState() {
  const m = new Map();
  m.set('settings', JSON.stringify({ kind: 'settings', settings: state.settings }));
  for (const p of state.plans) m.set(`p_${p.id}`, JSON.stringify({ kind: 'plan', plan: p }));
  for (const s of state.sessions) m.set(`s_${s.id}`, JSON.stringify({ kind: 'session', session: s }));
  return m;
}

function applyDoc(key, body) {
  if (!body) {
    if (key.startsWith('p_')) state.plans = state.plans.filter((p) => `p_${p.id}` !== key);
    if (key.startsWith('s_')) state.sessions = state.sessions.filter((s) => `s_${s.id}` !== key);
    return;
  }
  if (body.kind === 'settings' && body.settings) Object.assign(state.settings, body.settings);
  if (body.kind === 'plan' && body.plan) {
    const np = normalizePlan(body.plan);
    const cur = state.plans.find((p) => p.id === np.id);
    if (cur) Object.assign(cur, np); else state.plans.push(np);
  }
  if (body.kind === 'session' && body.session?.start) {
    const ns = normalizeSession(body.session);
    const cur = state.sessions.find((s) => s.id === ns.id);
    if (cur) Object.assign(cur, ns); else state.sessions.push(ns);
  }
}

async function connectCloud(localRaw) {
  sync.mode = 'connecting';
  const [db, user] = await Promise.all([claudeUse('db'), claudeUse('user')]);
  const id = user ? await user.id().catch(() => null) : null;
  if (!db || !id) {
    sync.mode = 'local';
    setSync('offline', 'Nincs felhős mentés – az adatok csak ezen az eszközön vannak.');
    return;
  }
  let col;
  let needsUpload = false;
  try {
    col = db.collection(`data/users/${id}`);
    const snap = await withTimeout(col.get(), 12000);
    if (snap.empty) {
      // Első indítás: ha van helyi adat, az kerül fel a felhőbe.
      needsUpload = state.plans.length > 0 || state.sessions.length > 0;
    } else {
      state.plans = [];
      state.sessions = [];
      for (const d of snap.docs) {
        const body = d.data();
        applyDoc(d.id, body);
        synced.set(d.id, JSON.stringify(body));
      }
    }
  } catch (e) {
    console.warn('Felhős betöltés sikertelen', e);
    sync.mode = 'local';
    setSync('offline', 'A felhős mentés most nem érhető el – az adatok csak ezen az eszközön mentődnek.');
    return;
  }
  cloud = { col };
  sync.mode = 'cloud';
  setSync('ok');
  if (needsUpload) { localDirty = true; debouncedCloud(); }

  // Más eszközön (pl. Macen) végzett módosítások élőben.
  col.onSnapshot((snap) => {
    if (localDirty) return; // a helyi, még nem mentett változás az erősebb
    let changed = false;
    for (const ch of snap.docChanges()) {
      if (ch.doc.metadata.hasPendingWrites) continue;
      const key = ch.doc.id;
      if (ch.type === 'removed') {
        if (!synced.has(key)) continue;
        synced.delete(key);
        applyDoc(key, null);
        changed = true;
        continue;
      }
      const body = ch.doc.data();
      const json = JSON.stringify(body);
      if (synced.get(key) === json) continue;
      synced.set(key, json);
      applyDoc(key, body);
      changed = true;
    }
    if (changed) {
      debouncedWrite();
      listeners.forEach((fn) => fn());
    }
  }, (e) => {
    console.warn('Szinkron leállt', e);
    setSync('error', 'Az élő szinkron leállt – töltsd újra az oldalt.');
  });
}

async function cloudFlushOnce() {
  if (!cloud) return;
  localDirty = false;
  const docs = docsFromState();
  const work = [];
  for (const [key, json] of docs) if (synced.get(key) !== json) work.push([key, json]);
  for (const key of synced.keys()) if (!docs.has(key)) work.push([key, null]);
  if (!work.length) return;
  setSync('saving');
  let failed = null;
  for (const [key, json] of work) {
    try {
      const ref = cloud.col.doc(key);
      if (json === null) await ref.delete(); else await ref.set(JSON.parse(json));
      if (json === null) synced.delete(key); else synced.set(key, json);
    } catch (e) {
      failed = e;
      console.warn('Felhős mentési hiba', key, e);
      if (e?.code === 'invalid_argument' || e?.code === 'quota_exceeded') {
        const message = key.startsWith('p_')
          ? 'Egy óravázlat (valószínűleg a kézírásos jegyzete) túl nagy a mentéshez.'
          : 'Elfogyott a felhős tárhely.';
        window.dispatchEvent(new CustomEvent('lagree-save-error', { detail: { message } }));
      }
    }
  }
  if (failed) {
    setSync('error', 'Nem minden változás került fel a felhőbe – újrapróbálom.');
    if (['unavailable', 'resource_exhausted', 'timeout'].includes(failed.code)) setTimeout(() => debouncedCloud(), 5000);
  } else setSync('ok');
}

const debouncedCloud = debounce(() => {
  cloudQueue = cloudQueue.then(cloudFlushOnce, cloudFlushOnce);
}, 700);


// ---------------- Óravázlatok ----------------

export const getPlan = (id) => state.plans.find((p) => p.id === id) || null;

export const planTotalSec = (p) => (p?.items || []).reduce((a, it) => a + (Number(it.durationSec) || 0), 0);

export const planDisplayName = (p) => (p?.name?.trim() ? p.name.trim() : 'Névtelen vázlat');

export function createPlan(name = '') {
  const now = new Date().toISOString();
  const plan = { id: uid(), name, notes: '', ink: null, isFavorite: false, createdAt: now, updatedAt: now, items: [] };
  state.plans.unshift(plan);
  commit();
  return plan;
}

export const touchPlan = (p) => { p.updatedAt = new Date().toISOString(); };

export function addExercisesToPlan(plan, exercises) {
  for (const ex of exercises) {
    plan.items.push({ id: uid(), exerciseId: ex.id, exerciseName: ex.name, durationSec: ex.defaultDurationSec || 60, notes: '' });
  }
  touchPlan(plan);
  commit();
}

export function duplicatePlan(plan) {
  const now = new Date().toISOString();
  const copy = JSON.parse(JSON.stringify(plan));
  copy.id = uid();
  copy.name = `${planDisplayName(plan)} (másolat)`;
  copy.isFavorite = false;
  copy.createdAt = now;
  copy.updatedAt = now;
  copy.items.forEach((it) => (it.id = uid()));
  const idx = state.plans.indexOf(plan);
  state.plans.splice(idx + 1, 0, copy);
  commit();
  return copy;
}

export function deletePlan(plan) {
  state.plans = state.plans.filter((p) => p.id !== plan.id);
  state.sessions.forEach((s) => { if (s.planId === plan.id) s.planId = null; });
  commit();
}

export const sessionsForPlan = (planId) =>
  state.sessions.filter((s) => s.planId === planId).sort((a, b) => (a.start < b.start ? -1 : 1));

// ---------------- Beosztott edzések ----------------

export const getSession = (id) => state.sessions.find((s) => s.id === id) || null;

export function createSession(data) {
  const s = normalizeSession({ ...data, id: uid() });
  state.sessions.push(s);
  commit();
  return s;
}

export function deleteSession(id) {
  state.sessions = state.sessions.filter((s) => s.id !== id);
  commit();
}

export const sessionsBetween = (from, to) =>
  state.sessions
    .filter((s) => parseLocal(s.end) > from && parseLocal(s.start) < to)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));

// ---------------- Mentés / visszaállítás ----------------

export function exportData() {
  return {
    format: DATA_FORMAT,
    exportedAt: new Date().toISOString(),
    version: 1,
    plans: state.plans,
    sessions: state.sessions,
    settings: state.settings,
  };
}

/** mode: 'merge' (hozzáadás, azonos azonosítójúak felülírása) vagy 'replace' (teljes csere). */
export function importData(json, mode = 'merge') {
  if (!json || (json.format !== DATA_FORMAT && !Array.isArray(json.plans))) {
    throw new Error('Ez nem a Lagree Tervező mentésfájlja.');
  }
  const incoming = normalize(json);
  if (mode === 'replace') {
    state.plans = incoming.plans;
    state.sessions = incoming.sessions;
  } else {
    const planMap = new Map(state.plans.map((p) => [p.id, p]));
    incoming.plans.forEach((p) => planMap.set(p.id, p));
    state.plans = [...planMap.values()];
    const sesMap = new Map(state.sessions.map((s) => [s.id, s]));
    incoming.sessions.forEach((s) => sesMap.set(s.id, s));
    state.sessions = [...sesMap.values()];
  }
  commit();
  flush();
  return { plans: incoming.plans.length, sessions: incoming.sessions.length };
}

export function resetAll() {
  const settings = state.settings;
  Object.assign(state, emptyState(), { settings });
  commit();
  flush();
}
