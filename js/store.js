// Helyi adattárolás (IndexedDB, tartalékként localStorage) – minden adat az eszközön marad.
import { uid, debounce, parseLocal } from './util.js';

const DB_NAME = 'lagree-tervezo';
const STORE = 'kv';
const KEY = 'state';
const LS_KEY = 'lagree-tervezo-state';
export const DATA_FORMAT = 'lagree-tervezo-backup';

const emptyState = () => ({
  version: 1,
  plans: [],
  sessions: [],
  settings: { gridStartHour: 6, pencilOnly: true, weekMode: 'grid', lastBackupAt: null },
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
  Object.assign(state, normalize(raw));
  // Tartós tárolás kérése (kevésbé törli a böngésző).
  try { await navigator.storage?.persist?.(); } catch { /* nem baj */ }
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
    window.dispatchEvent(new CustomEvent('lagree-save-error', { detail: e }));
  }
};
const debouncedWrite = debounce(writeNow, 300);

/** Változás jelzése: mentés (késleltetve) és a figyelők értesítése. */
export function commit({ silent = false } = {}) {
  debouncedWrite();
  if (!silent) listeners.forEach((fn) => fn());
}
export const flush = () => debouncedWrite.flush();
export const lastSaveError = () => saveError;

window.addEventListener('pagehide', () => debouncedWrite.flush());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') debouncedWrite.flush();
});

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
