// Óravázlataim fül: lista (kedvencek, keresés, rendezés) + szerkesztő.
import { esc, fmtDuration, fmtRelative, searchKey, parseLocal, fmtDateTimeShort } from '../util.js';
import { state, commit, createPlan, getPlan, planTotalSec, planDisplayName, duplicatePlan, deletePlan, sessionsForPlan } from '../store.js';
import { icon, actionMenu, confirmDialog, toast } from '../ui.js';
import { catColor, getExercise } from '../exercises.js';
import { mountPlanEditor } from './plan-editor.js';
import { printPlan } from '../print.js';

const view = { q: '', favOnly: false, sort: 'updated' };
const SORTS = [
  { id: 'updated', label: 'Legutóbb módosított' },
  { id: 'name', label: 'Név szerint' },
  { id: 'duration', label: 'Időtartam szerint' },
  { id: 'created', label: 'Létrehozás szerint' },
];

export function mount(root, params) {
  let selectedId = params[0] || null;
  let editor = null;

  root.innerHTML = `
    <div class="split split-plans">
      <section class="pane pane-list">
        <header class="pane-head">
          <h1>Óravázlataim</h1>
          <button type="button" class="btn btn-primary" data-new>${icon('plus', 18)} Új vázlat</button>
        </header>
        <div class="filters">
          <label class="search">${icon('search', 18)}<input type="search" placeholder="Keresés a vázlatok között…" value="${esc(view.q)}" autocomplete="off"></label>
          <div class="row-gap">
            <div class="segmented" role="tablist">
              <button type="button" data-fav="0">Összes</button>
              <button type="button" data-fav="1">${icon('starFill', 15)} Kedvencek</button>
            </div>
            <select class="select" data-sort aria-label="Rendezés">
              ${SORTS.map((s) => `<option value="${s.id}">${s.label}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="list scroll-y" id="plan-list"></div>
      </section>
      <section class="pane pane-detail" id="plan-detail"></section>
    </div>`;

  const listEl = root.querySelector('#plan-list');
  const detailEl = root.querySelector('#plan-detail');
  root.querySelector('[data-sort]').value = view.sort;

  const sorted = () => {
    const k = searchKey(view.q);
    let list = state.plans.filter((p) => (!view.favOnly || p.isFavorite) && (!k || searchKey(p.name + ' ' + p.notes).includes(k)));
    const by = {
      updated: (a, b) => (a.updatedAt < b.updatedAt ? 1 : -1),
      created: (a, b) => (a.createdAt < b.createdAt ? 1 : -1),
      name: (a, b) => planDisplayName(a).localeCompare(planDisplayName(b), 'hu'),
      duration: (a, b) => planTotalSec(b) - planTotalSec(a),
    }[view.sort];
    return list.sort(by);
  };

  const renderList = () => {
    root.querySelectorAll('[data-fav]').forEach((b) => b.classList.toggle('on', (b.dataset.fav === '1') === view.favOnly));
    const list = sorted();
    if (!state.plans.length) {
      listEl.innerHTML = `<div class="empty big">${icon('plans', 44)}<p>Még nincs óravázlatod.</p><button type="button" class="btn btn-primary" data-new>${icon('plus', 18)} Első vázlat létrehozása</button></div>`;
      return;
    }
    if (!list.length) {
      listEl.innerHTML = `<div class="empty">${view.favOnly ? 'Nincs kedvenc vázlat. A csillaggal jelölheted meg a legjobbakat.' : 'Nincs találat.'}</div>`;
      return;
    }
    const now = new Date();
    listEl.innerHTML = list.map((p) => {
      const total = planTotalSec(p);
      const next = sessionsForPlan(p.id).find((s) => parseLocal(s.end) >= now);
      // mini megoszlás-sáv kategóriánként
      const byCat = new Map();
      p.items.forEach((it) => {
        const c = getExercise(it.exerciseId)?.category || 'x';
        byCat.set(c, (byCat.get(c) || 0) + it.durationSec);
      });
      const bar = total ? [...byCat].map(([c, s]) => `<i style="flex:${s};background:${catColor(c)}"></i>`).join('') : '';
      return `
      <div class="plan-row ${p.id === selectedId ? 'on' : ''}" data-id="${esc(p.id)}">
        <button type="button" class="star-btn ${p.isFavorite ? 'fav' : ''}" data-star="${esc(p.id)}" aria-label="${p.isFavorite ? 'Kedvenc – eltávolítás' : 'Kedvencnek jelölés'}">${icon(p.isFavorite ? 'starFill' : 'star', 24)}</button>
        <a class="plan-main" href="#/vazlatok/${encodeURIComponent(p.id)}">
          <span class="pick-name">${esc(planDisplayName(p))}</span>
          <span class="pick-sub">${p.items.length} gyakorlat · ${fmtDuration(total)} · ${fmtRelative(p.updatedAt)}</span>
          ${next ? `<span class="pick-sub next">${icon('calendar', 13)} Következő: ${fmtDateTimeShort(parseLocal(next.start))}</span>` : ''}
          ${bar ? `<span class="mini-bar">${bar}</span>` : ''}
        </a>
        <button type="button" class="icon-btn" data-more="${esc(p.id)}" aria-label="Továbbiak">${icon('more', 22)}</button>
      </div>`;
    }).join('');
  };

  const showDetail = () => {
    root.querySelector('.split').classList.toggle('show-detail', !!selectedId);
    editor?.destroy();
    editor = null;
    const plan = selectedId ? getPlan(selectedId) : null;
    if (!plan) {
      detailEl.innerHTML = `<div class="placeholder">${icon('plans', 48)}<p>${selectedId ? 'Ez a vázlat már nem létezik.' : 'Válassz egy vázlatot, vagy hozz létre újat.'}</p>
        <button type="button" class="btn btn-primary" data-new>${icon('plus', 18)} Új vázlat</button></div>`;
      return;
    }
    editor = mountPlanEditor(detailEl, plan, { onMore: () => moreMenu(plan) });
  };

  const moreMenu = async (plan) => {
    const choice = await actionMenu({
      title: planDisplayName(plan),
      items: [
        { id: 'fav', label: plan.isFavorite ? 'Eltávolítás a kedvencek közül' : 'Kedvencnek jelölés', icon: icon(plan.isFavorite ? 'star' : 'starFill', 20) },
        { id: 'dup', label: 'Másolat készítése', icon: icon('copy', 20) },
        { id: 'print', label: 'Nyomtatás / PDF', icon: icon('print', 20) },
        { id: 'del', label: 'Törlés', icon: icon('trash', 20), danger: true },
      ],
    });
    if (choice === 'fav') { plan.isFavorite = !plan.isFavorite; commit(); editor?.refreshHeader?.(); }
    if (choice === 'dup') { const c = duplicatePlan(plan); toast('Másolat elkészült'); location.hash = `#/vazlatok/${encodeURIComponent(c.id)}`; }
    if (choice === 'print') printPlan(plan);
    if (choice === 'del') {
      const used = sessionsForPlan(plan.id).length;
      const ok = await confirmDialog({
        title: `Törlöd: „${planDisplayName(plan)}”?`,
        message: used ? `${used} beosztott edzésben szerepel; az edzések megmaradnak, csak vázlat nélkül.` : 'Ez nem vonható vissza.',
        okLabel: 'Törlés',
        danger: true,
      });
      if (ok) {
        deletePlan(plan);
        toast('Vázlat törölve');
        if (selectedId === plan.id) location.hash = '#/vazlatok';
      }
    }
  };

  root.querySelector('input[type=search]').addEventListener('input', (e) => { view.q = e.target.value; renderList(); });
  root.querySelector('[data-sort]').addEventListener('change', (e) => { view.sort = e.target.value; renderList(); });
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-new]')) {
      const p = createPlan('');
      location.hash = `#/vazlatok/${encodeURIComponent(p.id)}`;
      setTimeout(() => detailEl.querySelector('.plan-name')?.focus(), 80);
      return;
    }
    const fav = e.target.closest('[data-fav]');
    if (fav) { view.favOnly = fav.dataset.fav === '1'; renderList(); return; }
    const star = e.target.closest('[data-star]');
    if (star) {
      const p = getPlan(star.dataset.star);
      p.isFavorite = !p.isFavorite;
      commit();
      if (p.id === selectedId) editor?.refreshHeader?.();
      return;
    }
    const more = e.target.closest('[data-more]');
    if (more) moreMenu(getPlan(more.dataset.more));
  });

  renderList();
  showDetail();

  return {
    setParams(p) {
      const id = p[0] || null;
      if (id === selectedId && editor) return;
      selectedId = id;
      renderList();
      showDetail();
    },
    update() {
      renderList();
      if (selectedId && !getPlan(selectedId)) showDetail();
    },
    destroy() { editor?.destroy(); },
  };
}
