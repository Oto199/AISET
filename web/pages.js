// The Schedule page (what opens first) and the Home page.
import { ROOMS, OPEN, CLOSE, examsAhead, shortTitle, mergeSessions, toHHMM, tbilisiNow, addDays, dowOf, weekStart, roomStatus, cohortShort, classDay, openingWeek, isExam } from './logic.js';
import { t, fmtDate } from './i18n.js';
import { setupWow } from './wow.js';
import { setupTimetable } from './timetable.js';
import { setupMatrix } from './matrix.js';

const $ = (s) => document.querySelector(s);
const inBuilding = (id) => ROOMS.some((r) => r.id === id);
// Replace the contents only when they changed, so the half-minute refresh never takes the focus away.
const put = (el, html) => { if (el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; } };

export function setupPages({ S, esc, roomName, pickClass, examsHtml, bookRoom, clash }) {
  let week = null; // the Monday shown; null = decide from today

  const classes = () => (S.meta?.sources || []).map((s) => s.cohort);
  const time = (e) => (e.s <= 0 && e.e >= 1435 ? t('allDay') : `${toHHMM(e.s)}–${toHHMM(e.e)}`);
  const place = (e) => (inBuilding(e.r) ? `<button class="sroom" data-open="${esc(e.r)}" data-date="${esc(e.d)}">${esc(roomName(e.r))}</button>`
    : /holiday/i.test(e.t) ? '' : `<span class="sroom out">${esc(e.r || t('noRoom'))}</span>`);
  function item(e, now) {
    const past = e.d < now.date || (e.d === now.date && e.e <= now.min), on = e.d === now.date && e.s <= now.min && now.min < e.e;
    return `<li class="sitem${past ? ' past' : ''}${on ? ' on' : ''}${isExam(e.t) ? ' exam' : ''}"><time>${time(e)}${on ? ` <em>${esc(t('now'))}</em>` : ''}</time><b>${esc(e.t)}</b>${e.l ? `<small>${esc(e.l)}</small>` : ''}${clash.forClass(e)}${place(e)}</li>`;
  }

  /* ---------------- schedule ---------------- */
  function chips() {
    const cs = classes(), ba = cs.filter((c) => /^BA/i.test(c)).sort().reverse(), ma = cs.filter((c) => !/^BA/i.test(c)).sort().reverse();
    const row = (list, cls) => `<div class="${cls}">${list.map((c) => `<button data-c="${esc(c)}" title="${esc(c)}" aria-pressed="${c === S.cls}">${esc(cohortShort(c))}</button>`).join('')}</div>`;
    put($('#sclasses'), cs.length ? row(ba, 'big') + row(ma, 'small') : '');
    // On a phone only the first three BA classes have a button; the rest are under More, which shows your class if it is one of them.
    const rest = [...ba.slice(3), ...ma], mine = rest.includes(S.cls);
    moreMenu.set(rest.map((c) => ({ value: c, label: cohortShort(c), group: ba.includes(c) ? t('grpBa') : t('grpMa') })), mine ? S.cls : null, t('more'));
    allMenu.set([...ba, ...ma].map((c) => ({ value: c, label: cohortShort(c), group: ba.includes(c) ? t('grpBa') : t('grpMa') })), S.cls, t('pickClass'));
    $('#smore').classList.toggle('picked', mine); $('#smore').classList.toggle('hidden', !rest.length);
  }
  function renderSchedule() {
    chips();
    const now = tbilisiNow(), has = !!S.cls && !!S.meta;
    $('#shint').classList.toggle('hidden', !!S.cls || !classes().length);
    $('#sbody').classList.toggle('hidden', !has); $('#t-schedule').classList.toggle('has', has);
    if (!has) return;
    const from = S.meta.window?.from, to = S.meta.window?.to, thisWeek = weekStart(now.date);
    const w = week || openingWeek(S.meta, S.cls, now);
    let days = Array.from({ length: 7 }, (_, i) => addDays(w, i)).map((d) => [d, classDay(S.meta, S.cls, d)]);
    if (!days[6][1].length) days = days.slice(0, 6); // Sunday only when something is on
    const last = addDays(w, days.length - 1);
    $('#sweek').textContent = `${w.slice(0, 7) === last.slice(0, 7) ? +w.slice(8) + '–' : fmtDate(w, { day: 'numeric', month: 'short' }) + ' – '}${fmtDate(last, { day: 'numeric', month: 'short' })}`;
    $('#snow').classList.toggle('hidden', w === thisWeek);
    $('#sprev').disabled = !!from && w <= from; $('#snext').disabled = !!to && addDays(w, 7) > to;
    const gone = days.filter(([d]) => d < now.date).length;
    $('#searlier').classList.toggle('hidden', w !== thisWeek || !gone || $('#sdays').classList.contains('all'));
    $('#sdays').style.setProperty('--n', days.length);
    put($('#sdays'), days.map(([d, list]) => `<section class="sday${d === now.date ? ' today' : ''}${d < now.date && w === thisWeek ? ' gone' : ''}">
      <h3><span>${esc(d === now.date ? t('today') : fmtDate(d, { weekday: 'long' }))}</span> ${esc(fmtDate(d, { day: 'numeric', month: 'short' }))}</h3>
      ${list.length ? `<ul>${list.map((e) => item(e, now)).join('')}</ul>` : `<p>${esc(t('nothing'))}</p>`}</section>`).join(''));
    const ex = $('#sexams'), html = examsHtml(S.cls);
    put(ex, html); ex.classList.toggle('hidden', !html); $('#sexbtn').classList.toggle('hidden', !html);
  }
  function go(w) { week = w; $('#sdays').classList.remove('all'); renderSchedule(); }
  const shown = () => week || openingWeek(S.meta, S.cls, tbilisiNow());
  $('#sclasses').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; week = null; $('#sdays').classList.remove('all'); pickClass(b.dataset.c); });
  $('#sexbtn').addEventListener('click', () => { const on = $('#sexams').classList.toggle('show'); $('#sexams').open = on; $('#sexbtn').setAttribute('aria-expanded', on); });
  $('#sprev').addEventListener('click', () => go(addDays(shown(), -7)));
  $('#snext').addEventListener('click', () => go(addDays(shown(), 7)));
  $('#snow').addEventListener('click', () => go(weekStart(tbilisiNow().date)));
  $('#searlier').addEventListener('click', () => { $('#sdays').classList.add('all'); renderSchedule(); });

  /* ---------------- home ---------------- */
  // The class's next day with something left to attend, and the rooms free now. Used by Home.
  function outlook() {
    const now = tbilisiNow();
    const open = now.min >= OPEN && now.min < CLOSE && dowOf(now.date) !== 0;
    const free = S.meta && open ? ROOMS.filter((r) => roomStatus(r.id, now, S.events, S.bookings).state !== 'busy') : [];
    let day = null, list = [];
    if (S.cls && S.meta) for (let i = 0; i < 21 && !list.length; i++) { day = addDays(now.date, i); list = classDay(S.meta, S.cls, day).filter((e) => i || e.e > now.min); }
    return { now, open, free, day, list };
  }
  function renderHome({ now, open, free, day, list }) {
    classMenu.set(classes().map((c) => ({ value: c, label: cohortShort(c), group: /^BA/.test(cohortShort(c)) ? t('grpBa') : t('grpMa') })), S.cls, t('pickClass'));
    $('#hfree').textContent = !S.meta ? '–' : open ? `${free.length}/${ROOMS.length}` : t('sClosed');
    $('#hnexth').textContent = S.cls ? `${t('boardH', { c: cohortShort(S.cls) })}, ${day === now.date ? t('today').toLowerCase() : fmtDate(day, { weekday: 'long', day: 'numeric', month: 'short' })}` : t('boardPick');
    $('#boardhint').textContent = S.cls ? (list.length ? '' : t('noneSoon')) : t('boardHint');
    board(list.slice(0, 5));
    if (S.meta) {
      wow.count($('#stRooms'), ROOMS.length); wow.count($('#stFloors'), new Set(ROOMS.map((r) => r.floor)).size);
      wow.count($('#stToday'), mergeSessions(S.events.filter((e) => e.d === now.date)).length);
      const ex = S.cls ? examsAhead([...S.events, ...(S.meta.elsewhere || [])], S.cls, now)[0] : null;
      $('#stExamBox').classList.toggle('hidden', !ex); if (ex) wow.count($('#stExam'), days(now.date, ex.d));
    }
    put($('#hrooms'), free.length ? free.map((r) => `<button class="chip" data-open="${esc(r.id)}">${esc(roomName(r.id))}</button>`).join('') : `<p class="empty">${esc(t(open ? 'noneFreeNow' : 'closedNow'))}</p>`);
  }

  $('#hrot').dataset.rotate = t('heroWords');
  const wow = setupWow($('#t-home')), timetable = setupTimetable({ S, esc, bookRoom, clash }), matrix = setupMatrix({ S, esc });
  const pickHere = (c) => { week = null; $('#sdays').classList.remove('all'); pickClass(c); };
  const moreMenu = wow.menu($('#smore'), $('#smenu'), pickHere), allMenu = wow.menu($('#sclsb'), $('#sclsm'), pickHere); // phone, computer
  const classMenu = wow.menu($('#hclass'), $('#hclasses'), (c) => { week = null; pickClass(c); });
  const narrow = matchMedia('(max-width:720px)'), days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const roomShort = (r) => (inBuilding(r) ? ({ CH: 'HALL', MMA: 'MZIA' })[r] || r : /online|zoom|moodle/i.test(r) ? 'WEB' : r ? r.split(' ')[0].slice(0, 4) : '-');
  const fit = (s, len) => (s.length <= len ? s : s.slice(0, len + 1).replace(/\s+\S*$/, '').replace(/[^\p{L}\p{N}]+$/u, '') || s); // cut at a word
  function board(list) {
    const rows = $('#flaps').children;
    for (let i = 0; i < rows.length; i++) {
      const e = list[i], [a, b, c] = rows[i].children;
      wow.flap(a, e ? toHHMM(e.s) : '', 5); const len = narrow.matches ? 20 : 26; wow.flap(b, e ? fit(shortTitle(e.t).replace(/ lecture$/, ''), len) : '', len); wow.flap(c, e ? roomShort(e.r) : '', 4);
      rows[i].setAttribute('aria-label', e ? `${toHHMM(e.s)} ${e.t}, ${inBuilding(e.r) ? roomName(e.r) : e.r || t('noRoom')}` : '');
      rows[i].classList.toggle('hidden', i > 0 && i >= list.length);
    }
  }

  return { render() { if (document.body.dataset.tab === 'home') renderHome(outlook()); else if (document.body.dataset.tab === 'schedule') renderSchedule(); else if (document.body.dataset.tab === 'timetable') timetable.render(); else if (document.body.dataset.tab === 'matrix') matrix.render(); } };
}
