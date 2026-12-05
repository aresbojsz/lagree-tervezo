// Heti nézet: hétfő–vasárnap órarács (0–24 óra) és "Heti menü" lista.
import {
  esc, addDays, addMinutes, startOfWeek, parseLocal, toLocalISO, dateKey, weekNumber, fmtWeekTitle,
  DAYS_SHORT, DAYS_LONG, fmtTime, fmtTimeRange, fmtDuration, minutesBetween, sameDay, MONTHS_SHORT, isNarrow,
} from '../util.js';
import { state, commit, sessionsBetween, getPlan, getSession, planTotalSec, planDisplayName } from '../store.js';
import { getExercise } from '../exercises.js';
import { icon } from '../ui.js';
import { openSessionEditor } from './session-editor.js';
import { printWeek } from '../print.js';
import { go } from '../router.js';

let weekStart = startOfWeek(new Date());
const SNAP = 15; // perc

export function mount(root, params) {
  if (params[0] && /^\d{4}-\d{2}-\d{2}$/.test(params[0])) weekStart = startOfWeek(parseLocal(params[0]));
  let scrolledFor = null;
  let nowTimer = null;
  let drag = null;
  let suppressClick = false;

  root.innerHTML = `
    <div class="week">
      <header class="week-head">
        <div class="week-nav">
          <button type="button" class="icon-btn" data-prev aria-label="Előző hét">${icon('left', 24)}</button>
          <div class="week-title"><h1></h1><span class="muted small wk"></span></div>
          <button type="button" class="icon-btn" data-next aria-label="Következő hét">${icon('right', 24)}</button>
          <button type="button" class="btn btn-small" data-today>Ma</button>
        </div>
        <div class="week-actions">
          <div class="segmented" role="tablist" aria-label="Nézet">
            <button type="button" data-mode="grid">${icon('grid', 16)} Órarács</button>
            <button type="button" data-mode="menu">${icon('list', 16)} Heti menü</button>
          </div>
          <button type="button" class="icon-btn" data-print aria-label="Heti menü nyomtatása">${icon('print', 22)}</button>
          <button type="button" class="btn btn-primary" data-add>${icon('plus', 18)}<span class="hide-narrow"> Új edzés</span></button>
        </div>
      </header>
      <div class="week-body"></div>
    </div>`;

  const body = root.querySelector('.week-body');
  const hh = () => (isNarrow() ? 52 : 64); // egy óra magassága px-ben

  const render = () => {
    const mode = state.settings.weekMode === 'menu' ? 'menu' : 'grid';
    root.querySelector('.week-title h1').textContent = fmtWeekTitle(weekStart);
    root.querySelector('.wk').textContent = `${weekNumber(weekStart)}. hét`;
    root.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    const isThisWeek = sameDay(weekStart, startOfWeek(new Date()));
    root.querySelector('[data-today]').disabled = isThisWeek;
    if (mode === 'grid') renderGrid(); else renderMenu();
  };

  // ---------------- Órarács ----------------
  const renderGrid = () => {
    const H = hh();
    const prevScroll = body.querySelector('.wg') ? { top: body.querySelector('.wg').scrollTop, left: body.querySelector('.wg').scrollLeft } : null;
    const days = [...Array(7)].map((_, i) => addDays(weekStart, i));
    const today = new Date();
    const sessions = sessionsBetween(weekStart, addDays(weekStart, 7));
    const byDay = days.map((d) => sessions.filter((s) => sameDay(parseLocal(s.start), d)));

    body.innerHTML = `
      <div class="wg" style="--hh:${H}px">
        <div class="wg-inner">
          <div class="wg-corner"></div>
          ${days.map((d, i) => `<div class="wg-dayhead ${sameDay(d, today) ? 'today' : ''}" data-day="${i}">
              <span class="dn">${DAYS_SHORT[i]}</span><span class="dd">${d.getDate()}</span>
              ${byDay[i].length ? `<span class="dcount">${byDay[i].length}</span>` : ''}</div>`).join('')}
          <div class="wg-gutter">${[...Array(24)].map((_, h) => `<div class="wg-hour"><span>${h ? `${String(h).padStart(2, '0')}:00` : ''}</span></div>`).join('')}</div>
          ${days.map((d, i) => `<div class="wg-col ${sameDay(d, today) ? 'today' : ''} ${i >= 5 ? 'weekend' : ''}" data-day="${i}">
              ${layoutDay(byDay[i]).map(({ s, col, cols }) => sessionBlock(s, col, cols, H)).join('')}
              ${sameDay(d, today) ? `<div class="now-line" style="top:${((today.getHours() * 60 + today.getMinutes()) / 60) * H}px"></div>` : ''}
            </div>`).join('')}
        </div>
      </div>`;

    const wg = body.querySelector('.wg');
    const key = dateKey(weekStart);
    if (scrolledFor !== key || !prevScroll) {
      scrolledFor = key;
      const first = sessions.length ? Math.min(...sessions.map((s) => parseLocal(s.start).getHours())) : 24;
      const startH = Math.max(0, Math.min(state.settings.gridStartHour ?? 6, first) - 0.25);
      wg.scrollTop = startH * H;
      // keskeny kijelzőn a mai nap legyen látható
      const ti = days.findIndex((d) => sameDay(d, today));
      if (ti > 1) {
        const col = wg.querySelector(`.wg-col[data-day="${ti}"]`);
        wg.scrollLeft = Math.max(0, col.offsetLeft - wg.querySelector('.wg-gutter').offsetWidth - col.offsetWidth);
      }
    } else {
      wg.scrollTop = prevScroll.top;
      wg.scrollLeft = prevScroll.left;
    }
    wg.addEventListener('touchmove', (e) => { if (drag?.active) e.preventDefault(); }, { passive: false });
  };

  const sessionBlock = (s, col, cols, H) => {
    const a = parseLocal(s.start), b = parseLocal(s.end);
    const top = ((a.getHours() * 60 + a.getMinutes()) / 60) * H;
    const mins = Math.max(15, Math.min(minutesBetween(a, b), 24 * 60 - (a.getHours() * 60 + a.getMinutes())));
    const height = Math.max((mins / 60) * H - 2, 20);
    const plan = s.planId ? getPlan(s.planId) : null;
    const past = b < new Date();
    const compact = height < 44;
    return `<div class="sess ${plan ? 'has-plan' : 'no-plan'} ${past ? 'past' : ''} ${compact ? 'compact' : ''}" data-id="${esc(s.id)}"
        style="top:${top}px;height:${height}px;left:calc(${(col / cols) * 100}% + 2px);width:calc(${100 / cols}% - 4px)" tabindex="0" role="button"
        aria-label="${esc(`${s.title || 'Edzés'}, ${fmtTimeRange(a, b)}${plan ? `, vázlat: ${planDisplayName(plan)}` : ', nincs vázlat'}`)}">
        <span class="sess-time">${fmtTimeRange(a, b)}</span>
        <span class="sess-title">${esc(s.title || 'Lagree óra')}</span>
        ${plan && !compact ? `<span class="sess-plan">${icon(plan.isFavorite ? 'starFill' : 'plans', 12)} ${esc(planDisplayName(plan))}</span>` : ''}
        ${!plan && !compact ? '<span class="sess-plan">Nincs vázlat</span>' : ''}
        ${s.location && height > 80 ? `<span class="sess-loc">${icon('pin', 12)} ${esc(s.location)}</span>` : ''}
        <span class="sess-resize" data-resize aria-hidden="true"></span>
      </div>`;
  };

  // Átfedő edzések egymás mellé.
  const layoutDay = (list) => {
    const out = [];
    let cluster = [];
    let clusterEnd = -1;
    const flush = () => {
      const colsEnd = [];
      const placed = cluster.map((s) => {
        const st = parseLocal(s.start).getTime();
        let c = colsEnd.findIndex((e) => e <= st);
        if (c < 0) { c = colsEnd.length; colsEnd.push(0); }
        colsEnd[c] = parseLocal(s.end).getTime();
        return { s, col: c };
      });
      placed.forEach((p) => out.push({ ...p, cols: colsEnd.length }));
      cluster = [];
    };
    for (const s of list) {
      const st = parseLocal(s.start).getTime();
      if (cluster.length && st >= clusterEnd) flush();
      cluster.push(s);
      clusterEnd = Math.max(clusterEnd, parseLocal(s.end).getTime());
    }
    if (cluster.length) flush();
    return out;
  };

  // ---------------- Heti menü ----------------
  const renderMenu = () => {
    const days = [...Array(7)].map((_, i) => addDays(weekStart, i));
    const sessions = sessionsBetween(weekStart, addDays(weekStart, 7));
    const today = new Date();
    const totalMin = sessions.reduce((a, s) => a + minutesBetween(parseLocal(s.start), parseLocal(s.end)), 0);
    const missing = sessions.filter((s) => !s.planId || !getPlan(s.planId)).length;
    body.innerHTML = `
      <div class="menu scroll-y">
        <div class="menu-summary">
          <span class="stat">${icon('calendar', 16)} <b>${sessions.length}</b> edzés</span>
          <span class="stat">${icon('clock', 16)} ${fmtDuration(totalMin * 60)}</span>
          ${missing ? `<span class="stat warn">${missing} edzéshez még nincs vázlat</span>` : sessions.length ? '<span class="stat ok">Minden edzésnek van vázlata</span>' : ''}
        </div>
        ${days.map((d, i) => {
          const list = sessions.filter((s) => sameDay(parseLocal(s.start), d));
          return `<section class="menu-day ${sameDay(d, today) ? 'today' : ''}">
            <h2><span>${DAYS_LONG[i]}</span> <span class="muted">${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}.</span>
              <button type="button" class="icon-btn small" data-add-day="${dateKey(d)}" aria-label="Edzés hozzáadása erre a napra">${icon('plus', 18)}</button></h2>
            ${list.length ? list.map(menuCard).join('') : '<p class="muted small none">Nincs edzés</p>'}
          </section>`;
        }).join('')}
      </div>`;
  };

  const menuCard = (s) => {
    const a = parseLocal(s.start), b = parseLocal(s.end);
    const plan = s.planId ? getPlan(s.planId) : null;
    return `<article class="menu-card ${plan ? 'has-plan' : 'no-plan'}" data-id="${esc(s.id)}" tabindex="0" role="button">
      <div class="mc-head">
        <span class="mc-time">${fmtTimeRange(a, b)}</span>
        <span class="mc-title">${esc(s.title || 'Lagree óra')}</span>
        ${s.location ? `<span class="muted small">${icon('pin', 13)} ${esc(s.location)}</span>` : ''}
      </div>
      ${plan
        ? `<div class="mc-plan">${icon(plan.isFavorite ? 'starFill' : 'plans', 15)} <b>${esc(planDisplayName(plan))}</b> <span class="muted">· ${plan.items.length} gyakorlat · ${fmtDuration(planTotalSec(plan))}</span></div>
           ${plan.items.length ? `<ol class="mc-items">${plan.items.map((it) => `<li><span>${esc(getExercise(it.exerciseId)?.name || it.exerciseName)}</span><span class="muted">${fmtDuration(it.durationSec)}</span></li>`).join('')}</ol>` : ''}`
        : '<div class="mc-plan muted">Még nincs betöltve óravázlat – koppints rá a betöltéshez.</div>'}
      ${s.notes ? `<p class="mc-notes">${esc(s.notes)}</p>` : ''}
    </article>`;
  };

  // ---------------- Események ----------------
  const goWeek = (d) => {
    weekStart = startOfWeek(d);
    go(`het/${dateKey(weekStart)}`, { replace: true });
    render();
  };

  root.addEventListener('click', (e) => {
    if (suppressClick) { suppressClick = false; return; }
    const t = e.target;
    if (t.closest('[data-prev]')) return goWeek(addDays(weekStart, -7));
    if (t.closest('[data-next]')) return goWeek(addDays(weekStart, 7));
    if (t.closest('[data-today]')) return goWeek(new Date());
    const m = t.closest('[data-mode]');
    if (m) { state.settings.weekMode = m.dataset.mode; commit({ silent: true }); render(); return; }
    if (t.closest('[data-print]')) { printWeek(weekStart); return; }
    if (t.closest('[data-add]')) {
      const base = sameDay(weekStart, startOfWeek(new Date())) ? new Date() : weekStart;
      const start = new Date(base.getFullYear(), base.getMonth(), base.getDate(), Math.max(new Date().getHours() + 1, 7) % 24, 0);
      openSessionEditor({ start, end: addMinutes(start, 60) });
      return;
    }
    const addDay = t.closest('[data-add-day]');
    if (addDay) {
      const d = parseLocal(addDay.dataset.addDay);
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0);
      openSessionEditor({ start, end: addMinutes(start, 60) });
      return;
    }
    const sess = t.closest('.sess, .menu-card');
    if (sess) { const s = getSession(sess.dataset.id); if (s) openSessionEditor({ session: s }); return; }
    const col = t.closest('.wg-col');
    if (col) {
      const r = col.getBoundingClientRect();
      const H = hh();
      const mins = Math.floor(((e.clientY - r.top) / H) * 2) * 30;
      const d = addDays(weekStart, Number(col.dataset.day));
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, Math.max(0, Math.min(mins, 23 * 60)));
      openSessionEditor({ start, end: addMinutes(start, 60) });
    }
  });

  root.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.sess, .menu-card')) {
      e.preventDefault();
      const s = getSession(e.target.dataset.id);
      if (s) openSessionEditor({ session: s });
    }
  });

  // ---- Edzés áthelyezése (nyomva tartás + húzás) és hosszának állítása (alsó perem) ----
  root.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.sess');
    if (!el || e.button > 0) return;
    const s = getSession(el.dataset.id);
    if (!s) return;
    const resize = !!e.target.closest('[data-resize]');
    drag = {
      el, s, resize, active: false, moved: false,
      x0: e.clientX, y0: e.clientY, id: e.pointerId,
      start: parseLocal(s.start), end: parseLocal(s.end),
      timer: null, newStart: null, newEnd: null,
    };
    const activate = () => {
      if (!drag) return;
      drag.active = true;
      el.classList.add(resize ? 'resizing' : 'lifted');
      el.setPointerCapture?.(drag.id);
    };
    if (resize || e.pointerType === 'mouse') drag.armed = true;
    else drag.timer = setTimeout(activate, 380);
    if (resize) { e.preventDefault(); activate(); }
  });

  root.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.active) {
      if (Math.abs(dx) + Math.abs(dy) > 8) {
        if (drag.armed) { drag.active = true; drag.el.classList.add('lifted'); drag.el.setPointerCapture?.(drag.id); }
        else { clearTimeout(drag.timer); drag = null; return; } // görgetés
      } else return;
    }
    e.preventDefault();
    drag.moved = true;
    const H = hh();
    const dMin = Math.round(((dy / H) * 60) / SNAP) * SNAP;
    const dur = minutesBetween(drag.start, drag.end);
    if (drag.resize) {
      const newDur = Math.max(SNAP, dur + dMin);
      const end = addMinutes(drag.start, newDur);
      if (!sameDay(end, drag.start) && !(end.getHours() === 0 && end.getMinutes() === 0)) return;
      drag.newStart = drag.start;
      drag.newEnd = end;
      drag.el.style.height = `${(newDur / 60) * H - 2}px`;
      drag.el.querySelector('.sess-time').textContent = fmtTimeRange(drag.start, end);
      return;
    }
    // melyik nap oszlopa felett vagyunk?
    const cols = [...body.querySelectorAll('.wg-col')];
    let dayIdx = cols.findIndex((c) => { const r = c.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; });
    const origIdx = Math.round((startOfDayMs(drag.start) - weekStart.getTime()) / 86400000);
    if (dayIdx < 0) dayIdx = origIdx;
    let startMin = drag.start.getHours() * 60 + drag.start.getMinutes() + dMin;
    startMin = Math.max(0, Math.min(startMin, 24 * 60 - dur));
    const day = addDays(weekStart, dayIdx);
    const ns = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, startMin);
    drag.newStart = ns;
    drag.newEnd = addMinutes(ns, dur);
    if (drag.el.parentElement !== cols[dayIdx]) cols[dayIdx].appendChild(drag.el);
    drag.el.style.top = `${(startMin / 60) * H}px`;
    drag.el.style.left = '2px';
    drag.el.style.width = 'calc(100% - 4px)';
    drag.el.querySelector('.sess-time').textContent = fmtTimeRange(ns, drag.newEnd);
  });

  const endDrag = (e) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    clearTimeout(drag.timer);
    const d = drag;
    drag = null;
    if (d.active) {
      suppressClick = true;
      setTimeout(() => (suppressClick = false), 400);
      if (d.moved && d.newStart) {
        d.s.start = toLocalISO(d.newStart);
        d.s.end = toLocalISO(d.newEnd);
        commit();
      } else render();
    }
  };
  root.addEventListener('pointerup', endDrag);
  root.addEventListener('pointercancel', endDrag);

  const onKey = (e) => {
    if (document.body.classList.contains('has-sheet') || e.target.matches('input, textarea, select')) return;
    if (e.key === 'ArrowLeft') goWeek(addDays(weekStart, -7));
    if (e.key === 'ArrowRight') goWeek(addDays(weekStart, 7));
  };
  window.addEventListener('keydown', onKey);

  nowTimer = setInterval(() => {
    const line = body.querySelector('.now-line');
    if (line) { const n = new Date(); line.style.top = `${((n.getHours() * 60 + n.getMinutes()) / 60) * hh()}px`; }
  }, 60000);

  let lastNarrow = isNarrow();
  const onResize = () => { if (isNarrow() !== lastNarrow) { lastNarrow = isNarrow(); scrolledFor = null; render(); } };
  window.addEventListener('resize', onResize);

  render();

  return {
    setParams(p) {
      if (p[0] && /^\d{4}-\d{2}-\d{2}$/.test(p[0])) { weekStart = startOfWeek(parseLocal(p[0])); render(); }
    },
    update() { if (!drag) render(); },
    destroy() {
      clearInterval(nowTimer);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    },
  };
}

const startOfDayMs = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
