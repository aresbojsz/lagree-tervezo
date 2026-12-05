// Közös segédfüggvények: escape, azonosító, magyar dátum- és időformázás.

export const esc = (v) =>
  String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

/** Kis- és nagybetű, valamint ékezet-független keresőkulcs. */
export const searchKey = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---- Dátumok: a beosztott edzések helyi időként, "YYYY-MM-DDTHH:MM" formában tárolódnak ----

const pad = (n) => String(n).padStart(2, '0');

export const toLocalISO = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;

export const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const parseLocal = (s) => {
  const [date, time = '00:00'] = String(s).split('T');
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0);
};

export const addDays = (d, n) => {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
};

export const addMinutes = (d, n) => new Date(d.getTime() + n * 60000);

export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** A hét hétfővel kezdődik. */
export const startOfWeek = (d) => {
  const day = (d.getDay() + 6) % 7; // hétfő = 0
  return startOfDay(addDays(d, -day));
};

export const sameDay = (a, b) => dateKey(a) === dateKey(b);

/** ISO 8601 hét sorszáma. */
export const weekNumber = (d) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - yearStart) / 86400000 + 1) / 7);
};

export const DAYS_LONG = ['hétfő', 'kedd', 'szerda', 'csütörtök', 'péntek', 'szombat', 'vasárnap'];
export const DAYS_SHORT = ['H', 'K', 'Sze', 'Cs', 'P', 'Szo', 'V'];
export const MONTHS = ['január', 'február', 'március', 'április', 'május', 'június', 'július', 'augusztus', 'szeptember', 'október', 'november', 'december'];
export const MONTHS_SHORT = ['jan.', 'febr.', 'márc.', 'ápr.', 'máj.', 'jún.', 'júl.', 'aug.', 'szept.', 'okt.', 'nov.', 'dec.'];

export const weekdayIndex = (d) => (d.getDay() + 6) % 7;

export const fmtTime = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const fmtTimeRange = (a, b) => `${fmtTime(a)}–${fmtTime(b)}`;
export const fmtMonthDay = (d) => `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}.`;
export const fmtLongDate = (d) => `${d.getFullYear()}. ${MONTHS[d.getMonth()]} ${d.getDate()}., ${DAYS_LONG[weekdayIndex(d)]}`;
export const fmtShortDate = (d) => `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}., ${DAYS_LONG[weekdayIndex(d)]}`;

export const fmtWeekTitle = (start) => {
  const end = addDays(start, 6);
  if (start.getMonth() === end.getMonth()) return `${start.getFullYear()}. ${MONTHS[start.getMonth()]} ${start.getDate()}–${end.getDate()}.`;
  return `${fmtMonthDay(start)} – ${fmtMonthDay(end)}`;
};

/** pl. "45 perc", "1 p 30 mp", "30 mp" */
export const fmtDuration = (sec) => {
  sec = Math.max(0, Math.round(sec || 0));
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  if (h) return `${h} ó ${m} p${s ? ` ${s} mp` : ''}`;
  if (s === 0) return `${m} perc`;
  if (m === 0) return `${s} mp`;
  return `${m} p ${s} mp`;
};

/** pl. "1:30" */
export const fmtClock = (sec) => `${Math.floor(sec / 60)}:${pad(sec % 60)}`;

export const minutesBetween = (a, b) => Math.max(0, Math.round((b - a) / 60000));

export const fmtDateTimeShort = (d) => `${fmtMonthDay(d)} ${DAYS_SHORT[weekdayIndex(d)]} ${fmtTime(d)}`;

export const fmtRelative = (iso) => {
  const d = new Date(iso);
  const diff = (Date.now() - d) / 1000;
  if (diff < 60) return 'épp most';
  if (diff < 3600) return `${Math.floor(diff / 60)} perce`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} órája`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} napja`;
  return `${d.getFullYear()}. ${fmtMonthDay(d)}`;
};

export const debounce = (fn, ms) => {
  let t;
  const wrapped = (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
  wrapped.flush = (...args) => {
    clearTimeout(t);
    fn(...args);
  };
  return wrapped;
};

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const isNarrow = () => window.matchMedia('(max-width: 759px)').matches;
