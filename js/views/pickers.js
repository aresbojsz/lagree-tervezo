// Közös választók: gyakorlatválasztó (több egyszerre), vázlatválasztó, gyakorlat részletei.
import { esc, fmtDuration, searchKey } from '../util.js';
import { lib, LEVELS, levelOf, positionShort, catColor, getCategory, searchExercises, groupByCategory } from '../exercises.js';
import { state, planTotalSec, planDisplayName, createPlan, addExercisesToPlan, getPlan } from '../store.js';
import { openSheet, icon, actionMenu, toast } from '../ui.js';
import { mountAnimation } from '../anim.js';
import { muscleMapHTML } from '../muscles.js';
import { modsHTML } from '../modifications.js';
import { currentMachine, springRowHTML, springColors, machineInfoHTML } from '../machine.js';

// ---------------- Gyakorlat részletei ----------------

export function exerciseDetailHTML(ex, { compact = false } = {}) {
  if (!ex) return '<div class="empty">A gyakorlat nem található az adatbázisban.</div>';
  const cat = getCategory(ex.category);
  const lvl = levelOf(ex);
  const row = (label, val) => (val ? `<div class="kv"><div class="k">${label}</div><div class="v">${esc(val)}</div></div>` : '');
  const rowHTML = (label, html) => (html ? `<div class="kv"><div class="k">${label}</div><div class="v">${html}</div></div>` : '');
  return `
    <article class="ex-detail">
      ${compact ? '' : `<h1 class="ex-title">${esc(ex.name)}</h1>`}
      ${ex.nameHu ? `<div class="ex-hu">${esc(ex.nameHu)}</div>` : ''}
      <div class="tags">
        ${cat ? `<span class="tag" style="--tc:${catColor(cat.id)}">${esc(cat.name)}</span>` : ''}
        ${lvl ? `<span class="tag ${lvl.cls}">${lvl.label}</span>` : ''}
        ${ex.sides ? '<span class="tag tag-plain">Oldalanként</span>' : ''}
        ${ex.defaultDurationSec ? `<span class="tag tag-plain">${icon('clock', 14)} ${fmtDuration(ex.defaultDurationSec)}</span>` : ''}
      </div>
      <div class="anim-host" data-ex="${esc(ex.id)}"></div>
      ${ex.verify ? `<p class="ex-verify">⚠︎ Ellenőrizendő: ${esc(ex.verify)}</p>` : ''}
      ${ex.description ? `<p class="ex-desc">${esc(ex.description)}</p>` : ''}
      <div class="kv-list">
        ${row('Kiinduló helyzet', ex.setup)}
        ${rowHTML(`Rugó <span class="machine-tag">${esc(currentMachine().short)}</span>`, springRowHTML(ex.springs))}
        ${row('Hely a gépen', ex.position)}
        ${row('Terhelés', ex.springLoad)}
        ${row('Alcsoport', ex.subcategory)}
      </div>
      ${ex.muscles?.length ? muscleMapHTML(ex) : ''}
      ${modsHTML(ex)}
      ${ex.variations?.length ? `<h3 class="sub">Variációk</h3><ul class="bullets">${ex.variations.map((v) => `<li>${esc(v)}</li>`).join('')}</ul>` : ''}
      ${ex.aliases?.length ? `<h3 class="sub">Más néven</h3><p class="muted">${ex.aliases.map(esc).join(', ')}</p>` : ''}
    </article>`;
}

/** A részletekben lévő animáció-helyek feltöltése (a HTML beillesztése után hívandó). */
export function mountExerciseAnims(root) {
  for (const host of root.querySelectorAll('.anim-host:not(.anim)')) {
    const ex = lib.byId.get(host.dataset.ex);
    if (!ex) continue;
    try {
      mountAnimation(host, ex, { springColors: springColors(), note: `${currentMachine().short} · narancs: közeli oldal, szürke: túloldali végtag, piros: dolgozó izom` });
    } catch (e) {
      console.error(e);
      host.remove();
    }
  }
}

export function openMachineInfo() {
  const sheet = openSheet({ title: `Gép: ${currentMachine().short}`, cancelLabel: 'Bezárás' });
  sheet.body.innerHTML = machineInfoHTML();
  return sheet;
}

export function openExerciseSheet(ex, { onAdd } = {}) {
  const sheet = openSheet({
    title: ex?.name || 'Gyakorlat',
    okLabel: onAdd !== false && ex ? 'Vázlathoz' : '',
    onOk: () => {
      if (typeof onAdd === 'function') onAdd(ex);
      else setTimeout(() => addToPlanFlow([ex]), 50);
    },
  });
  sheet.body.innerHTML = exerciseDetailHTML(ex, { compact: true });
  mountExerciseAnims(sheet.body);
  return sheet;
}

/** "Hozzáadás vázlathoz": vázlat kiválasztása vagy új létrehozása. */
export async function addToPlanFlow(exercises) {
  const plan = await pickPlan({ title: 'Melyik vázlathoz?', allowNew: true, emptyText: 'Még nincs vázlatod – hozz létre egyet.' });
  if (!plan) return null;
  addExercisesToPlan(plan, exercises);
  toast(`Hozzáadva: ${planDisplayName(plan)}`);
  return plan;
}

// ---------------- Gyakorlatválasztó (több egyszerre) ----------------

/** Visszaad: Promise<Exercise[]> – a kiválasztás sorrendjében. */
export function pickExercises({ title = 'Gyakorlatok hozzáadása' } = {}) {
  return new Promise((resolve) => {
    const selected = [];
    const f = { q: '', cat: null, level: null };
    let result = [];
    const sheet = openSheet({
      title,
      wide: true,
      cancelLabel: 'Mégse',
      okLabel: 'Hozzáadás',
      okDisabled: true,
      onOk: () => { result = selected.map((id) => lib.byId.get(id)).filter(Boolean); },
      onClose: () => resolve(result),
    });
    sheet.body.classList.add('picker-body');
    sheet.body.innerHTML = `
      <div class="picker-top">
        <label class="search">${icon('search', 18)}<input type="search" placeholder="Keresés névre, izomra, variációra…" autocomplete="off" enterkeyhint="search"></label>
        <div class="chips scroll-x" data-f="cat">
          <button type="button" class="chip on" data-v="">Mind</button>
          ${lib.categories.map((c) => `<button type="button" class="chip" data-v="${esc(c.id)}" style="--tc:${catColor(c.id)}"><i class="dot"></i>${esc(shortCat(c.name))}</button>`).join('')}
        </div>
        <div class="chips scroll-x" data-f="level">
          <button type="button" class="chip on" data-v="">Minden szint</button>
          ${LEVELS.map((l) => `<button type="button" class="chip" data-v="${l.id}">${l.label}</button>`).join('')}
        </div>
      </div>
      <div class="picker-list"></div>
      <div class="picker-selected"></div>`;
    const listEl = sheet.body.querySelector('.picker-list');
    const selEl = sheet.body.querySelector('.picker-selected');
    const okBtn = sheet.el.querySelector('.sheet-ok');

    const renderSel = () => {
      okBtn.textContent = selected.length ? `Hozzáadás (${selected.length})` : 'Hozzáadás';
      sheet.setOkDisabled(!selected.length);
      selEl.innerHTML = selected.length
        ? `<div class="sel-strip">${selected.map((id, i) => `<button type="button" class="sel-pill" data-unsel="${esc(id)}"><b>${i + 1}</b> ${esc(lib.byId.get(id)?.name || id)} ${icon('close', 14)}</button>`).join('')}</div>`
        : '';
    };
    const renderList = () => {
      const list = searchExercises(f.q, { category: f.cat, level: f.level });
      if (!list.length) { listEl.innerHTML = '<div class="empty">Nincs találat.</div>'; return; }
      listEl.innerHTML = groupByCategory(list).map(({ cat, items }) => `
        <div class="group-h" style="--tc:${catColor(cat.id)}"><i class="dot"></i>${esc(cat.name)} <span class="muted">${items.length}</span></div>
        ${items.map((ex) => {
          const n = selected.indexOf(ex.id);
          const lvl = levelOf(ex);
          return `<div class="pick-row ${n >= 0 ? 'on' : ''}" data-id="${esc(ex.id)}" role="checkbox" aria-checked="${n >= 0}" tabindex="0">
            <span class="pick-check">${n >= 0 ? n + 1 : ''}</span>
            <span class="pick-main"><span class="pick-name">${esc(ex.name)}</span>
              <span class="pick-sub">${esc([ex.nameHu, positionShort(ex), ex.springs].filter(Boolean).join(' · '))}</span></span>
            ${lvl ? `<span class="lvl-dot ${lvl.cls}" title="${lvl.label}"></span>` : ''}
            <button type="button" class="icon-btn" data-info="${esc(ex.id)}" aria-label="Részletek">${icon('info', 20)}</button>
          </div>`;
        }).join('')}`).join('');
    };

    sheet.body.querySelector('input[type=search]').addEventListener('input', (e) => { f.q = e.target.value; renderList(); });
    sheet.body.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (chip) {
        const grp = chip.parentElement.dataset.f;
        chip.parentElement.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === chip));
        f[grp] = chip.dataset.v || null;
        renderList();
        return;
      }
      const info = e.target.closest('[data-info]');
      if (info) {
        const ex = lib.byId.get(info.dataset.info);
        openExerciseSheet(ex, {
          onAdd: (x) => { if (!selected.includes(x.id)) selected.push(x.id); renderList(); renderSel(); },
        });
        return;
      }
      const un = e.target.closest('[data-unsel]');
      if (un) {
        selected.splice(selected.indexOf(un.dataset.unsel), 1);
        renderList(); renderSel();
        return;
      }
      const row = e.target.closest('.pick-row');
      if (row) {
        const id = row.dataset.id;
        const i = selected.indexOf(id);
        if (i >= 0) selected.splice(i, 1); else selected.push(id);
        renderList(); renderSel();
      }
    });
    renderList();
    renderSel();
  });
}

export const shortCat = (name) => String(name).split(/[(/]/)[0].trim();

// ---------------- Vázlatválasztó ----------------

/** Visszaad: Promise<plan|null>. */
export function pickPlan({ title = 'Óravázlat betöltése', allowNew = false, currentId = null, emptyText = 'Még nincs mentett óravázlatod. Az Óravázlataim fülön hozhatsz létre.' } = {}) {
  return new Promise((resolve) => {
    let result = null;
    let q = '';
    const sheet = openSheet({ title, cancelLabel: 'Mégse', onClose: () => resolve(result) });
    sheet.body.innerHTML = `
      <label class="search">${icon('search', 18)}<input type="search" placeholder="Vázlat keresése…" autocomplete="off"></label>
      ${allowNew ? `<button type="button" class="row-btn" data-new>${icon('plus', 20)} Új óravázlat</button>` : ''}
      <div class="plan-pick-list"></div>`;
    const listEl = sheet.body.querySelector('.plan-pick-list');
    const render = () => {
      const k = searchKey(q);
      const list = [...state.plans]
        .filter((p) => !k || searchKey(p.name).includes(k))
        .sort((a, b) => (b.isFavorite - a.isFavorite) || (a.updatedAt < b.updatedAt ? 1 : -1));
      if (!state.plans.length) { listEl.innerHTML = `<div class="empty">${esc(emptyText)}</div>`; return; }
      if (!list.length) { listEl.innerHTML = '<div class="empty">Nincs találat.</div>'; return; }
      listEl.innerHTML = list.map((p) => `
        <button type="button" class="plan-pick ${p.id === currentId ? 'on' : ''}" data-id="${esc(p.id)}">
          <span class="star-mini ${p.isFavorite ? 'fav' : ''}">${icon(p.isFavorite ? 'starFill' : 'plans', 18)}</span>
          <span class="pick-main"><span class="pick-name">${esc(planDisplayName(p))}</span>
          <span class="pick-sub">${p.items.length} gyakorlat · ${fmtDuration(planTotalSec(p))}</span></span>
          ${p.id === currentId ? icon('check', 20) : ''}
        </button>`).join('');
    };
    sheet.body.querySelector('input').addEventListener('input', (e) => { q = e.target.value; render(); });
    sheet.body.addEventListener('click', (e) => {
      if (e.target.closest('[data-new]')) {
        result = createPlan('');
        sheet.close('ok');
        return;
      }
      const b = e.target.closest('.plan-pick');
      if (b) { result = getPlan(b.dataset.id); sheet.close('ok'); }
    });
    render();
  });
}

export { actionMenu };
