import { ROOMS, OPEN, CLOSE, STEP, toHHMM, tbilisiNow, addDays, dowOf, weekStart, itemsFor, roomStatus, filterEvents, validateBooking, freeGaps, findFree, parseQuery, overlaps } from './logic.js';
import { t, applyI18n, fmtDate } from './i18n.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const FLOOR_LABEL = { 5: 'Fifth floor', 4: 'Fourth floor', 3: 'Third floor', 2: 'Second floor', 1: 'Ground floor' };
const S = {
  events: [], meta: null, bookings: [], me: null, store: null,
  live: true, view: tbilisiNow(), prog: ls.get('aiset.prog', 'all'), freeOnly: false, need: null, floor: null,
  room: null, pdate: null, pview: 'day',
};

/* ---------------- bookings store ---------------- */
// Shared: artifact db, one document per person at bookings/<userId> = {items:[...]}.
// Fallback (outside claude.ai): this browser's localStorage.
function localStore() {
  const KEY = 'aiset.bookings.local';
  const fire = () => { S.bookings = ls.get(KEY, []).map((b) => ({ ...b, owner: 'local' })); render(); };
  return {
    kind: 'local', me: 'local',
    start() { fire(); },
    async save(items) { ls.set(KEY, items); fire(); },
    mine() { return ls.get(KEY, []); },
  };
}
function dbStore(db, myId) {
  let myItems = null; // from a server snapshot
  return {
    kind: 'db', me: myId,
    start() {
      db.collection('bookings').onSnapshot((snap) => {
        const all = [];
        for (const d of snap.docs) {
          const items = (d.data() || {}).items;
          if (!Array.isArray(items)) continue;
          for (const b of items) all.push({ ...b, owner: d.id });
          if (d.id === myId && !snap.metadata?.fromCache) myItems = items.map((x) => ({ ...x }));
        }
        if (!snap.metadata?.fromCache && myItems === null) myItems = [];
        S.bookings = all;
        storeReady(true);
        resolveRaces();
        render();
      }, (err) => { console.warn(err); toast(t('dbError')); });
    },
    async save(items) {
      await db.doc('bookings/' + myId).set({ items });
      myItems = items;
    },
    mine() { return myItems; },
  };
}
async function connectStore() {
  if (!window.claude?.use) return useStore(localStore());
  const timer = setTimeout(() => { if (!S.store) $('#storeNote').textContent = t('connecting'); }, 3000);
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    clearTimeout(timer);
    const id = db && user ? await user.id() : null;
    if (db && id) return useStore(dbStore(db, id));
  } catch (e) { console.warn(e); }
  clearTimeout(timer);
  useStore(localStore());
}
function useStore(st) {
  S.store = st; S.me = st.me;
  storeReady(st.kind === 'local');
  st.start();
}
function storeReady(ok) {
  const n = $('#storeNote');
  if (S.store?.kind === 'local') { n.innerHTML = t('localNote'); n.classList.remove('hidden'); }
  else if (ok) { n.classList.add('hidden'); }
  $('#bsubmit').disabled = !(S.store && S.store.mine() !== null);
}

// Two people booking the same slot at once: the earlier booking wins, the later owner's page withdraws theirs.
async function resolveRaces() {
  if (!S.store || S.store.kind !== 'db') return;
  const mine = S.store.mine(); if (!mine) return;
  const others = S.bookings.filter((b) => b.owner !== S.me);
  const lost = mine.filter((m) => others.some((o) => o.room === m.room && o.date === m.date && overlaps(m.start, m.end, o.start, o.end) && (o.created < m.created || (o.created === m.created && o.owner < S.me))));
  if (!lost.length) return;
  await S.store.save(mine.filter((m) => !lost.includes(m)));
  toast(t('raceLost', { room: roomName(lost[0].room) }));
}

/* ---------------- time ---------------- */
function nowView() { return S.live ? tbilisiNow() : S.view; }
function tick() {
  const n = tbilisiNow();
  $('#clk').textContent = toHHMM(n.min);
  $('#clkd').textContent = `${fmtDate(n.date, { weekday: 'long' })} · ${t('tbilisi')}`;
  if (S.live) { S.view = n; syncWhen(); render(); }
}
function syncWhen() {
  const v = nowView();
  $('#vdate').value = v.date;
  $('#vtime').value = Math.min(1350, Math.max(540, v.min));
  $('#vtimeo').textContent = toHHMM(v.min);
  $('#live').setAttribute('aria-pressed', S.live);
}

/* ---------------- rendering ---------------- */
const roomName = (id) => { const r = ROOMS.find((x) => x.id === id); return r ? (r.kind === 'class' ? r.name : `${r.name}${/^\d/.test(r.id) ? ' ' + r.id : ''}`) : id; };
const roomNo = (r) => (/^\d/.test(r.id) ? r.id : r.id === 'CH' ? 'CH' : 'MMA');
const evs = () => filterEvents(S.events, { prog: S.prog });

function statusText(st, v) {
  const i = st.item;
  if (st.state === 'busy') return { cls: 'busy', txt: t(i.type === 'class' ? 'busyClass' : 'busyBook', { what: i.title, until: toHHMM(st.until) }) };
  if (st.state === 'soon') return { cls: 'soon', txt: t('soon', { at: toHHMM(i.s), what: i.title }) };
  if (i) return { cls: 'free', txt: t('freeUntil', { at: toHHMM(i.s) }) };
  return { cls: 'free', txt: v.min >= CLOSE ? t('closed') : t('freeRest') };
}

function buildFloors() {
  const fl = [5, 4, 3, 2, 1];
  $('#floors').innerHTML = fl.map((f) => `
    <div class="floor" id="floor-${f}" data-f="${f}">
      <div class="fnum" data-label="${esc(t('floor' + f))}">${f}</div>
      <div class="rooms">${ROOMS.filter((r) => r.floor === f).map((r) => `
        <button class="room ${r.kind === 'hall' ? 'hall' : ''}" id="room-${r.id.replace('.', '-')}" data-room="${r.id}">
          <span class="no">${esc(roomNo(r))}</span><span class="nm">${esc(r.kind === 'class' ? t('room') : r.name)}</span>
          <span class="st"><i></i><span></span></span>
        </button>`).join('')}${f === 1 ? `<div class="door" aria-hidden="true">${esc(t('entrance'))}</div>` : ''}</div>
      <div class="shaft" aria-hidden="true">${f === 5 ? '<div class="car" id="car"></div>' : ''}</div>
    </div>`).join('');
  $('#lifts').innerHTML = fl.map((f) => `<button class="lift" data-f="${f}" aria-pressed="false" aria-label="${esc(t('floor' + f))}">${f}</button>`).join('');
  $('#lifts').dataset.label = t('floorL');
}

function render() {
  if (!S.events) return;
  const v = nowView();
  const E = evs();
  const freeSet = S.need ? new Set(findFree(S.need.date, S.need.start, S.need.dur, E, S.bookings).map((r) => r.id)) : null;
  for (const r of ROOMS) {
    const el = document.getElementById('room-' + r.id.replace('.', '-'));
    if (!el) continue;
    const st = roomStatus(r.id, v, E, S.bookings);
    const { cls, txt } = statusText(st, v);
    el.classList.remove('busy', 'soon', 'free', 'dim', 'match');
    el.classList.add(cls);
    if (S.freeOnly && cls !== 'free') el.classList.add('dim');
    if (freeSet) el.classList.add(freeSet.has(r.id) ? 'match' : 'dim');
    el.querySelector('.st span').textContent = txt;
    const mineToday = S.bookings.some((b) => b.owner === S.me && b.room === r.id && b.date === v.date && b.end > v.min);
    let tag = el.querySelector('.mine');
    if (mineToday && !tag) { tag = document.createElement('span'); tag.className = 'mine'; tag.textContent = t('yours'); el.appendChild(tag); }
    if (!mineToday && tag) tag.remove();
    el.setAttribute('aria-label', `${roomName(r.id)}, ${t('floorN', { n: r.floor })}. ${txt}`);
  }
  renderMine();
  if (S.room) renderPanel();
}

function renderMine() {
  const v = tbilisiNow();
  const mine = S.bookings.filter((b) => b.owner === S.me && (b.date > v.date || (b.date === v.date && b.end > v.min)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  const box = $('#mine');
  if (!mine.length) { box.innerHTML = `<p class="empty">${esc(t('noBookings'))}</p>`; return; }
  box.innerHTML = mine.map((b) => `
    <article class="bk">
      <span class="when">${esc(fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short' }))} · ${toHHMM(b.start)}–${toHHMM(b.end)}</span>
      <b>${esc(roomName(b.room))}</b>
      <span class="p">${esc(b.purpose)}</span>
      <div class="row"><button class="btn ghost" data-open="${esc(b.room)}" data-date="${esc(b.date)}">${esc(t('open'))}</button><button class="btn ghost" data-cancel="${esc(b.id)}">${esc(t('cancel'))}</button></div>
    </article>`).join('');
}

/* ---------------- room panel ---------------- */
let lastFocus = null;
function openRoom(id, date) {
  const r = ROOMS.find((x) => x.id === id); if (!r) return;
  lastFocus = document.activeElement;
  S.room = id; S.pdate = date || nowView().date;
  $('#ptitle').textContent = roomName(id);
  $('#psub').textContent = `${t('floorN', { n: r.floor })} · ${t('kind_' + r.kind)}`;
  $('#panel').classList.add('open'); $('#scrim').classList.add('open');
  $('#panel').setAttribute('aria-hidden', 'false');
  $('#bdate').value = S.pdate;
  const me = ls.get('aiset.me', {});
  if (me.name && !$('#bname').value) $('#bname').value = me.name;
  if (me.email && !$('#bemail').value) $('#bemail').value = me.email;
  $('#berr').innerHTML = '';
  fillTimes();
  renderPanel();
  if (S.need && S.need.date === S.pdate) setSlot(S.need.start, S.need.start + S.need.dur);
  history.replaceState(null, '', '#room-' + id.replace('.', '-'));
  setTimeout(() => $('#pclose').focus(), 50);
}
function closeRoom() {
  S.room = null;
  $('#panel').classList.remove('open'); $('#scrim').classList.remove('open');
  $('#panel').setAttribute('aria-hidden', 'true');
  history.replaceState(null, '', location.pathname + location.search);
  lastFocus?.focus?.();
}

function renderPanel() {
  const id = S.room, d = S.pdate, v = tbilisiNow(), E = evs();
  const st = roomStatus(id, nowView(), E, S.bookings);
  const { cls, txt } = statusText(st, nowView());
  $('#pstat').innerHTML = `<i style="--c:var(--${cls === 'busy' ? 'busy' : cls})"></i><span></span>`;
  $('#pstat span').textContent = txt;
  for (const b of $('#pview').children) b.setAttribute('aria-pressed', b.dataset.v === S.pview);
  const hours = (CLOSE - OPEN) / 60;
  const pct = (m) => ((m - OPEN) / (CLOSE - OPEN)) * 100;
  if (S.pview === 'day') {
    $('#pdate').textContent = fmtDate(d, { weekday: 'long', day: 'numeric', month: 'long' }) + (d === v.date ? ` · ${t('today')}` : '');
    const items = itemsFor(id, d, E, S.bookings);
    const gaps = dowOf(d) === 0 || d < v.date ? [] : freeGaps(id, d, E, S.bookings, STEP).map(([a, b]) => [Math.ceil((d === v.date ? Math.max(a, v.min) : a) / STEP) * STEP, Math.floor(b / STEP) * STEP]).filter(([a, b]) => b - a >= STEP);
    let h = '';
    for (let m = OPEN - (OPEN % 60) + (OPEN % 60 ? 60 : 0); m <= CLOSE; m += 60) h += `<div class="h" style="top:${pct(m)}%"><span>${toHHMM(m)}</span></div>`;
    for (const [a, b] of gaps) h += `<button class="blk gap" style="top:${pct(a)}%;height:${pct(b) - pct(a)}%" data-gap="${a}-${b}">+ ${esc(t('bookGap', { a: toHHMM(a), b: toHHMM(b) }))}</button>`;
    for (const i of items) {
      const vis = Math.max(i.s, OPEN), ve = Math.min(i.e, CLOSE); if (ve <= vis) continue;
      const past = d < v.date || (d === v.date && i.e <= v.min);
      const sub = i.type === 'class' ? [i.who, i.cohort].filter(Boolean).join(' · ') : (i.owner === S.me ? t('yourBooking') : t('bookedBy', { who: i.who }));
      h += `<div class="blk ${i.type}${past ? ' past' : ''}" style="top:${pct(vis)}%;height:${pct(ve) - pct(vis)}%"><b>${toHHMM(i.s)}–${toHHMM(i.e)} ${esc(i.title)}</b>${esc(sub)}</div>`;
    }
    if (!items.length && !gaps.length) h += `<p class="empty" style="position:absolute;top:40%;left:12px">${esc(dowOf(d) === 0 ? t('sunday') : t('nothing'))}</p>`;
    if (d === v.date && v.min >= OPEN && v.min <= CLOSE) h += `<div class="nowl" style="top:${pct(v.min)}%" aria-label="${esc(t('now'))}"></div>`;
    $('#ptl').innerHTML = `<div class="tl" style="--hours:${hours}">${h}</div>`;
  } else {
    const w0 = weekStart(d);
    $('#pdate').textContent = `${fmtDate(w0, { day: 'numeric', month: 'short' })} – ${fmtDate(addDays(w0, 5), { day: 'numeric', month: 'short' })}`;
    let h = '<div></div>';
    for (let i = 0; i < 6; i++) { const dd = addDays(w0, i); h += `<div class="dh${dd === v.date ? ' today' : ''}">${esc(fmtDate(dd, { weekday: 'short' }))} ${+dd.slice(8)}</div>`; }
    h += `<div class="hrs">${[10, 12, 14, 16, 18, 20, 22].map((x) => `<span style="top:${pct(x * 60)}%">${x}</span>`).join('')}</div>`;
    for (let i = 0; i < 6; i++) {
      const dd = addDays(w0, i);
      const items = itemsFor(id, dd, E, S.bookings);
      h += `<button class="col${dd === v.date ? ' today' : ''}" data-day="${dd}" aria-label="${esc(fmtDate(dd, { weekday: 'long', day: 'numeric', month: 'long' }))}: ${items.length} ${esc(t('items'))}">${items.map((x) => `<span class="wb ${x.type}" style="top:${pct(Math.max(x.s, OPEN))}%;height:${Math.max(1, pct(Math.min(x.e, CLOSE)) - pct(Math.max(x.s, OPEN)))}%" title="${toHHMM(x.s)}–${toHHMM(x.e)} ${esc(x.title)}"></span>`).join('')}</button>`;
    }
    $('#ptl').innerHTML = `<div class="week" style="--hours:${hours}">${h}</div><p class="note">${esc(t('weekHint'))}</p>`;
  }
}

function fillTimes() {
  const opts = (from, to, sel) => { let o = ''; for (let m = from; m <= to; m += STEP) o += `<option value="${m}"${m === sel ? ' selected' : ''}>${toHHMM(m)}</option>`; return o; };
  const s = +$('#bstart').value || OPEN;
  $('#bstart').innerHTML = opts(OPEN, CLOSE - STEP, s);
  const e = Math.max(+$('#bend').value || s + 60, s + STEP);
  $('#bend').innerHTML = opts(s + STEP, CLOSE, Math.min(e, CLOSE));
}
function setSlot(a, b) {
  $('#bstart').value = a; fillTimes();
  $('#bend').value = Math.min(b, CLOSE); fillTimes();
}

async function submitBooking(ev) {
  ev.preventDefault();
  const req = { room: S.room, date: $('#bdate').value, start: +$('#bstart').value, end: +$('#bend').value, name: $('#bname').value.trim(), email: $('#bemail').value.trim(), purpose: $('#bpurpose').value.trim() };
  const errs = validateBooking(req, { events: S.events, bookings: S.bookings, now: tbilisiNow() });
  $('#berr').innerHTML = errs.map((e) => `<li>${esc(e)}</li>`).join('');
  if (errs.length) return;
  const mine = S.store?.mine();
  if (!mine) { $('#berr').innerHTML = `<li>${esc(t('notReady'))}</li>`; return; }
  ls.set('aiset.me', { name: req.name, email: req.email });
  const b = { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), room: req.room, date: req.date, start: req.start, end: req.end, name: req.name, email: req.email, purpose: req.purpose, created: Date.now() };
  const today = tbilisiNow().date;
  const keep = mine.filter((x) => x.date >= addDays(today, -7));
  $('#bsubmit').disabled = true;
  try {
    await S.store.save([...keep, b]);
    $('#bpurpose').value = '';
    toast(t('booked', { room: roomName(b.room), when: `${fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short' })} ${toHHMM(b.start)}–${toHHMM(b.end)}` }));
    S.pdate = b.date; S.pview = 'day'; renderPanel();
  } catch (e) {
    console.warn(e);
    $('#berr').innerHTML = `<li>${esc(t('saveFailed'))}</li>`;
  } finally { $('#bsubmit').disabled = false; }
}

async function cancelBooking(id, btn) {
  if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = t('sure'); btn.classList.add('red'); setTimeout(() => { if (btn.isConnected) { btn.dataset.sure = ''; btn.textContent = t('cancel'); btn.classList.remove('red'); } }, 4000); return; }
  const mine = S.store?.mine(); if (!mine) return;
  try { await S.store.save(mine.filter((x) => x.id !== id)); toast(t('cancelled')); } catch (e) { console.warn(e); toast(t('saveFailed')); }
}

/* ---------------- search / elevator ---------------- */
function runSearch(q) {
  const p = parseQuery(q, tbilisiNow());
  const box = $('#found');
  if (!p) { S.need = null; box.classList.remove('hidden'); box.innerHTML = `<span>${esc(t('searchHelp'))}</span><button class="x" data-clear>${esc(t('clear'))}</button>`; render(); return; }
  S.need = p; S.live = false; S.view = { date: p.date, min: p.start, dow: dowOf(p.date) }; syncWhen();
  const free = findFree(p.date, p.start, p.dur, evs(), S.bookings);
  const head = t('searchHead', { when: `${fmtDate(p.date, { weekday: 'short', day: 'numeric', month: 'short' })} ${toHHMM(p.start)}–${toHHMM(p.start + p.dur)}` });
  box.classList.remove('hidden');
  box.innerHTML = `<b>${esc(head)}</b>${free.length ? free.map((r) => `<button class="chip" data-open="${esc(r.id)}" data-date="${p.date}">${esc(roomName(r.id))}</button>`).join('') : `<span>${esc(t('noneFree'))}</span>`}<button class="x" data-clear>${esc(t('clear'))}</button>`;
  render();
}
function clearSearch() { S.need = null; $('#found').classList.add('hidden'); $('#q').value = ''; S.live = true; tick(); }

function goFloor(f) {
  S.floor = f;
  document.querySelectorAll('.floor').forEach((el) => el.classList.toggle('on', +el.dataset.f === f));
  document.querySelectorAll('.lift').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.f === f));
  placeCar();
  const el = $('#floor-' + f);
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  el.querySelector('.room')?.focus({ preventScroll: true });
}
function placeCar() {
  const car = $('#car'); if (!car) return;
  const f5 = $('#floor-5'), tgt = $('#floor-' + (S.floor || 1));
  car.style.setProperty('--fh', tgt.offsetHeight - 16 + 'px');
  car.style.transform = `translateY(${tgt.offsetTop - f5.offsetTop + 8}px)`;
}

/* ---------------- toast ---------------- */
let tt;
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => el.classList.remove('show'), 3200); }

/* ---------------- boot ---------------- */
function bind() {
  document.addEventListener('click', (e) => {
    const room = e.target.closest('.room'); if (room) return openRoom(room.dataset.room);
    const op = e.target.closest('[data-open]'); if (op) return openRoom(op.dataset.open, op.dataset.date);
    const cn = e.target.closest('[data-cancel]'); if (cn) return cancelBooking(cn.dataset.cancel, cn);
    const lf = e.target.closest('.lift'); if (lf) return goFloor(+lf.dataset.f);
    if (e.target.closest('[data-clear]')) return clearSearch();
    const gap = e.target.closest('[data-gap]');
    if (gap) { const [a, b] = gap.dataset.gap.split('-').map(Number); $('#bdate').value = S.pdate; setSlot(a, Math.min(b, a + 60)); $('#bname').value ? $('#bpurpose').focus() : $('#bname').focus(); $('#bform').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    const col = e.target.closest('[data-day]'); if (col) { S.pdate = col.dataset.day; S.pview = 'day'; $('#bdate').value = S.pdate; return renderPanel(); }
  });
  $('#prog').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.prog = b.dataset.v; ls.set('aiset.prog', S.prog); for (const x of $('#prog').children) x.setAttribute('aria-pressed', x === b); if (S.need) runSearch($('#q').value); else render(); });
  $('#freeonly').addEventListener('change', (e) => { S.freeOnly = e.target.checked; render(); });
  $('#vtime').addEventListener('input', (e) => { S.live = false; S.view = { ...S.view, date: $('#vdate').value || S.view.date, min: +e.target.value }; syncWhen(); render(); });
  $('#vdate').addEventListener('change', (e) => { if (!e.target.value) return; S.live = false; S.view = { date: e.target.value, min: +$('#vtime').value, dow: dowOf(e.target.value) }; syncWhen(); render(); });
  $('#live').addEventListener('click', () => { S.live = true; S.need = null; $('#found').classList.add('hidden'); tick(); });
  $('#search').addEventListener('submit', (e) => { e.preventDefault(); runSearch($('#q').value); });
  $('#pclose').addEventListener('click', closeRoom);
  $('#scrim').addEventListener('click', closeRoom);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && S.room) closeRoom();
    if (e.key === 'Tab' && S.room) { // keep focus inside the dialog
      const f = [...$('#panel').querySelectorAll('button,input,select')].filter((x) => !x.disabled && x.offsetParent);
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  });
  $('#pprev').addEventListener('click', () => { S.pdate = addDays(S.pdate, S.pview === 'day' ? (dowOf(S.pdate) === 1 ? -2 : -1) : -7); $('#bdate').value = S.pdate; renderPanel(); });
  $('#pnext').addEventListener('click', () => { S.pdate = addDays(S.pdate, S.pview === 'day' ? (dowOf(S.pdate) === 6 ? 2 : 1) : 7); $('#bdate').value = S.pdate; renderPanel(); });
  $('#ptoday').addEventListener('click', () => { S.pdate = tbilisiNow().date; $('#bdate').value = S.pdate; renderPanel(); });
  $('#pview').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.pview = b.dataset.v; renderPanel(); });
  $('#bdate').addEventListener('change', (e) => { if (e.target.value) { S.pdate = e.target.value; S.pview = 'day'; renderPanel(); } });
  $('#bstart').addEventListener('change', fillTimes);
  $('#bform').addEventListener('submit', submitBooking);
  window.addEventListener('hashchange', () => { const m = location.hash.match(/^#room-(.+)$/); if (m) { const id = m[1].replace('-', '.'); if (id !== S.room) openRoom(id); } });
  const ro = new ResizeObserver(placeCar); ro.observe($('#floors'));
}

async function loadSchedule() {
  try {
    const res = await fetch('schedule.json');
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    S.events = data.events; S.meta = data;
    const when = new Date(data.syncedAt);
    const ago = Math.round((Date.now() - when) / 36e5);
    $('#sync').textContent = t('synced', { when: when.toLocaleString(undefined, { timeZone: 'Asia/Tbilisi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) + (data.sample ? ` · ${t('sample')}` : '');
    if (ago > 72) $('#sync').textContent += ` · ${t('stale')}`;
    const n = (p) => data.events.filter((e) => e.p === p).length;
    $('#stats').innerHTML = [[data.events.length, t('sessions')], [n('BA'), 'BA'], [n('MA'), 'MA'], [data.sources.length, t('calendars')]].map(([a, b]) => `<div><b>${esc(a)}</b><span>${esc(b)}</span></div>`).join('');
    $('#src').textContent = t('srcText', { from: fmtDate(data.window.from, { day: 'numeric', month: 'short' }), to: fmtDate(data.window.to, { day: 'numeric', month: 'short', year: 'numeric' }) });
  } catch (e) {
    console.warn(e);
    S.events = [];
    $('#sync').textContent = t('loadFailed');
  }
}

{
  applyI18n();
  buildFloors();
  for (const x of $('#prog').children) x.setAttribute('aria-pressed', x.dataset.v === S.prog);
  bind();
  syncWhen();
  tick();
  setInterval(tick, 30000);
  loadSchedule().then(() => {
    render(); placeCar();
    const m = location.hash.match(/^#room-(.+)$/); if (m) openRoom(m[1].replace('-', '.'));
  });
  connectStore();
}
