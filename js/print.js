// Nyomtatás / PDF: egy óravázlat vagy a heti menü (a böngésző nyomtatás ablakán át).
import { esc, fmtDuration, fmtClock, addDays, parseLocal, sameDay, fmtTimeRange, fmtWeekTitle, weekNumber, DAYS_LONG, MONTHS_SHORT } from './util.js';
import { getPlan, planTotalSec, planDisplayName, sessionsBetween } from './store.js';
import { getExercise, getCategory } from './exercises.js';
import { inkToDataURL } from './ink.js';
import { IN_FRAME, claudeUse } from './env.js';
import { toast } from './ui.js';

const PRINT_CSS = `body{font:11pt -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color:#000;margin:14mm;}
h1{font-size:18pt;margin:0 0 4pt}h2{font-size:13pt;margin:14pt 0 6pt}h3{font-size:11.5pt;margin:8pt 0 4pt}
.p-meta{color:#555;margin:2pt 0 8pt}.p-table{width:100%;border-collapse:collapse}
.p-table th,.p-table td{border-bottom:1px solid #ccc;padding:4pt 5pt;text-align:left;vertical-align:top}
.p-table th{font-size:9pt;color:#555}.p-notes{white-space:pre-wrap}.p-ink{max-width:100%;border:1px solid #ddd}
.p-day{break-inside:avoid-page}.p-sess{break-inside:avoid;margin-bottom:8pt}
.p-btn{position:fixed;top:10px;right:10px;font-size:14pt;padding:8px 16px}@media print{.p-btn{display:none}}`;

/** Beágyazott keretben (Claude) a nyomtatás nem engedélyezett: letölthető, nyomtatható HTML-t adunk. */
async function downloadPrintable(html, title) {
  const dl = await claudeUse('downloads', 4000);
  if (!dl) { toast('A nyomtatás itt nem érhető el.'); return; }
  const doc = `<!doctype html><html lang="hu"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>${PRINT_CSS}</style></head><body><button class="p-btn" onclick="window.print()">Nyomtatás</button>${html}</body></html>`;
  const safe = title.replace(/[^\p{L}\p{N} ._-]+/gu, '').trim().slice(0, 80) || 'lagree';
  try {
    await dl.save({ filename: `${safe}.html`, data: doc });
    toast('Letöltve – nyisd meg, és onnan nyomtathatod');
  } catch (e) {
    if (e?.code !== 'declined') toast('A letöltés nem sikerült.');
  }
}

function doPrint(html, title) {
  if (IN_FRAME) { downloadPrintable(html, title); return; }
  const root = document.getElementById('print-root');
  root.innerHTML = html;
  const old = document.title;
  document.title = title;
  document.body.classList.add('printing');
  const done = () => {
    document.body.classList.remove('printing');
    document.title = old;
    root.innerHTML = '';
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  setTimeout(() => window.print(), 60);
}

const planTable = (plan) => {
  let acc = 0;
  return `<table class="p-table">
    <thead><tr><th>#</th><th>Kezd.</th><th>Gyakorlat</th><th>Rugó</th><th>Idő</th><th>Megjegyzés</th></tr></thead>
    <tbody>${plan.items.map((it, i) => {
      const ex = getExercise(it.exerciseId);
      const row = `<tr><td>${i + 1}</td><td>${fmtClock(acc)}</td>
        <td><b>${esc(ex?.name || it.exerciseName)}</b>${ex?.nameHu ? `<br><small>${esc(ex.nameHu)}${ex?.sides ? ' · oldalanként' : ''}</small>` : ''}</td>
        <td><small>${esc(ex?.springs || '')}</small></td><td>${fmtClock(it.durationSec)}</td><td><small>${esc(it.notes)}</small></td></tr>`;
      acc += it.durationSec;
      return row;
    }).join('')}</tbody></table>`;
};

export function printPlan(plan) {
  const img = inkToDataURL(plan.ink, 1000);
  const html = `
    <div class="p-page">
      <h1>${esc(planDisplayName(plan))}</h1>
      <p class="p-meta">${plan.items.length} gyakorlat · ${fmtDuration(planTotalSec(plan))}</p>
      ${plan.items.length ? planTable(plan) : '<p>Üres vázlat.</p>'}
      ${plan.notes ? `<h2>Jegyzet</h2><p class="p-notes">${esc(plan.notes)}</p>` : ''}
      ${img ? `<h2>Kézírásos jegyzet</h2><img class="p-ink" src="${img}" alt="">` : ''}
    </div>`;
  doPrint(html, planDisplayName(plan));
}

export function printWeek(weekStart) {
  const sessions = sessionsBetween(weekStart, addDays(weekStart, 7));
  const days = [...Array(7)].map((_, i) => addDays(weekStart, i));
  const html = `
    <div class="p-page">
      <h1>Heti menü – ${esc(fmtWeekTitle(weekStart))} <small>(${weekNumber(weekStart)}. hét)</small></h1>
      ${days.map((d, i) => {
        const list = sessions.filter((s) => sameDay(parseLocal(s.start), d));
        return `<section class="p-day"><h2>${DAYS_LONG[i]} <small>${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}.</small></h2>
          ${list.length ? list.map((s) => {
            const plan = s.planId ? getPlan(s.planId) : null;
            return `<div class="p-sess"><h3>${fmtTimeRange(parseLocal(s.start), parseLocal(s.end))} · ${esc(s.title || 'Lagree óra')}${s.location ? ` <small>(${esc(s.location)})</small>` : ''}</h3>
              ${plan ? `<p class="p-meta">Vázlat: <b>${esc(planDisplayName(plan))}</b> · ${fmtDuration(planTotalSec(plan))}</p>${plan.items.length ? planTable(plan) : ''}` : '<p class="p-meta">Nincs vázlat.</p>'}
              ${s.notes ? `<p class="p-notes">${esc(s.notes)}</p>` : ''}</div>`;
          }).join('') : '<p class="p-meta">Nincs edzés.</p>'}</section>`;
      }).join('')}
    </div>`;
  doPrint(html, `Heti menü ${fmtWeekTitle(weekStart)}`);
}

export { getCategory };
