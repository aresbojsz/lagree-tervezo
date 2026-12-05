// Beállítások: biztonsági mentés, visszaállítás, telepítés, kézírás, tárhely, névjegy.
import { esc, dateKey, fmtRelative } from '../util.js';
import { state, commit, flush, exportData, importData, resetAll, sync } from '../store.js';
import { IN_FRAME, claudeUse } from '../env.js';
import { lib } from '../exercises.js';
import { icon, toast, confirmDialog, actionMenu } from '../ui.js';
import { MACHINES, currentMachine, springLegendHTML } from '../machine.js';
import { openMachineInfo } from './pickers.js';

export const APP_VERSION = '1.1.0';

export function mount(root) {
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ua = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  const render = async () => {
    const persisted = await navigator.storage?.persisted?.().catch(() => null);
    const est = await navigator.storage?.estimate?.().catch(() => null);
    const s = state.settings;
    const finger = s.fingerDraw ?? 'auto';
    root.innerHTML = `
      <div class="settings scroll-y">
        <div class="settings-inner">
          <h1>Beállítások</h1>

          ${sync.mode === 'cloud' ? `<section class="card">
            <h2>${icon('check', 20)} Mentés a Claude-fiókodba</h2>
            <p class="ok">✓ Minden változás automatikusan mentődik a Claude-fiókodba.</p>
            <p>Ugyanezt a linket iPaden, iPhone-on és Macen megnyitva mindenhol ugyanazok a vázlatok és edzések látszanak. Az adataidat csak te látod.</p>
          </section>` : ''}
          ${IN_FRAME && sync.mode !== 'cloud' ? `<section class="card"><h2>${icon('info', 20)} Mentés</h2><p class="warn-box">${esc(sync.message || 'Az adatok most csak ezen az eszközön mentődnek.')}</p></section>` : ''}
          <section class="card">
            <h2>${icon('download', 20)} Biztonsági mentés</h2>
            <p>${sync.mode === 'cloud' ? 'Ha szeretnél egy saját példányt is, ments fájlba. Ezzel az adatokat a különálló webapp-verzióba is átviheted.' : 'Minden adat (óravázlatok, edzések, jegyzetek) csak ezen az eszközön, ebben a böngészőben tárolódik. Időnként ments fájlba, és így át is viheted egy másik eszközre (pl. iPadről Macre).'}</p>
            <p class="muted small">Utolsó mentés: ${s.lastBackupAt ? fmtRelative(s.lastBackupAt) : 'még nem volt'} · ${state.plans.length} vázlat, ${state.sessions.length} edzés</p>
            <div class="btn-row">
              <button type="button" class="btn btn-primary" data-export>${icon('download', 18)} Mentés fájlba</button>
              <button type="button" class="btn" data-import>${icon('upload', 18)} Visszaállítás fájlból</button>
              <input type="file" accept="application/json,.json" hidden data-file>
            </div>
          </section>

          ${IN_FRAME ? `<section class="card">
            <h2>${icon('share', 20)} Gyors elérés iPaden</h2>
            <ul class="steps">
              <li>Nyisd meg ezt a linket <b>Safariban</b> (bejelentkezve a Claude-fiókodba), majd Megosztás ${icon('share', 16)} → <i>Főképernyőhöz adás</i>. Így ikonról indul.</li>
              <li>Ugyanez a link Macen, böngészőben is működik, ugyanazokkal az adatokkal.</li>
            </ul>
          </section>` : `<section class="card">
            <h2>${icon('share', 20)} Telepítés appként</h2>
            ${standalone ? '<p class="ok">✓ Appként fut (a kezdőképernyőről indítva).</p>' : ''}
            <ul class="steps">
              <li><b>iPad / iPhone (Safari):</b> Megosztás gomb ${icon('share', 16)} → <i>Főképernyőhöz adás</i> → Hozzáadás. Utána ikonról indul, internet nélkül is működik.</li>
              <li><b>Mac (Safari):</b> Fájl menü → <i>Hozzáadás a Dockhoz</i>. <b>Chrome / Edge:</b> a címsor jobb oldalán a telepítés ikon.</li>
            </ul>
            ${isIOS && !standalone ? '<p class="warn-box">iPaden és iPhone-on érdemes a kezdőképernyőre tenni: így a Safari nem törli az adatokat, ha pár hétig nem nyitod meg.</p>' : ''}
          </section>`}

          <section class="card">
            <h2>${icon('library', 20)} Gép</h2>
            <label class="field"><span>Milyen gépen tartod az órákat?</span>
              <select class="select" data-machine-sel>
                ${MACHINES.map((m) => `<option value="${m.id}" ${currentMachine().id === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}
              </select></label>
            <p class="muted small">A gyakorlatoknál a rugók ennek a gépnek a színeivel jelennek meg (az adatbázis a klasszikus M3 jelölést használja: sárga = könnyű, piros = nehéz).</p>
            ${springLegendHTML()}
            <button type="button" class="btn" data-machine-info>${icon('info', 18)} A gép részei és adatai</button>
          </section>

          <section class="card">
            <h2>${icon('pencil', 20)} Apple Pencil és kézírás</h2>
            <p>A szövegmezőkbe iPaden Apple Pencillel is írhatsz (Kézírás / Scribble: <i>Beállítások → Apple Pencil → Kézírás</i>). A „Kézírásos jegyzet” lapokra szabadon rajzolhatsz, a toll nyomásérzékeny.</p>
            <label class="field"><span>Ujjal rajzolás a jegyzetlapokon</span>
              <select class="select" data-finger>
                <option value="auto" ${finger === 'auto' ? 'selected' : ''}>Automatikus (ha Pencilt használsz, az ujj görget)</option>
                <option value="true" ${finger === true ? 'selected' : ''}>Mindig rajzol az ujj is</option>
                <option value="false" ${finger === false ? 'selected' : ''}>Csak Pencil / egér rajzol, az ujj görget</option>
              </select></label>
          </section>

          <section class="card">
            <h2>${icon('calendar', 20)} Heti nézet</h2>
            <label class="field"><span>Az órarács ennyi órától látszik megnyitáskor</span>
              <select class="select" data-starthour>
                ${[...Array(13)].map((_, h) => `<option value="${h}" ${Number(s.gridStartHour ?? 6) === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}
              </select></label>
            <p class="muted small">Az edzéseket nyomva tartva (egérrel egyszerűen húzva) áthelyezheted, az alsó szélüket húzva a hosszukat állíthatod.</p>
          </section>

          <section class="card" ${IN_FRAME ? 'hidden' : ''}>
            <h2>${icon('info', 20)} Tárhely</h2>
            <p>${persisted ? '✓ Tartós tárolás engedélyezve.' : 'A böngésző nem garantálja a tartós tárolást – készíts rendszeresen mentést.'}
              ${est ? `<br><span class="muted small">Használt: ${(est.usage / 1024 / 1024).toFixed(1)} MB</span>` : ''}</p>
            <button type="button" class="btn btn-danger-outline" data-reset>${icon('trash', 18)} Minden adat törlése</button>
          </section>

          <section class="card">
            <h2>Névjegy</h2>
            <p>Lagree Tervező ${APP_VERSION} · ${lib.exercises.length} gyakorlat, ${lib.categories.length} kategória.</p>
            ${lib.meta?.springLegend ? `<p class="muted small">Rugók: ${Object.entries(lib.meta.springLegend).map(([k, v]) => `<b>${esc(k)}</b> = ${esc(v)}`).join('; ')}</p>` : ''}
            ${lib.meta?.sources?.length ? `<p class="muted small">Források: ${lib.meta.sources.map((u) => esc(u.split(' ')[0].replace(/^https?:\/\//, ''))).join(', ')}</p>` : ''}
          </section>
        </div>
      </div>`;
  };

  const doExport = async () => {
    flush();
    const json = JSON.stringify(exportData(), null, 1);
    const name = `lagree-tervezo-mentes-${dateKey(new Date())}.json`;
    const file = new File([json], name, { type: 'application/json' });
    let done = false;
    if (IN_FRAME) {
      const dl = await claudeUse('downloads', 4000);
      if (!dl) { toast('A letöltés itt nem érhető el.'); return; }
      try {
        await dl.save({ filename: name, data: json });
        done = true;
      } catch (e) {
        if (e?.code !== 'declined') toast('A mentés nem sikerült.');
        return;
      }
    }
    if (!done && isIOS && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        done = true;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    if (!done) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    }
    state.settings.lastBackupAt = new Date().toISOString();
    commit({ silent: true });
    toast('Mentés elkészült');
    render();
  };

  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-export]')) return doExport();
    if (e.target.closest('[data-machine-info]')) return openMachineInfo();
    if (e.target.closest('[data-import]')) return root.querySelector('[data-file]').click();
    if (e.target.closest('[data-reset]')) {
      const ok = await confirmDialog({ title: 'Minden adat törlése?', message: 'Az összes óravázlat és edzés véglegesen törlődik erről az eszközről. Előtte érdemes mentést készíteni.', okLabel: 'Törlés', danger: true });
      if (ok) { resetAll(); toast('Minden adat törölve'); render(); }
    }
  });

  root.addEventListener('change', async (e) => {
    if (e.target.matches('[data-finger]')) {
      const v = e.target.value;
      state.settings.fingerDraw = v === 'auto' ? 'auto' : v === 'true';
      commit({ silent: true });
    }
    if (e.target.matches('[data-machine-sel]')) { state.settings.machine = e.target.value; state.settings.machineChosen = true; commit({ silent: true }); render(); toast(`Gép: ${currentMachine().short}`); }
    if (e.target.matches('[data-starthour]')) { state.settings.gridStartHour = Number(e.target.value); commit({ silent: true }); }
    if (e.target.matches('[data-file]')) {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      try {
        const json = JSON.parse(await file.text());
        const mode = await actionMenu({
          title: `Visszaállítás: ${file.name}`,
          items: [
            { id: 'merge', label: 'Hozzáadás a meglévőkhöz', icon: icon('plus', 20) },
            { id: 'replace', label: 'Minden jelenlegi adat cseréje', icon: icon('repeat', 20), danger: true },
          ],
        });
        if (!mode) return;
        const r = importData(json, mode);
        toast(`Betöltve: ${r.plans} vázlat, ${r.sessions} edzés`);
        render();
      } catch (err) {
        toast(err.message || 'A fájl nem olvasható.', 4000);
      }
    }
  });

  const onSync = () => render();
  window.addEventListener('lagree-sync', onSync);
  render();
  return { update: render, destroy() { window.removeEventListener('lagree-sync', onSync); } };
}
