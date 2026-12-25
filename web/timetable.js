// The Timetable page: every room against the hours of one day, with classes and bookings as blocks.
import { ROOMS, OPEN, CLOSE, STEP, toHHMM, tbilisiNow, addDays, dowOf, cohortShort, isFor, mergeSessions } from './logic.js';
import { t, fmtDate } from './i18n.js';

const $ = (s) => document.querySelector(s);
const SPAN = CLOSE - OPEN, pct = (m) => ((m - OPEN) / SPAN) * 100;

export function setupTimetable({ S, esc, bookRoom, clash }) {
  let date = null, html = '', placed = false; // date null = today
  const day = () => date || tbilisiNow().date;
  const label = (r) => ({ CH: t('confHall'), MMA: 'MZIA', '5.8': t('meetingRoom'), '2.2': t('computerLab') })[r.id] || r.id;

  function blocks(r, d) {
    const cls = mergeSessions(S.events.filter((e) => e.r === r.id && e.d === d)).map((e) => ({ s: e.s, e: e.e, title: e.t, who: [e.c, ...(e.also || [])].map(cohortShort).join(', '), clash: !!clash.forClass(e), kind: S.cls && isFor(e, S.cls) ? 'my' : e.p === 'MA' ? 'ma' : 'ba' }));
    const bk = S.bookings.filter((b) => b.room === r.id && b.date === d && !b.cancelled).map((b) => ({ s: b.start, e: b.end, title: b.purpose, who: b.owner === S.me ? t('yours') : t('bookingL'), kind: 'bkd' }));
    // Things at the same time go on separate lines.
    const ends = [];
    const list = [...cls, ...bk].sort((a, b) => a.s - b.s || a.e - b.e);
    for (const x of list) { let i = ends.findIndex((e) => e <= x.s); if (i < 0) i = ends.length; ends[i] = x.e; x.lane = i; }
    return { list, lanes: Math.max(1, ends.length) };
  }

  function render() {
    const now = tbilisiNow(), d = day();
    $('#ttday').textContent = `${d === now.date ? t('today') + ', ' : ''}${fmtDate(d, { weekday: d === now.date ? 'short' : 'long', day: 'numeric', month: 'short' })}`;
    $('#ttnow').classList.toggle('hidden', d === now.date);
    const w = S.meta?.window || {};
    $('#ttprev').disabled = !!w.from && d <= w.from; $('#ttnext').disabled = !!w.to && d >= w.to;
    const hours = []; for (let m = Math.ceil(OPEN / 60) * 60; m < CLOSE; m += 60) hours.push(m);
    let h = `<div class="tth"><span class="ttr"></span><div class="ttl">${hours.map((m) => `<span style="left:${pct(m)}%">${toHHMM(m)}</span>`).join('')}</div></div>`;
    for (const f of [5, 4, 3, 2, 1]) {
      h += `<h3 class="ttf"><span>${esc(t('floor' + f))}</span></h3>`;
      for (const r of ROOMS.filter((x) => x.floor === f)) {
        const { list, lanes } = blocks(r, d);
        h += `<div class="ttrow" style="--lanes:${lanes}"><div class="ttr"><button data-open="${r.id}" data-date="${d}"><b>${esc(label(r))}</b><small>${esc(t('kind_' + r.kind))}</small></button><button class="ttadd" data-ttadd="${r.id}" aria-label="${esc(t('bookNamed', { room: label(r) }))}">+</button></div><div class="ttl" data-ttrow="${r.id}">` +
          list.map((x) => `<button class="ttb ${x.kind}${d < now.date || (d === now.date && x.e <= now.min) ? ' past' : ''}${x.clash ? ' clashed' : ''}" data-open="${r.id}" data-date="${d}" style="left:${pct(Math.max(x.s, OPEN))}%;width:${pct(Math.min(x.e, CLOSE)) - pct(Math.max(x.s, OPEN))}%;--l:${x.lane};--d:${((x.s - OPEN) / SPAN).toFixed(2)}" title="${esc(`${toHHMM(x.s)}–${toHHMM(x.e)} ${x.title} (${x.who})`)}"><span><i>${esc(x.who)}</i> ${toHHMM(x.s)}</span><b>${esc(x.title)}</b></button>`).join('') + '</div></div>';
      }
    }
    if (d === now.date && now.min >= OPEN && now.min <= CLOSE) h += `<div class="ttline" style="--p:${pct(now.min) / 100}"></div>`;
    if (h !== html) { html = h; $('#ttgrid').innerHTML = h; }
    if (!placed && S.events.length && $('#tt').clientWidth) { placed = true; if (d === now.date) $('#tt').scrollLeft = Math.max(0, (pct(now.min) / 100) * $('.tth .ttl').offsetWidth - 60); }
  }
  const go = (d) => { date = d === tbilisiNow().date ? null : d; render(); };
  $('#ttprev').addEventListener('click', () => go(addDays(day(), dowOf(day()) === 1 ? -2 : -1)));
  $('#ttnext').addEventListener('click', () => go(addDays(day(), dowOf(day()) === 6 ? 2 : 1)));
  $('#ttnow').addEventListener('click', () => go(tbilisiNow().date));
  $('#ttgrid').addEventListener('click', (e) => {
    const add = e.target.closest('[data-ttadd]'); if (add) return bookRoom(add.dataset.ttadd, day());
    // An empty spot in a row: book that half hour onwards.
    if (e.target.dataset.ttrow) { const r = e.target.getBoundingClientRect(), m = OPEN + Math.floor((((e.clientX - r.left) / r.width) * SPAN) / STEP) * STEP; bookRoom(e.target.dataset.ttrow, day(), Math.min(m, CLOSE - STEP)); }
  });
  return { render };
}
