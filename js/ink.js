// Kézírásos jegyzetlap Apple Pencilhez (és egérhez / ujjhoz).
// A rajz vektorosan tárolódik: { v:1, w:1000, h, strokes:[{ t:'pen'|'hl', c, s, p:[x,y,nyomás,…] }] }
import { icon } from './ui.js';
import { state, commit } from './store.js';

const VW = 1000; // virtuális szélesség
const START_H = 640;
const COLORS = ['#1d1b22', '#5b3fa0', '#d6336c', '#1c7ed6', '#2b8a3e', '#e8590c'];
const HL_COLORS = ['#ffd43b', '#8ce99a', '#74c0fc', '#faa2c1'];
const SIZES = [{ id: 's', v: 2.4, label: 'Vékony' }, { id: 'm', v: 4.2, label: 'Közepes' }, { id: 'l', v: 7.5, label: 'Vastag' }];

let penSeen = false; // ha egyszer Apple Pencil érkezett, az ujj alapból görget (tenyér-kiszűrés)

const fingerDraws = () => {
  const s = state.settings.fingerDraw ?? 'auto';
  return s === 'auto' ? !penSeen : !!s;
};

const tool = { mode: 'pen', color: COLORS[0], hlColor: HL_COLORS[0], size: 'm' };

const isEmpty = (ink) => !ink || !ink.strokes || ink.strokes.length === 0;

/** Rajz kirajzolása egy 2D kontextusra (scale = képpont / virtuális egység). */
export function drawInk(ctx, ink, scale, { lines = false, heightPx } = {}) {
  const h = heightPx ?? (ink?.h || START_H) * scale;
  ctx.clearRect(0, 0, VW * scale, h);
  if (lines) {
    ctx.save();
    ctx.strokeStyle = 'rgba(91,63,160,0.10)';
    ctx.lineWidth = 1;
    for (let y = 48 * scale; y < h; y += 48 * scale) {
      ctx.beginPath();
      ctx.moveTo(0, Math.round(y) + 0.5);
      ctx.lineTo(VW * scale, Math.round(y) + 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (!ink?.strokes) return;
  for (const st of ink.strokes) drawStroke(ctx, st, scale);
}

function drawStroke(ctx, st, scale, from = 0) {
  const p = st.p;
  const n = p.length / 3;
  if (!n) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = st.c;
  if (st.t === 'hl') {
    ctx.globalAlpha = 0.38;
    ctx.lineWidth = st.s * scale;
    ctx.beginPath();
    ctx.moveTo(p[0] * scale, p[1] * scale);
    for (let i = 1; i < n; i++) ctx.lineTo(p[i * 3] * scale, p[i * 3 + 1] * scale);
    if (n === 1) ctx.lineTo(p[0] * scale + 0.1, p[1] * scale);
    ctx.stroke();
    ctx.restore();
    return;
  }
  if (n === 1) {
    ctx.fillStyle = st.c;
    ctx.beginPath();
    ctx.arc(p[0] * scale, p[1] * scale, (st.s * widthFactor(p[2]) * scale) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  // Simított szakaszok, nyomásfüggő vastagsággal.
  for (let i = Math.max(1, from); i < n; i++) {
    const x0 = p[(i - 1) * 3], y0 = p[(i - 1) * 3 + 1];
    const x1 = p[i * 3], y1 = p[i * 3 + 1];
    const xp = i >= 2 ? p[(i - 2) * 3] : x0, yp = i >= 2 ? p[(i - 2) * 3 + 1] : y0;
    const mx0 = (xp + x0) / 2, my0 = (yp + y0) / 2;
    const mx1 = (x0 + x1) / 2, my1 = (y0 + y1) / 2;
    ctx.lineWidth = st.s * widthFactor((p[(i - 1) * 3 + 2] + p[i * 3 + 2]) / 2) * scale;
    ctx.beginPath();
    ctx.moveTo(mx0 * scale, my0 * scale);
    ctx.quadraticCurveTo(x0 * scale, y0 * scale, mx1 * scale, my1 * scale);
    if (i === n - 1) ctx.lineTo(x1 * scale, y1 * scale);
    ctx.stroke();
  }
  ctx.restore();
}

const widthFactor = (pr) => 0.45 + (pr ?? 0.5) * 1.1;

/** Rajz képpé alakítása (nyomtatáshoz). */
export function inkToDataURL(ink, widthPx = 900) {
  if (isEmpty(ink)) return null;
  const scale = widthPx / VW;
  const maxY = Math.max(...ink.strokes.flatMap((s) => s.p.filter((_, i) => i % 3 === 1))) + 30;
  const h = Math.min(ink.h || START_H, maxY);
  const c = document.createElement('canvas');
  c.width = widthPx * 2;
  c.height = Math.ceil(h * scale * 2);
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);
  drawInk(ctx, ink, scale, { heightPx: h * scale });
  return c.toDataURL('image/png');
}

/**
 * Jegyzetlap létrehozása a megadott elemben.
 * opts: { value, onChange(ink|null), placeholder }
 */
export function mountInkPad(host, opts = {}) {
  let ink = opts.value ? JSON.parse(JSON.stringify(opts.value)) : { v: 1, w: VW, h: START_H, strokes: [] };
  if (!ink.h) ink.h = START_H;
  const undoStack = [];
  const redoStack = [];

  host.classList.add('inkpad');
  host.innerHTML = `
    <div class="ink-toolbar" role="toolbar" aria-label="Rajzeszközök">
      <div class="ink-group">
        <button type="button" class="ink-btn" data-tool="pen" title="Toll">${icon('pencil', 20)}</button>
        <button type="button" class="ink-btn" data-tool="hl" title="Kiemelő">${icon('highlighter', 20)}</button>
        <button type="button" class="ink-btn" data-tool="eraser" title="Radír (egész vonalat töröl)">${icon('eraser', 20)}</button>
      </div>
      <div class="ink-group ink-colors"></div>
      <div class="ink-group ink-sizes">
        ${SIZES.map((s) => `<button type="button" class="ink-size" data-size="${s.id}" title="${s.label}"><span style="width:${4 + s.v * 1.6}px;height:${4 + s.v * 1.6}px"></span></button>`).join('')}
      </div>
      <div class="ink-group">
        <button type="button" class="ink-btn" data-act="undo" title="Visszavonás">${icon('undo', 20)}</button>
        <button type="button" class="ink-btn" data-act="redo" title="Újra">${icon('redo', 20)}</button>
        <button type="button" class="ink-btn" data-act="finger" title="Ujjal rajzolás be/ki">${icon('hand', 20)}</button>
        <button type="button" class="ink-btn" data-act="clear" title="Lap törlése">${icon('trash', 20)}</button>
      </div>
    </div>
    <div class="ink-surface">
      <canvas class="ink-canvas" aria-label="Kézírásos jegyzet"></canvas>
      <div class="ink-hint">${opts.placeholder || 'Írj vagy rajzolj ide Apple Pencillel, egérrel vagy ujjal'}</div>
    </div>
    <button type="button" class="btn btn-small ink-more">${icon('plus', 16)} Több hely</button>`;

  const canvas = host.querySelector('canvas');
  const surface = host.querySelector('.ink-surface');
  const hint = host.querySelector('.ink-hint');
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let dpr = 1;

  const syncToolbar = () => {
    host.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === tool.mode));
    const colors = tool.mode === 'hl' ? HL_COLORS : COLORS;
    const cur = tool.mode === 'hl' ? tool.hlColor : tool.color;
    host.querySelector('.ink-colors').innerHTML = colors
      .map((c) => `<button type="button" class="ink-color ${c === cur ? 'on' : ''}" data-color="${c}" style="--c:${c}" title="Szín"></button>`)
      .join('');
    host.querySelector('.ink-colors').classList.toggle('dim', tool.mode === 'eraser');
    host.querySelector('.ink-sizes').classList.toggle('dim', tool.mode !== 'pen');
    host.querySelectorAll('[data-size]').forEach((b) => b.classList.toggle('on', b.dataset.size === tool.size));
    host.querySelector('[data-act="undo"]').disabled = !undoStack.length;
    host.querySelector('[data-act="redo"]').disabled = !redoStack.length;
    const fb = host.querySelector('[data-act="finger"]');
    fb.classList.toggle('on', fingerDraws());
    fb.title = fingerDraws() ? 'Ujjal rajzolás: BE (koppints a kikapcsoláshoz – ujjal görgetsz)' : 'Ujjal rajzolás: KI (az ujj görget, csak a Pencil ír)';
    canvas.style.touchAction = fingerDraws() ? 'none' : 'pan-y';
    hint.hidden = !isEmpty(ink);
  };

  const resize = () => {
    const w = surface.clientWidth;
    if (!w) return;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    scale = w / VW;
    const hPx = Math.round(ink.h * scale);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${hPx}px`;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(hPx * dpr);
    redraw();
  };

  const redraw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawInk(ctx, ink, scale, { lines: true });
  };

  const emit = () => {
    syncToolbar();
    opts.onChange?.(isEmpty(ink) ? null : JSON.parse(JSON.stringify(ink)));
  };

  const pushUndo = (op) => {
    undoStack.push(op);
    if (undoStack.length > 200) undoStack.shift();
    redoStack.length = 0;
  };

  // ---- Bevitel ----
  let current = null;
  let activeId = null;
  let erased = null;

  const toVirtual = (e, rect) => [
    Math.round(((e.clientX - rect.left) / scale) * 10) / 10,
    Math.round(((e.clientY - rect.top) / scale) * 10) / 10,
    e.pointerType === 'pen' ? Math.round((e.pressure || 0.5) * 100) / 100 : 0.5,
  ];

  const eraseAt = (x, y) => {
    const r = 14;
    for (let i = ink.strokes.length - 1; i >= 0; i--) {
      const st = ink.strokes[i];
      const rr = r + st.s / 2;
      for (let k = 0; k < st.p.length; k += 3) {
        const dx = st.p[k] - x, dy = st.p[k + 1] - y;
        if (dx * dx + dy * dy <= rr * rr) {
          erased.push({ stroke: st, index: i });
          ink.strokes.splice(i, 1);
          redraw();
          break;
        }
      }
    }
  };

  let rect = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen' && !penSeen) {
      penSeen = true;
      syncToolbar();
    }
    if (e.pointerType === 'touch' && !fingerDraws()) return; // ujj: görgetés
    if (e.button > 0) return;
    if (activeId !== null) return;
    e.preventDefault();
    activeId = e.pointerId;
    canvas.setPointerCapture?.(e.pointerId);
    rect = canvas.getBoundingClientRect();
    const [x, y, pr] = toVirtual(e, rect);
    // Ceruza oldalgombja / radírvég → radír
    const eraser = tool.mode === 'eraser' || e.button === 5 || (e.buttons & 32) === 32;
    if (eraser) {
      erased = [];
      eraseAt(x, y);
      return;
    }
    const sz = SIZES.find((s) => s.id === tool.size)?.v || 4.2;
    current = tool.mode === 'hl'
      ? { t: 'hl', c: tool.hlColor, s: 22, p: [x, y, pr] }
      : { t: 'pen', c: tool.color, s: sz, p: [x, y, pr] };
    ink.strokes.push(current);
    hint.hidden = true;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawStroke(ctx, current, scale);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== activeId) return;
    e.preventDefault();
    const events = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    if (erased) {
      for (const ev of events.length ? events : [e]) {
        const [x, y] = toVirtual(ev, rect);
        eraseAt(x, y);
      }
      return;
    }
    if (!current) return;
    const before = current.p.length / 3;
    for (const ev of events.length ? events : [e]) {
      const [x, y, pr] = toVirtual(ev, rect);
      const n = current.p.length;
      const dx = x - current.p[n - 3], dy = y - current.p[n - 2];
      if (dx * dx + dy * dy < 0.6) continue;
      current.p.push(x, y, pr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (current.t === 'hl') redraw();
    else drawStroke(ctx, current, scale, Math.max(1, before - 1));
  });

  const end = (e) => {
    if (e.pointerId !== activeId) return;
    activeId = null;
    if (erased) {
      if (erased.length) {
        pushUndo({ type: 'remove', items: erased });
        emit();
      }
      erased = null;
      return;
    }
    if (current) {
      pushUndo({ type: 'add', stroke: current });
      const maxY = Math.max(...current.p.filter((_, i) => i % 3 === 1));
      current = null;
      // Automatikus bővítés, ha az alján írsz.
      if (maxY > ink.h - 90) {
        ink.h += 320;
        resize();
      }
      redraw();
      emit();
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('lostpointercapture', end);

  // iPadOS: a Pencil érintése ne görgesse az oldalt; az ujj igen (ha az ujjas rajz ki van kapcsolva).
  const stylusGuard = (e) => {
    const t = [...e.changedTouches];
    if (t.some((x) => x.touchType === 'stylus') || fingerDraws()) e.preventDefault();
  };
  canvas.addEventListener('touchstart', stylusGuard, { passive: false });
  canvas.addEventListener('touchmove', stylusGuard, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- Eszköztár ----
  host.querySelector('.ink-toolbar').addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.tool) tool.mode = b.dataset.tool;
    if (b.dataset.color) {
      if (tool.mode === 'hl') tool.hlColor = b.dataset.color;
      else { tool.color = b.dataset.color; tool.mode = 'pen'; }
    }
    if (b.dataset.size) { tool.size = b.dataset.size; tool.mode = 'pen'; }
    const act = b.dataset.act;
    if (act === 'undo' && undoStack.length) {
      const op = undoStack.pop();
      if (op.type === 'add') ink.strokes.splice(ink.strokes.lastIndexOf(op.stroke), 1);
      if (op.type === 'remove') [...op.items].reverse().forEach(({ stroke, index }) => ink.strokes.splice(index, 0, stroke));
      if (op.type === 'clear') ink.strokes = op.strokes;
      redoStack.push(op);
      redraw();
      emit();
      return;
    }
    if (act === 'redo' && redoStack.length) {
      const op = redoStack.pop();
      if (op.type === 'add') ink.strokes.push(op.stroke);
      if (op.type === 'remove') op.items.forEach(({ stroke }) => { const i = ink.strokes.indexOf(stroke); if (i >= 0) ink.strokes.splice(i, 1); });
      if (op.type === 'clear') ink.strokes = [];
      undoStack.push(op);
      redraw();
      emit();
      return;
    }
    if (act === 'clear' && ink.strokes.length) {
      undoStack.push({ type: 'clear', strokes: ink.strokes });
      redoStack.length = 0;
      ink.strokes = [];
      redraw();
      emit();
      return;
    }
    if (act === 'finger') {
      state.settings.fingerDraw = !fingerDraws();
      commit({ silent: true });
    }
    syncToolbar();
  });

  host.querySelector('.ink-more').addEventListener('click', () => {
    ink.h += 400;
    resize();
    emit();
  });

  const ro = new ResizeObserver(() => resize());
  ro.observe(surface);
  syncToolbar();
  resize();

  return {
    destroy() { ro.disconnect(); },
    get value() { return isEmpty(ink) ? null : ink; },
  };
}
