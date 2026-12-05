// Belépési pont: betöltés, fülek, útvonalak (#/het, #/vazlatok, #/gyakorlatok, #/beallitasok).
import { load, subscribe } from './store.js';
import { loadExercises } from './exercises.js';
import { icon, toast } from './ui.js';
import { esc } from './util.js';
import * as week from './views/week.js';
import * as plans from './views/plans.js';
import * as library from './views/library.js';
import * as settings from './views/settings.js';

const TABS = [
  { id: 'het', label: 'Heti nézet', icon: 'calendar', view: week },
  { id: 'vazlatok', label: 'Óravázlataim', icon: 'plans', view: plans },
  { id: 'gyakorlatok', label: 'Gyakorlatok', icon: 'library', view: library },
  { id: 'beallitasok', label: 'Beállítások', icon: 'settings', view: settings },
];

const main = document.getElementById('view');
const tabbar = document.querySelector('.tabbar');
let current = null; // { tab, ctrl }

const parseRoute = () => {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const tab = TABS.find((t) => t.id === parts[0]) || TABS[0];
  return { tab, params: parts.slice(1) };
};

export const navigate = (path, { replace = false } = {}) => {
  const hash = `#/${path}`;
  if (location.hash === hash) return route();
  if (replace) history.replaceState(null, '', hash);
  else location.hash = hash;
  if (replace) route();
};
window.lagreeNavigate = navigate;

function renderTabbar(active) {
  tabbar.innerHTML = TABS.map(
    (t) => `<a href="#/${t.id}" class="tab ${t.id === active ? 'active' : ''}" ${t.id === active ? 'aria-current="page"' : ''}>
      ${icon(t.icon, 24)}<span>${esc(t.label)}</span></a>`
  ).join('');
}

function route() {
  const { tab, params } = parseRoute();
  renderTabbar(tab.id);
  if (current && current.tab === tab && current.ctrl?.setParams) {
    current.ctrl.setParams(params);
    return;
  }
  current?.ctrl?.destroy?.();
  // Minden nézet friss tárolót kap, így a régi nézet eseménykezelői nem maradnak meg.
  main.innerHTML = '';
  main.className = `view-${tab.id}`;
  const el = document.createElement('div');
  el.className = 'view-root';
  main.appendChild(el);
  current = { tab, ctrl: tab.view.mount(el, params) };
}

async function start() {
  await Promise.all([load(), loadExercises()]);
  subscribe(() => current?.ctrl?.update?.());
  window.addEventListener('hashchange', route);
  window.addEventListener('lagree-save-error', () => toast('Nem sikerült menteni! Ellenőrizd a tárhelyet, és készíts biztonsági mentést.', 5000));
  if (!location.hash) history.replaceState(null, '', '#/het');
  route();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service worker hiba', e));
  }
}

start();
