// Edzés felvétele / szerkesztése: időpont, óravázlat betöltése, ismétlés, jegyzetek.
import { esc, parseLocal, toLocalISO, dateKey, addDays, addMinutes, minutesBetween, fmtLongDate, fmtTimeRange, fmtDuration, fmtTime } from '../util.js';
import { state, commit, createSession, deleteSession, getPlan, planTotalSec, planDisplayName } from '../store.js';
import { getExercise } from '../exercises.js';
import { openSheet, icon, confirmDialog, toast } from '../ui.js';
import { mountInkPad } from '../ink.js';
import { pickPlan } from './pickers.js';
import { autoGrow } from './plan-editor.js';
import { go } from '../router.js';

const QUICK = [45, 50, 55, 60, 90];

/** opts: { session } meglévőhöz, vagy { start: Date, end: Date } újhoz. */
export function openSessionEditor(opts) {
  const existing = opts.session || null;
  const d = existing
    ? { ...existing }
    : { title: 'Lagree óra', location: lastLocation(), notes: '', ink: null, planId: null, start: toLocalISO(opts.start), end: toLocalISO(opts.end) };
  let repeat = 0;
  let ink = null;

  const sheet = openSheet({
    title: existing ? 'Edzés szerkesztése' : 'Új edzés',
    cancelLabel: 'Mégse',
    okLabel: 'Mentés',
    modal: true,
    onOk: () => save(),
    onClose: () => ink?.destroy(),
  });

  const dateOf = (iso) => iso.slice(0, 10);
  const timeOf = (iso) => iso.slice(11, 16);

  sheet.body.innerHTML = `
    <div class="form">
      <div class="field-group">
        <label class="field"><span>Megnevezés</span><input type="text" data-k="title" value="${esc(d.title)}" placeholder="pl. Reggeli Lagree" autocomplete="off"></label>
        <label class="field"><span>Helyszín / terem</span><input type="text" data-k="location" value="${esc(d.location)}" placeholder="nem kötelező" autocomplete="off"></label>
      </div>

      <h3 class="form-h">Időpont</h3>
      <div class="field-group">
        <label class="field"><span>Nap</span><input type="date" data-k="date" value="${dateOf(d.start)}" required></label>
        <div class="field-row">
          <label class="field"><span>Kezdés</span><input type="time" data-k="startTime" value="${timeOf(d.start)}" step="300" required></label>
          <label class="field"><span>Vége</span><input type="time" data-k="endTime" value="${timeOf(d.end)}" step="300" required></label>
        </div>
        <div class="quick">${QUICK.map((m) => `<button type="button" class="chip" data-quick="${m}">${m} perc</button>`).join('')}</div>
        <p class="hint time-hint"></p>
      </div>

      <h3 class="form-h">Óravázlat</h3>
      <div class="field-group plan-box"></div>
      <p class="hint plan-hint"></p>

      ${existing ? '' : `
      <h3 class="form-h">Ismétlés</h3>
      <div class="field-group">
        <div class="repeat-row">
          <span class="repeat-label"></span>
          <div class="stepper">
            <button type="button" data-rep="-1" aria-label="Kevesebb hét">${icon('minus', 18)}</button>
            <span class="dur rep-val">0</span>
            <button type="button" data-rep="1" aria-label="Több hét">${icon('plus', 18)}</button>
          </div>
        </div>
      </div>
      <p class="hint">Ugyanerre a napra és időpontra a következő hetekre is létrehozza az edzést, ugyanazzal a vázlattal (legfeljebb 26 hét).</p>`}

      <h3 class="form-h">Jegyzet</h3>
      <textarea class="textarea" data-k="notes" rows="2" placeholder="Létszám, zene, emlékeztető… (Apple Pencillel is írhatsz bele)">${esc(d.notes)}</textarea>
      <h3 class="form-h">Kézírásos jegyzet</h3>
      <div class="sess-ink"></div>

      ${existing ? `
      <div class="field-group actions-list">
        <button type="button" class="row-btn" data-copy-next>${icon('next', 20)} Másolás a következő hétre</button>
        <button type="button" class="row-btn danger" data-delete>${icon('trash', 20)} Edzés törlése</button>
      </div>` : ''}
    </div>`;

  const q = (sel) => sheet.body.querySelector(sel);
  const val = (k) => q(`[data-k="${k}"]`).value;

  const times = () => {
    const date = val('date');
    const st = val('startTime');
    const et = val('endTime');
    if (!date || !st || !et) return null;
    const start = parseLocal(`${date}T${st}`);
    let end = parseLocal(`${date}T${et}`);
    if (et === '00:00') end = addDays(end, 1); // éjfélig tart
    return { start, end };
  };

  const refresh = () => {
    const t = times();
    const ok = t && t.end > t.start;
    sheet.setOkDisabled(!ok);
    const mins = ok ? minutesBetween(t.start, t.end) : 0;
    q('.time-hint').textContent = !t ? 'Add meg a napot és az időpontot.' : ok ? `${fmtLongDate(t.start)}, ${fmtTimeRange(t.start, t.end)} · ${mins} perc` : 'A befejezésnek a kezdés után kell lennie (ugyanazon a napon).';
    q('.time-hint').classList.toggle('error', !!t && !ok);
    sheet.body.querySelectorAll('[data-quick]').forEach((b) => b.classList.toggle('on', ok && Number(b.dataset.quick) === mins));

    const plan = d.planId ? getPlan(d.planId) : null;
    // A vázlatdobozt csak akkor rajzoljuk újra, ha a vázlat változott (különben elveszne a koppintás).
    if (q('.plan-box').dataset.plan !== (d.planId || '')) {
      q('.plan-box').dataset.plan = d.planId || '';
      q('.plan-box').innerHTML = plan
      ? `<div class="plan-loaded">
          <div class="pl-head">${icon(plan.isFavorite ? 'starFill' : 'plans', 20)}
            <div><b>${esc(planDisplayName(plan))}</b><div class="muted small">${plan.items.length} gyakorlat · ${fmtDuration(planTotalSec(plan))}</div></div></div>
          ${plan.items.length ? `<ol class="mc-items">${plan.items.slice(0, 40).map((it) => `<li><span>${esc(getExercise(it.exerciseId)?.name || it.exerciseName)}</span><span class="muted">${fmtDuration(it.durationSec)}</span></li>`).join('')}</ol>` : ''}
          <div class="pl-actions">
            <button type="button" class="btn btn-small" data-pick>${icon('load', 16)} Másik vázlat</button>
            <button type="button" class="btn btn-small" data-open>${icon('eye', 16)} Megnyitás</button>
            <button type="button" class="btn btn-small btn-ghost-danger" data-unload>${icon('close', 16)} Eltávolítás</button>
          </div>
        </div>`
      : `<button type="button" class="row-btn accent" data-pick>${icon('load', 20)} Óravázlat betöltése</button>`;
    }
    const hint = q('.plan-hint');
    hint.classList.remove('warn');
    if (plan && ok) {
      const pm = Math.round(planTotalSec(plan) / 60);
      if (pm > mins) { hint.textContent = `A vázlat ${pm} perces, hosszabb, mint az edzés (${mins} perc).`; hint.classList.add('warn'); }
      else hint.textContent = `${mins - pm} perc marad bemelegítésre, átállásra, nyújtásra.`;
    } else hint.textContent = plan ? '' : 'A mentett óravázlataid közül tölthetsz be egyet (a kedvencek elöl).';

    if (!existing) {
      q('.rep-val').textContent = repeat;
      q('.repeat-label').textContent = repeat === 0 ? 'Nem ismétlődik' : `Még ${repeat} héten át, hetente`;
    }
  };

  const save = () => {
    const t = times();
    if (!t || t.end <= t.start) return false;
    const data = {
      title: val('title').trim(),
      location: val('location').trim(),
      notes: val('notes'),
      ink: ink?.value ? JSON.parse(JSON.stringify(ink.value)) : null,
      planId: d.planId && getPlan(d.planId) ? d.planId : null,
      start: toLocalISO(t.start),
      end: toLocalISO(t.end),
    };
    if (existing) {
      Object.assign(existing, data);
      commit();
      toast('Edzés mentve');
    } else {
      for (let w = 0; w <= repeat; w++) {
        createSession({ ...data, start: toLocalISO(addDays(t.start, 7 * w)), end: toLocalISO(addDays(t.end, 7 * w)) });
      }
      toast(repeat ? `${repeat + 1} edzés létrehozva` : 'Edzés létrehozva');
    }
    return true;
  };

  sheet.body.addEventListener('input', (e) => {
    if (e.target.matches('textarea')) autoGrow(e.target);
    refresh();
  });
  sheet.body.addEventListener('change', refresh);
  sheet.body.addEventListener('click', async (e) => {
    const t = e.target;
    const qb = t.closest('[data-quick]');
    if (qb) {
      const tt = times();
      if (!tt) return;
      const end = addMinutes(tt.start, Number(qb.dataset.quick));
      q('[data-k="endTime"]').value = fmtTime(end);
      if (dateKey(end) !== dateKey(tt.start) && fmtTime(end) !== '00:00') toast('Az edzés nem nyúlhat át a következő napra.');
      refresh();
      return;
    }
    if (t.closest('[data-pick]')) {
      const p = await pickPlan({ currentId: d.planId });
      if (p) { d.planId = p.id; refresh(); }
      return;
    }
    if (t.closest('[data-unload]')) { d.planId = null; refresh(); return; }
    if (t.closest('[data-open]')) {
      if (save() !== false) {
        const id = d.planId;
        sheet.close('ok');
        go(`vazlatok/${encodeURIComponent(id)}`);
      }
      return;
    }
    const rep = t.closest('[data-rep]');
    if (rep) { repeat = Math.max(0, Math.min(26, repeat + Number(rep.dataset.rep))); refresh(); return; }
    if (t.closest('[data-copy-next]')) {
      if (!save()) return;
      createSession({ ...existing, id: undefined, start: toLocalISO(addDays(parseLocal(existing.start), 7)), end: toLocalISO(addDays(parseLocal(existing.end), 7)) });
      toast('Átmásolva a következő hétre');
      sheet.close('ok');
      return;
    }
    if (t.closest('[data-delete]')) {
      const ok = await confirmDialog({ title: 'Biztosan törlöd ezt az edzést?', message: 'A betöltött óravázlat megmarad az Óravázlataim között.', okLabel: 'Törlés', danger: true });
      if (ok) { deleteSession(existing.id); toast('Edzés törölve'); sheet.close('ok'); }
    }
  });

  q('.plan-box').dataset.plan = '-';
  ink = mountInkPad(q('.sess-ink'), { value: d.ink, placeholder: 'Írj ide Apple Pencillel…' });
  autoGrow(q('textarea'));
  refresh();
}

const lastLocation = () => {
  const withLoc = [...state.sessions].filter((s) => s.location).sort((a, b) => (a.start < b.start ? 1 : -1));
  return withLoc[0]?.location || '';
};
