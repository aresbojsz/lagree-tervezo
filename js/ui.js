// Felugró lapok (sheet), megerősítő ablak, választó menü, értesítés.
import { esc } from './util.js';

const layer = () => document.getElementById('overlay-root');
const stack = [];

/**
 * Felugró lap. opts: { title, cancelLabel, okLabel, okDisabled, onOk, onClose, wide, className }
 * Visszaad: { el, body, close, setOkDisabled, setTitle }
 */
export function openSheet(opts = {}) {
  const wrap = document.createElement('div');
  wrap.className = `sheet-wrap ${opts.className || ''}`;
  wrap.innerHTML = `
    <div class="sheet-backdrop"></div>
    <section class="sheet ${opts.wide ? 'sheet-wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(opts.title || '')}">
      <header class="sheet-head">
        <button class="btn-text sheet-cancel" type="button">${esc(opts.cancelLabel || 'Bezárás')}</button>
        <h2 class="sheet-title">${esc(opts.title || '')}</h2>
        ${opts.okLabel ? `<button class="btn-text strong sheet-ok" type="button">${esc(opts.okLabel)}</button>` : '<span class="sheet-spacer"></span>'}
      </header>
      <div class="sheet-body"></div>
    </section>`;
  layer().appendChild(wrap);
  document.body.classList.add('has-sheet');
  const body = wrap.querySelector('.sheet-body');
  const okBtn = wrap.querySelector('.sheet-ok');
  let closed = false;

  const api = {
    el: wrap,
    body,
    close(reason = 'cancel') {
      if (closed) return;
      closed = true;
      wrap.classList.add('closing');
      const idx = stack.indexOf(api);
      if (idx >= 0) stack.splice(idx, 1);
      setTimeout(() => {
        wrap.remove();
        if (!stack.length) document.body.classList.remove('has-sheet');
      }, 180);
      opts.onClose?.(reason);
    },
    setOkDisabled(v) { if (okBtn) okBtn.disabled = !!v; },
    setTitle(t) { wrap.querySelector('.sheet-title').textContent = t; },
  };
  stack.push(api);
  wrap.querySelector('.sheet-cancel').addEventListener('click', () => api.close('cancel'));
  wrap.querySelector('.sheet-backdrop').addEventListener('click', () => { if (!opts.modal) api.close('cancel'); });
  okBtn?.addEventListener('click', async () => {
    if (okBtn.disabled) return;
    const res = await opts.onOk?.(api);
    if (res !== false) api.close('ok');
  });
  if (opts.okDisabled) api.setOkDisabled(true);
  requestAnimationFrame(() => wrap.classList.add('open'));
  return api;
}

export const topSheet = () => stack[stack.length - 1] || null;

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && stack.length) {
    const top = stack[stack.length - 1];
    if (!top.el.querySelector('.dialog')) top.close('cancel');
  }
});

/** Megerősítés. Visszaad: Promise<boolean> */
export function confirmDialog({ title, message = '', okLabel = 'OK', cancelLabel = 'Mégse', danger = false }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'dialog-wrap';
    wrap.innerHTML = `
      <div class="dialog" role="alertdialog" aria-modal="true">
        <h3>${esc(title)}</h3>
        ${message ? `<p>${esc(message)}</p>` : ''}
        <div class="dialog-actions">
          <button type="button" class="btn" data-r="0">${esc(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-r="1">${esc(okLabel)}</button>
        </div>
      </div>`;
    layer().appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('open'));
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-r]');
      if (!b && e.target !== wrap) return;
      wrap.remove();
      resolve(b ? b.dataset.r === '1' : false);
    });
  });
}

/** Választó menü. items: [{ id, label, danger, icon }]. Visszaad: Promise<id|null> */
export function actionMenu({ title = '', items }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'dialog-wrap';
    wrap.innerHTML = `
      <div class="dialog action-menu" role="menu">
        ${title ? `<h3>${esc(title)}</h3>` : ''}
        ${items.map((it) => `<button type="button" class="menu-item ${it.danger ? 'danger' : ''}" data-id="${esc(it.id)}">${it.icon ? `<span class="mi-icon">${it.icon}</span>` : ''}${esc(it.label)}</button>`).join('')}
        <button type="button" class="menu-item cancel" data-id="">Mégse</button>
      </div>`;
    layer().appendChild(wrap);
    requestAnimationFrame(() => wrap.classList.add('open'));
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]');
      if (!b && e.target !== wrap) return;
      wrap.remove();
      resolve(b?.dataset.id || null);
    });
  });
}

let toastTimer;
export function toast(msg, ms = 2400) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), ms);
}

/** Ikonok (egyszerű, beágyazott SVG). */
export const icon = (name, size = 22) => {
  const p = ICONS[name] || '';
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
};

const ICONS = {
  calendar: '<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  plans: '<path d="M7 3.5h8l4 4V20a1 1 0 0 1-1 1H7a2 2 0 0 1-2-2V5.5a2 2 0 0 1 2-2z"/><path d="M14.5 3.5V8h4.5M9 12.5h6M9 16h6"/>',
  library: '<path d="M4 19.5V5a1.5 1.5 0 0 1 1.5-1.5H9V21H5.5A1.5 1.5 0 0 1 4 19.5zM9 3.5h4V21H9zM14.2 4.3l3.7-1 3.6 13.5-3.7 1z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  left: '<path d="M15 18l-6-6 6-6"/>',
  right: '<path d="M9 18l6-6-6-6"/>',
  star: '<path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.6l6.1-.8z"/>',
  starFill: '<path fill="currentColor" d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6L3.2 9.6l6.1-.8z"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7M9 7V4.5h6V7"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5.5a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>',
  more: '<circle cx="5" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="19" cy="12" r="1.2" fill="currentColor"/>',
  grip: '<circle cx="9" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.3" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.3" fill="currentColor" stroke="none"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  pencil: '<path d="M16.5 3.5l4 4L8 20H4v-4z"/><path d="M14 6l4 4"/>',
  eraser: '<path d="M8.5 20.5h11M4.6 14.6l9.9-9.9a2 2 0 0 1 2.8 0l2.5 2.5a2 2 0 0 1 0 2.8l-9.4 9.4a2 2 0 0 1-1.4.6H7.3a2 2 0 0 1-1.4-.6l-1.3-1.3a2 2 0 0 1 0-2.8zM9 10l5.5 5.5"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  highlighter: '<path d="M9 11l-5 5v4h4l5-5M9 11l6.5-6.5a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L13 15M9 11l4 4"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v6M10 10.5V6a2 2 0 0 0-4 0v8a8 8 0 0 0 16 0v-3a2 2 0 0 0-4 0"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 13.5l5-5 5 5M5 4h14"/>',
  print: '<path d="M7 9V3.5h10V9M7 17.5H5a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4.5a2 2 0 0 1-2 2h-2"/><rect x="7" y="14" width="10" height="7" rx="1"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/>',
  grid: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9.5h17M3.5 15h17M9.5 3.5v17M15 3.5v17"/>',
  filter: '<path d="M4 5h16l-6 7.5V19l-4 1.5v-8z"/>',
  load: '<path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5"/><path d="M4.5 15.5v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  share: '<path d="M12 15V3.5M7.5 8L12 3.5 16.5 8"/><path d="M5 12v7a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5v.5"/>',
  repeat: '<path d="M17 2.5l3 3-3 3"/><path d="M4 11.5V10a4.5 4.5 0 0 1 4.5-4.5H20M7 21.5l-3-3 3-3"/><path d="M20 12.5V14a4.5 4.5 0 0 1-4.5 4.5H4"/>',
  next: '<path d="M5 12h13M13 6l6 6-6 6"/>',
};
