// Óravázlat szerkesztő: név, gyakorlatok sorrendje és ideje, jegyzetek (gépelt és kézírásos).
import { esc, fmtDuration, fmtClock, clamp, parseLocal, fmtShortDate, fmtTimeRange } from '../util.js';
import { commit, touchPlan, planTotalSec, sessionsForPlan, addExercisesToPlan } from '../store.js';
import { getExercise, getCategory, catColor, levelOf } from '../exercises.js';
import { icon, confirmDialog } from '../ui.js';
import { mountInkPad } from '../ink.js';
import { pickExercises, openExerciseSheet, shortCat } from './pickers.js';
import { printPlan } from '../print.js';

const STEP = 15;

export function mountPlanEditor(parent, plan, { onMore } = {}) {
  parent.innerHTML = '';
  const host = document.createElement('div');
  host.className = 'editor-host';
  parent.appendChild(host);
  host.innerHTML = `
    <div class="editor scroll-y">
      <div class="detail-bar sticky-bar">
        <a class="btn-text back" href="#/vazlatok">${icon('left', 20)} Vázlatok</a>
        <span class="bar-spacer"></span>
        <button type="button" class="icon-btn star-btn" data-star aria-label="Kedvenc">${icon('star', 24)}</button>
        <button type="button" class="icon-btn" data-print aria-label="Nyomtatás">${icon('print', 22)}</button>
        <button type="button" class="icon-btn" data-more aria-label="Továbbiak">${icon('more', 22)}</button>
      </div>
      <div class="editor-inner">
        <input class="plan-name" type="text" placeholder="Vázlat neve (pl. Kezdő has + far 50')" value="${esc(plan.name)}" autocomplete="off" enterkeyhint="done">
        <div class="plan-stats"></div>
        <div class="cat-breakdown"></div>

        <div class="section-h"><h2>Gyakorlatok</h2>
          <button type="button" class="btn btn-primary" data-add>${icon('plus', 18)} Gyakorlat hozzáadása</button></div>
        <ol class="items"></ol>

        <div class="section-h"><h2>Jegyzet</h2></div>
        <textarea class="textarea plan-notes" rows="3" placeholder="Bemelegítés, zene, rugóváltások, emlékeztetők… (iPaden Apple Pencillel is írhatsz bele)">${esc(plan.notes)}</textarea>

        <div class="section-h"><h2>Kézírásos jegyzet</h2><span class="muted small">Apple Pencil, egér vagy ujj</span></div>
        <div class="plan-ink"></div>

        <div class="section-h"><h2>Beosztva a naptárban</h2></div>
        <div class="plan-sessions"></div>
      </div>
    </div>`;

  const scroller = host.querySelector('.editor');
  const itemsEl = host.querySelector('.items');
  const statsEl = host.querySelector('.plan-stats');
  const breakdownEl = host.querySelector('.cat-breakdown');

  const changed = () => { touchPlan(plan); commit(); };

  const refreshHeader = () => {
    const b = host.querySelector('[data-star]');
    b.classList.toggle('fav', plan.isFavorite);
    b.innerHTML = icon(plan.isFavorite ? 'starFill' : 'star', 24);
    b.setAttribute('aria-label', plan.isFavorite ? 'Kedvenc – eltávolítás' : 'Kedvencnek jelölés');
  };

  const renderStats = () => {
    const total = planTotalSec(plan);
    const n = sessionsForPlan(plan.id).length;
    statsEl.innerHTML = `
      <span class="stat">${icon('clock', 16)} <b>${fmtDuration(total)}</b></span>
      <span class="stat">${icon('list', 16)} ${plan.items.length} gyakorlat</span>
      ${n ? `<span class="stat">${icon('calendar', 16)} ${n} edzésben</span>` : ''}`;
    const byCat = new Map();
    plan.items.forEach((it) => {
      const c = getExercise(it.exerciseId)?.category || '?';
      byCat.set(c, (byCat.get(c) || 0) + it.durationSec);
    });
    breakdownEl.innerHTML = total
      ? `<div class="bar">${[...byCat].map(([c, s]) => `<i style="flex:${s};background:${catColor(c)}" title="${esc(getCategory(c)?.name || 'Egyéb')}"></i>`).join('')}</div>
         <div class="legend">${[...byCat].sort((a, b) => b[1] - a[1]).map(([c, s]) => `<span><i class="dot" style="--tc:${catColor(c)}"></i>${esc(shortCat(getCategory(c)?.name || 'Egyéb'))} ${Math.round((s / total) * 100)}%</span>`).join('')}</div>`
      : '';
    // kezdési időpontok frissítése
    let acc = 0;
    itemsEl.querySelectorAll('.item').forEach((li, i) => {
      const it = plan.items[i];
      if (!it) return;
      li.querySelector('.item-at').textContent = fmtClock(acc);
      li.querySelector('.dur').textContent = fmtClock(it.durationSec);
      acc += it.durationSec;
    });
  };

  const renderItems = () => {
    if (!plan.items.length) {
      itemsEl.innerHTML = `<li class="empty items-empty">Még üres a vázlat. Adj hozzá gyakorlatokat a beépített Lagree könyvtárból.</li>`;
      renderStats();
      return;
    }
    itemsEl.innerHTML = plan.items.map((it, i) => {
      const ex = getExercise(it.exerciseId);
      const lvl = levelOf(ex);
      const sub = [ex?.nameHu, ex?.springs].filter(Boolean).join(' · ');
      return `<li class="item" data-id="${esc(it.id)}" style="--tc:${catColor(ex?.category)}">
        <span class="grip" data-grip aria-label="Áthelyezés">${icon('grip', 20)}</span>
        <span class="num">${i + 1}<small class="item-at"></small></span>
        <div class="item-main">
          <button type="button" class="item-name" data-ex="${esc(it.exerciseId)}">${esc(ex?.name || it.exerciseName || 'Ismeretlen gyakorlat')}${lvl ? ` <i class="lvl-dot ${lvl.cls}"></i>` : ''}${ex?.sides ? ' <span class="badge-sides">oldalanként</span>' : ''}
            ${sub ? `<small>${esc(sub)}</small>` : ''}</button>
          <input class="item-note" type="text" placeholder="Megjegyzés (rugó, tempó, variáció…)" value="${esc(it.notes)}" data-note autocomplete="off">
        </div>
        <div class="stepper">
          <button type="button" data-dec aria-label="15 mp-cel kevesebb">${icon('minus', 18)}</button>
          <span class="dur"></span>
          <button type="button" data-inc aria-label="15 mp-cel több">${icon('plus', 18)}</button>
        </div>
        <button type="button" class="icon-btn danger-hover" data-remove aria-label="Eltávolítás">${icon('close', 20)}</button>
      </li>`;
    }).join('');
    renderStats();
  };

  const renderSessions = () => {
    const list = sessionsForPlan(plan.id);
    const el = host.querySelector('.plan-sessions');
    if (!list.length) {
      el.innerHTML = '<p class="muted">Még nincs edzéshez rendelve. A Heti nézetben egy edzésre koppintva töltheted be.</p>';
      return;
    }
    const now = new Date();
    el.innerHTML = `<div class="sess-chips">${list.map((s) => {
      const a = parseLocal(s.start), b = parseLocal(s.end);
      return `<a class="sess-chip ${b < now ? 'past' : ''}" href="#/het/${s.start.slice(0, 10)}">${icon('calendar', 14)} ${fmtShortDate(a)}, ${fmtTimeRange(a, b)}${s.title ? ` · ${esc(s.title)}` : ''}</a>`;
    }).join('')}</div>`;
  };

  // ---- események ----
  host.querySelector('.plan-name').addEventListener('input', (e) => { plan.name = e.target.value; changed(); });
  host.querySelector('.plan-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  host.querySelector('.plan-notes').addEventListener('input', (e) => { plan.notes = e.target.value; changed(); autoGrow(e.target); });
  autoGrow(host.querySelector('.plan-notes'));

  itemsEl.addEventListener('input', (e) => {
    if (!e.target.matches('[data-note]')) return;
    const it = plan.items.find((x) => x.id === e.target.closest('.item').dataset.id);
    if (it) { it.notes = e.target.value; changed(); }
  });

  host.addEventListener('click', async (e) => {
    const t = e.target;
    if (t.closest('[data-add]')) {
      const list = await pickExercises();
      if (list.length) {
        addExercisesToPlan(plan, list);
        renderItems();
        requestAnimationFrame(() => itemsEl.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
      }
      return;
    }
    if (t.closest('[data-star]')) { plan.isFavorite = !plan.isFavorite; changed(); refreshHeader(); return; }
    if (t.closest('[data-print]')) { printPlan(plan); return; }
    if (t.closest('[data-more]')) { onMore?.(); return; }
    const li = t.closest('.item');
    if (!li) return;
    const idx = plan.items.findIndex((x) => x.id === li.dataset.id);
    const it = plan.items[idx];
    if (!it) return;
    if (t.closest('[data-inc]') || t.closest('[data-dec]')) {
      const d = t.closest('[data-inc]') ? STEP : -STEP;
      it.durationSec = clamp(it.durationSec + d, STEP, 20 * 60);
      changed();
      renderStats();
      return;
    }
    if (t.closest('[data-remove]')) {
      const name = getExercise(it.exerciseId)?.name || it.exerciseName;
      if (it.notes && !(await confirmDialog({ title: `Eltávolítod: ${name}?`, message: 'A megjegyzése is törlődik.', okLabel: 'Eltávolítás', danger: true }))) return;
      plan.items.splice(idx, 1);
      changed();
      renderItems();
      return;
    }
    const exBtn = t.closest('[data-ex]');
    if (exBtn) openExerciseSheet(getExercise(exBtn.dataset.ex), { onAdd: false });
  });

  // ---- sorrend átrendezése húzással (fogantyú) ----
  itemsEl.addEventListener('pointerdown', (e) => {
    const grip = e.target.closest('[data-grip]');
    if (!grip || e.button > 0) return;
    e.preventDefault();
    const li = grip.closest('.item');
    const rows = [...itemsEl.querySelectorAll('.item')];
    const from = rows.indexOf(li);
    const rects = rows.map((r) => r.getBoundingClientRect());
    const h = rects[from].height + 8;
    const startY = e.clientY;
    const startScroll = scroller.scrollTop;
    let to = from;
    let lastY = e.clientY;
    let raf = null;
    li.classList.add('dragging');
    itemsEl.classList.add('reordering');
    grip.setPointerCapture?.(e.pointerId);

    const layout = () => {
      const dy = lastY - startY + (scroller.scrollTop - startScroll);
      li.style.transform = `translateY(${dy}px)`;
      const center = rects[from].top + rects[from].height / 2 + dy;
      to = from;
      rects.forEach((r, i) => {
        const c = r.top + r.height / 2;
        if (i < from && center < c) to = Math.min(to, i);
        if (i > from && center > c) to = Math.max(to, i);
      });
      rows.forEach((r, i) => {
        if (r === li) return;
        let shift = 0;
        if (from < to && i > from && i <= to) shift = -h;
        if (from > to && i >= to && i < from) shift = h;
        r.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };
    const autoScroll = () => {
      const sr = scroller.getBoundingClientRect();
      const edge = 70;
      let v = 0;
      if (lastY < sr.top + edge) v = -Math.ceil((sr.top + edge - lastY) / 6);
      else if (lastY > sr.bottom - edge) v = Math.ceil((lastY - (sr.bottom - edge)) / 6);
      if (v) { scroller.scrollTop += v; layout(); }
      raf = requestAnimationFrame(autoScroll);
    };
    raf = requestAnimationFrame(autoScroll);
    const move = (ev) => { lastY = ev.clientY; layout(); };
    const up = () => {
      cancelAnimationFrame(raf);
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', up);
      grip.removeEventListener('pointercancel', up);
      rows.forEach((r) => (r.style.transform = ''));
      li.classList.remove('dragging');
      itemsEl.classList.remove('reordering');
      if (to !== from) {
        const [moved] = plan.items.splice(from, 1);
        plan.items.splice(to, 0, moved);
        changed();
      }
      renderItems();
    };
    grip.addEventListener('pointermove', move);
    grip.addEventListener('pointerup', up);
    grip.addEventListener('pointercancel', up);
  });

  const ink = mountInkPad(host.querySelector('.plan-ink'), {
    value: plan.ink,
    onChange: (v) => { plan.ink = v; changed(); },
    placeholder: 'Írj ide Apple Pencillel: óra íve, rugóváltások, ötletek…',
  });

  refreshHeader();
  renderItems();
  renderSessions();

  return {
    refreshHeader,
    destroy() { ink.destroy(); },
  };
}

export function autoGrow(el) {
  el.style.height = 'auto';
  el.style.height = `${Math.max(el.scrollHeight + 2, 80)}px`;
}
