// Egyszerű útvonalkezelő. Önálló appban a címsor #/… részét használja,
// beágyazott keretben (Claude) csak a memóriában tartja az útvonalat.
import { IN_FRAME } from './env.js';

const fromHash = () => location.hash.replace(/^#\/?/, '');
let path = IN_FRAME ? '' : fromHash();
const listeners = new Set();

export const currentPath = () => path;
export const onRoute = (fn) => listeners.add(fn);

export function go(p, { replace = false } = {}) {
  p = String(p).replace(/^#?\/?/, '');
  if (p === path) return;
  path = p;
  if (!IN_FRAME) {
    try { history[replace ? 'replaceState' : 'pushState'](null, '', `#/${p}`); } catch { /* nem baj */ }
  }
  listeners.forEach((fn) => fn());
}

if (!IN_FRAME) {
  window.addEventListener('popstate', () => { path = fromHash(); listeners.forEach((fn) => fn()); });
  window.addEventListener('hashchange', () => {
    if (fromHash() !== path) { path = fromHash(); listeners.forEach((fn) => fn()); }
  });
}

// Belső linkek (href="#/…") elfogása, hogy keretben se navigáljon el az oldal.
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey) return;
  const a = e.target.closest?.('a[href^="#/"]');
  if (!a) return;
  e.preventDefault();
  go(a.getAttribute('href').slice(2));
});
