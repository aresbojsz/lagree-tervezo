// Gyakorlatok fül: kereshető, szűrhető könyvtár, részletek, hozzáadás vázlathoz.
import { esc } from '../util.js';
import { lib, LEVELS, levelOf, positionShort, catColor, getExercise, searchExercises, groupByCategory } from '../exercises.js';
import { icon } from '../ui.js';
import { exerciseDetailHTML, addToPlanFlow, shortCat, mountExerciseAnims, openMachineInfo } from './pickers.js';
import { currentMachine } from '../machine.js';

const f = { q: '', cat: null, level: null, pos: null }; // a szűrők megmaradnak fülváltáskor

export function mount(root, params) {
  let selectedId = params[0] || null;
  root.innerHTML = `
    <div class="split">
      <section class="pane pane-list">
        <header class="pane-head">
          <h1>Gyakorlatok <span class="count"></span></h1>
          <button type="button" class="machine-btn" data-machine>${icon('info', 16)} ${esc(currentMachine().short)}</button>
        </header>
        <div class="filters">
          <label class="search">${icon('search', 18)}<input type="search" placeholder="Keresés névre, magyar névre, izomra…" value="${esc(f.q)}" autocomplete="off" enterkeyhint="search"></label>
          <div class="chips scroll-x" data-f="cat">
            <button type="button" class="chip" data-v="">Mind</button>
            ${lib.categories.map((c) => `<button type="button" class="chip" data-v="${esc(c.id)}" style="--tc:${catColor(c.id)}"><i class="dot"></i>${esc(shortCat(c.name))}</button>`).join('')}
          </div>
          <div class="chips scroll-x">
            <span class="chips-label">Szint</span>
            <span data-f="level" class="chip-group">
              <button type="button" class="chip" data-v="">Mind</button>
              ${LEVELS.map((l) => `<button type="button" class="chip" data-v="${l.id}"><i class="lvl-dot ${l.cls}"></i>${l.label}</button>`).join('')}
            </span>
            <span class="chips-label">Gépen</span>
            <span data-f="pos" class="chip-group">
              <button type="button" class="chip" data-v="">Mind</button>
              ${lib.positions.map((p) => `<button type="button" class="chip" data-v="${esc(p)}">${esc(p)}</button>`).join('')}
            </span>
          </div>
        </div>
        <div class="list scroll-y" id="ex-list"></div>
      </section>
      <section class="pane pane-detail scroll-y" id="ex-detail"></section>
    </div>`;

  const listEl = root.querySelector('#ex-list');
  const detailEl = root.querySelector('#ex-detail');
  const countEl = root.querySelector('.count');

  const syncChips = () => {
    root.querySelectorAll('[data-f]').forEach((g) => {
      const v = f[g.dataset.f] || '';
      g.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c.dataset.v === v));
    });
  };

  const renderList = () => {
    if (lib.loadError) { listEl.innerHTML = `<div class="empty">${esc(lib.loadError)}</div>`; return; }
    const list = searchExercises(f.q, { category: f.cat, level: f.level, position: f.pos });
    countEl.textContent = list.length === lib.exercises.length ? `(${list.length})` : `(${list.length} / ${lib.exercises.length})`;
    if (!list.length) { listEl.innerHTML = '<div class="empty">Nincs a szűrésnek megfelelő gyakorlat.</div>'; return; }
    listEl.innerHTML = groupByCategory(list).map(({ cat, items }) => `
      <div class="group-h sticky" style="--tc:${catColor(cat.id)}"><i class="dot"></i>${esc(cat.name)} <span class="muted">${items.length}</span></div>
      ${f.cat === cat.id && cat.description ? `<p class="group-desc">${esc(cat.description)}</p>` : ''}
      ${items.map((ex) => {
        const lvl = levelOf(ex);
        return `<a class="ex-row ${ex.id === selectedId ? 'on' : ''}" href="#/gyakorlatok/${encodeURIComponent(ex.id)}" data-id="${esc(ex.id)}">
          <span class="pick-main"><span class="pick-name">${esc(ex.name)}</span>
          <span class="pick-sub">${esc([ex.nameHu, positionShort(ex)].filter(Boolean).join(' · '))}</span></span>
          ${lvl ? `<span class="lvl-badge ${lvl.cls}">${lvl.label}</span>` : ''}
          <span class="chev">${icon('right', 18)}</span>
        </a>`;
      }).join('')}`).join('');
  };

  const renderDetail = () => {
    root.querySelector('.split').classList.toggle('show-detail', !!selectedId);
    if (!selectedId) {
      detailEl.innerHTML = `<div class="placeholder">${icon('library', 48)}<p>Válassz egy gyakorlatot a listából.</p>
        <p class="muted small">${lib.exercises.length} Lagree gyakorlat, ${lib.categories.length} kategóriában. A keresés ékezet nélkül is működik.</p></div>`;
      return;
    }
    const ex = getExercise(selectedId);
    detailEl.innerHTML = `
      <div class="detail-bar">
        <a class="btn-text back" href="#/gyakorlatok">${icon('left', 20)} Gyakorlatok</a>
        <button type="button" class="btn btn-primary" data-add ${ex ? '' : 'disabled'}>${icon('plus', 18)} Hozzáadás vázlathoz</button>
      </div>
      ${exerciseDetailHTML(ex)}`;
    mountExerciseAnims(detailEl);
  };

  root.querySelector('input[type=search]').addEventListener('input', (e) => { f.q = e.target.value; renderList(); });
  root.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (chip) {
      const g = chip.closest('[data-f]');
      f[g.dataset.f] = chip.dataset.v || null;
      syncChips();
      renderList();
      listEl.scrollTop = 0;
      return;
    }
    if (e.target.closest('[data-add]')) addToPlanFlow([getExercise(selectedId)]);
    if (e.target.closest('[data-machine]')) openMachineInfo();
  });

  syncChips();
  renderList();
  renderDetail();

  return {
    setParams(p) {
      selectedId = p[0] || null;
      listEl.querySelectorAll('.ex-row').forEach((r) => r.classList.toggle('on', r.dataset.id === selectedId));
      renderDetail();
      detailEl.scrollTop = 0;
    },
  };
}
