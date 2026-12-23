import { ROOMS, OPEN, CLOSE, STEP, toHHMM, tbilisiNow, addDays, dowOf, weekStart, itemsFor, roomStatus, validateBooking, freeGaps, findFree, parseQuery, overlaps, cohortShort, cohortDay, cohortRooms, shortTitle, mergeSessions, examsAhead } from './logic.js';
import { t, applyI18n, fmtDate } from './i18n.js';
import { firebaseConfig } from './firebase-config.js';
import { setupSocial } from './social.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const FLOOR_LABEL = { 5: 'Fifth floor', 4: 'Fourth floor', 3: 'Third floor', 2: 'Second floor', 1: 'Ground floor' };
const S = {
  events: [], meta: null, bookings: [], me: null, store: null,
  live: true, view: tbilisiNow(), prog: ls.get('aiset.prog', 'all'), freeOnly: false, need: null, floor: null,
  room: null, pdate: null, pview: 'day',
  // 'guided' = the building drawn from the inside; 'simple' = the compact card view. Phones start on simple.
  vmode: ls.get('aiset.view', 'guided'),
  mfloor: ls.get('aiset.mfloor', 2), // phone: the floor the lift is on (2 = entrance)
};

let social = null; // the Communities and Chats tabs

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
  // With a Firebase config: Google sign-in (@iset.ge only) and Firestore. Otherwise the claude.ai database, or this browser.
  // On localhost, ?emulator uses Firebase's local emulators (npm run emulators) instead of the real project.
  const emu = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('emulator');
  const config = emu ? { projectId: 'demo-aiset', apiKey: 'demo-key', authDomain: 'localhost', emulator: true } : firebaseConfig;
  if (config) {
    try {
      const { firestoreStore } = await import('./firebase.js');
      const st = await firestoreStore(config, {
        onUser: (u) => { S.me = u?.uid || null; renderAuth(); storeReady(true); render(); social?.refresh(); },
        onData: (list) => { S.bookings = list; render(); },
        onError: (code) => toast(t(code)),
      });
      return useStore(st);
    } catch (e) { console.warn(e); toast(t('dbError')); }
  }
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
  social?.refresh();
}
function storeReady(ok) {
  const n = $('#storeNote');
  if (S.store?.kind === 'local') { n.innerHTML = t('localNote'); n.classList.remove('hidden'); }
  else if (ok) { n.classList.add('hidden'); }
  // Signed out on Firebase, the button stays on and starts sign-in instead.
  $('#bsubmit').disabled = !(S.store && (S.store.kind === 'firestore' || S.store.mine() !== null));
  renderAuth();
}
function renderAuth() {
  const fb = S.store?.kind === 'firestore', u = fb ? S.store.user() : null;
  const btn = $('#authbtn');
  btn.classList.toggle('hidden', !fb);
  btn.textContent = u ? `${u.name.split(' ')[0]} · ${t('signOut')}` : t('signIn');
  $('#bwho').classList.toggle('hidden', fb);
  $('#bas').classList.toggle('hidden', !fb);
  $('#bas').textContent = u ? t('bookingAs', { name: u.name, email: u.email }) : t('signInToBook');
  $('#bsubmit').textContent = fb && !u ? t('signInBtn') : t('confirm');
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
  $('#ftoggle span').textContent = `${fmtDate(v.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${toHHMM(v.min)}${S.live ? ' · ' + t('live') : ''}`;
}

/* ---------------- rendering ---------------- */
const roomName = (id) => { const r = ROOMS.find((x) => x.id === id); return r ? (r.kind === 'class' ? r.name : `${r.name}${/^\d/.test(r.id) ? ' ' + r.id : ''}`) : id; };
const roomNo = (r) => (/^\d/.test(r.id) ? r.id : r.id === 'CH' ? 'CH' : 'MZIA');
// Room status always counts every class (a room busy with any class is not free to book); the cohort chip adds that class's own lectures on top.
const evs = () => S.events;
const isPhone = () => matchMedia('(max-width:720px)').matches;
const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

function shortStatus(st, v) {
  const i = st.item;
  if (st.state === 'busy') return t('sBusy', { until: toHHMM(st.until) });
  if (st.state === 'soon') return t('sSoon', { at: toHHMM(i.s) });
  if (i) return t('sFreeTill', { at: toHHMM(i.s) });
  return v.min >= CLOSE ? t('sClosed') : t('sFree');
}
// The chosen class's lectures in this room today, short: "Math 1 lecture 9:00–10:45". Past ones fade; past ones go first when space is short.
function setCo(el, list, v, max) {
  let box = el.querySelector('.co');
  if (!list?.length) { box?.remove(); return ''; }
  if (!box) { box = document.createElement('span'); box.className = 'co'; el.insertBefore(box, el.querySelector('.st')); }
  const past = (e) => e.d < v.date || (e.d === v.date && e.e <= v.min), on = (e) => e.d === v.date && e.s <= v.min && v.min < e.e;
  let shown = [...list];
  while (shown.length > max && past(shown[0])) shown.shift();
  const more = shown.length - max; if (more > 0) shown = shown.slice(0, max);
  const line = (e) => `${shortTitle(e.t)} ${hm(e.s)}–${hm(e.e)}`;
  box.innerHTML = `<b>${esc(cohortShort(S.prog))}</b>` + shown.map((e) => `<span class="cl${past(e) ? ' past' : ''}${on(e) ? ' now' : ''}">${esc(line(e))}</span>`).join('') + (more > 0 ? `<span class="cl more">+${more}</span>` : '');
  const all = list.map(line).join(', ');
  box.title = all;
  return all;
}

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
        <button class="room ${r.kind === 'hall' ? 'hall' : ''}${r.kind === 'lab' || r.kind === 'meeting' ? ' named' : ''}" id="room-${r.id.replace('.', '-')}" data-room="${r.id}">
          ${r.kind === 'lab' || r.kind === 'meeting' ? `<span class="no">${esc(G_ROOMS[r.id]?.[3] || r.name)}</span><span class="nm">${esc(r.id)}</span>` : `<span class="no">${esc(roomNo(r))}</span><span class="nm">${esc(r.kind === 'class' ? t('room') : r.name)}</span>`}
          <span class="st"><i></i><span></span></span>
        </button>`).join('')}${f === 1 ? `<div class="door" aria-hidden="true">${esc(t('entrance'))}</div>` : ''}</div>
      <div class="shaft" aria-hidden="true">${f === 5 ? '<div class="car" id="car"></div>' : ''}</div>
    </div>`).join('');
  $('#lifts').innerHTML = fl.map((f) => `<button class="lift" data-f="${f}" aria-pressed="false" aria-label="${esc(t('floor' + f))}">${f}</button>`).join('');
  $('#lifts').dataset.label = t('floorL');
}

/* ---------------- guided view: the building drawn from the inside ---------------- */
// Grid: column 1 floor badges, 2–13 main block (12 columns), 14 lift, 15–16 lower right wing (floors 1–3). Row 1 = floor 5.
const G_ROOMS = {
  '5.8': [1, 2, 4, 'Meeting room', '5.8'], '5.2': [1, 4, 7], '5.1': [1, 7, 10], '5.5': [1, 11, 14],
  '4.4': [2, 11, 14], '3.13': [3, 16, 17], '2.2': [4, 15, 16, 'Computer lab', '2.2'], '2.8': [4, 16, 17],
  CH: [5, 2, 7, 'Conference hall', ''], MMA: [5, 7, 14, 'MZIA', 'Auditorium'], '1.5': [5, 16, 17],
};
const L = { cur: 2, target: 2, open: false, timer: null };

function buildGuided() {
  const at = (row, a, b) => `grid-row:${row};grid-column:${a}/${b}`;
  let h = '<div class="gface main"></div><div class="gface wing"></div><div class="gstreet"></div>';
  for (const f of [5, 4, 3, 2, 1]) {
    h += `<div class="gfl" data-f="${f}" style="grid-row:${6 - f}"></div>`;
    if (f <= 3) h += `<div class="gfl w" style="grid-row:${6 - f}"></div>`;
    h += `<button class="gbadge" data-gf="${f}" style="grid-row:${6 - f}" aria-label="${esc(t('floor' + f))}">${f}</button>`;
  }
  h += `<div class="gshaft" aria-hidden="true"><div class="gcar" id="gcar"><div class="cab"><i class="dl"></i><i class="dr"></i></div></div></div>`;
  h += `<div class="gplace" style="${at(1, 10, 11)}"><span>${esc(t('pHall'))}</span></div>`;
  h += `<div class="gplace" style="${at(2, 2, 11)}"><span>${esc(t('pLibrary'))}</span><div class="shelves">${'<div class="shelf"><i></i><i></i></div>'.repeat(4)}</div></div>`;
  h += `<div class="gplace" style="${at(3, 2, 4)}"><span>${esc(t('pAdmin'))}</span><div class="gdoor"></div></div>`;
  h += `<div class="gplace" style="${at(4, 2, 4)}"><span>${esc(t('pSecurity'))}</span><div class="booth"></div></div>`;
  h += `<div class="gplace" style="${at(4, 4, 14)};margin-bottom:0"><span>${esc(t('pLobby'))}</span>
    <svg class="gplant" viewBox="0 0 22 40" aria-hidden="true"><path d="M5 40 L7 24 L15 24 L17 40 Z" fill="#8a5a3e"/><ellipse cx="11" cy="15" rx="10" ry="12" fill="#6c9455"/><ellipse cx="8" cy="11" rx="4.5" ry="6" fill="#7ea866"/></svg>
    <div class="gentry"><span>${esc(t('entrance'))}</span></div></div>`;
  h += `<div class="gstud"><span>${esc(t('pStud'))}</span><svg viewBox="0 0 90 46" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    <rect x="2" y="20" width="32" height="13" rx="5" fill="#625d59"/><rect x="2" y="29" width="32" height="12" rx="4" fill="#736d68"/><rect x="0" y="24" width="7" height="18" rx="3.5" fill="#5a5551"/>
    <ellipse cx="42" cy="40" rx="8.5" ry="6" fill="#c9343c"/><ellipse cx="40" cy="37" rx="3.5" ry="1.8" fill="#dc5a5f"/>
    <ellipse cx="70" cy="26" rx="14" ry="3.4" fill="#8a7a6a"/><rect x="68.8" y="27" width="2.5" height="18" rx="1.2" fill="#3a3a3a"/>
    <g fill="#262626"><rect x="53" y="19" width="3.5" height="18" rx="1.7"/><rect x="53" y="33" width="9" height="3" rx="1.5"/><rect x="54" y="35" width="1.6" height="10" rx=".8"/><rect x="60" y="35" width="1.6" height="10" rx=".8"/><rect x="84" y="19" width="3.5" height="18" rx="1.7"/><rect x="79" y="33" width="9" height="3" rx="1.5"/><rect x="79.5" y="35" width="1.6" height="10" rx=".8"/><rect x="85.5" y="35" width="1.6" height="10" rx=".8"/></g></svg></div>`;
  for (const r of ROOMS) {
    const g = G_ROOMS[r.id]; if (!g) continue;
    const [row, a, b, name = r.id, sub = ''] = g;
    h += `<button class="groom room-g" id="g-room-${r.id.replace('.', '-')}" data-room="${r.id}" style="${at(row, a, b)};--i:${6 - row}">
      <span class="no">${esc(name)}</span>${sub ? `<span class="nm">${esc(sub)}</span>` : ''}<span class="st"><i></i><span></span></span></button>`;
  }
  $('#gb').innerHTML = h;
  liftPlace(false);
  setTimeout(() => liftDoors(true), 400);
}

const gFloor = (f) => document.querySelector(`#gb .gfl[data-f="${f}"]:not(.w)`);
function liftPlace(animate, f = L.target, dur = 0.8) {
  const car = $('#gcar'), fl = gFloor(f), shaft = car?.parentElement;
  if (!car || !fl || !fl.offsetHeight) return;
  car.style.transition = animate ? `transform ${dur}s cubic-bezier(.5,0,.3,1)` : 'none';
  car.style.height = fl.offsetHeight + 'px';
  car.style.transform = `translateY(${fl.offsetTop - shaft.offsetTop}px)`;
}
function liftDoors(open) { L.open = open; $('#gcar')?.classList.toggle('open', open); document.querySelectorAll('.gbadge').forEach((b) => b.classList.toggle('on', open && +b.dataset.gf === L.cur)); }
function liftTo(f) {
  if (f === L.target) return;
  L.target = f; clearTimeout(L.timer);
  const ride = () => { const d = Math.max(0.35, Math.abs(f - L.cur) * 0.4); liftPlace(true, f, d); L.timer = setTimeout(() => { L.cur = f; liftDoors(true); }, d * 1000); };
  if (L.open) { liftDoors(false); L.timer = setTimeout(ride, 420); } else ride();
}
function liftFollow(e) {
  for (const f of [5, 4, 3, 2, 1]) { const r = gFloor(f).getBoundingClientRect(); if (e.clientY >= r.top - 5 && e.clientY <= r.bottom + 5) return liftTo(f); }
}

function setView(m) {
  S.vmode = m === 'simple' ? 'simple' : 'guided'; ls.set('aiset.view', S.vmode);
  for (const b of $('#viewsw').children) b.setAttribute('aria-pressed', b.dataset.v === S.vmode);
  $('#gwrap').classList.toggle('hidden', S.vmode !== 'guided');
  $('#stage').classList.toggle('hidden', S.vmode === 'guided');
  if (S.vmode === 'guided') liftPlace(false); else placeCar();
}

/* ---------------- phone: one floor at a time ---------------- */
// Same look as the guided building, but only the floor you ride the lift to. Places that can't be booked are small tiles.
const M_FLOORS = {
  5: { items: ['5.8', '5.2', '5.1', '5.5'], places: [['pHall', '']] },
  4: { items: ['4.4'], places: [['pLibrary', 'shelves']] },
  3: { items: ['3.13'], places: [['pAdmin', 'door']] },
  2: { items: ['2.2', '2.8'], places: [['pLobby', 'entry'], ['pSecurity', 'booth']] },
  1: { items: ['MMA', 'CH', '1.5'], places: [['pStud', 'stud']] },
};
function buildMobile() {
  const deco = { shelves: `<div class="shelves">${'<div class="shelf"><i></i><i></i></div>'.repeat(2)}</div>`, door: '<div class="gdoor"></div>', booth: '<div class="booth"></div>', entry: '<div class="mentry"></div>', stud: '<div class="msofa"><i></i><b></b></div>', '': '' };
  let nav = '', fl = '';
  for (const f of [5, 4, 3, 2, 1]) {
    nav += `<button class="mstop" data-mf="${f}" aria-pressed="false"><b>${f}</b><small></small></button>`;
    const { items, places } = M_FLOORS[f];
    fl += `<div class="mfloor hidden" data-mfl="${f}"><h3>${esc(t('floor' + f))}</h3><div class="mgrid">` +
      items.map((id) => { const g = G_ROOMS[id] || []; const [, , , name = id, sub = ''] = g;
        return `<button class="groom mroom" id="m-room-${id.replace('.', '-')}" data-room="${id}"><span class="no">${esc(name)}</span>${sub ? `<span class="nm">${esc(sub)}</span>` : ''}<span class="st"><i></i><span></span></span></button>`; }).join('') +
      places.map(([k, d]) => `<div class="mplace"><span>${esc(t(k))}</span>${deco[d]}</div>`).join('') + '</div></div>';
  }
  $('#gm').innerHTML = `<div class="mnav" role="group" aria-label="${esc(t('pLift'))}"><span class="mshaft"><i id="mcar"></i></span>${nav}</div><div class="mfloors">${fl}</div>`;
  showFloorM(S.mfloor);
}
function showFloorM(f) {
  $('.mfloors')?.style.setProperty('--dir', f < S.mfloor ? 1 : -1);
  S.mfloor = f; ls.set('aiset.mfloor', f);
  document.querySelectorAll('.mfloor').forEach((x) => x.classList.toggle('hidden', +x.dataset.mfl !== f));
  document.querySelectorAll('.mstop').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.mf === f));
  const car = $('#mcar'); if (car) car.style.transform = `translateX(${(5 - f) * 100}%)`;
}
function renderMobileNav(v, rooms) {
  for (const b of document.querySelectorAll('.mstop')) {
    const f = +b.dataset.mf, ids = M_FLOORS[f].items;
    const free = ids.filter((id) => document.getElementById('m-room-' + id.replace('.', '-'))?.classList.contains('free')).length;
    b.querySelector('small').textContent = t('nFree', { n: free });
    b.classList.toggle('mine', ids.some((id) => (rooms[id] || []).some((e) => e.e > v.min || e.d > v.date)));
  }
}

/* ---------------- class chips ---------------- */
// Newest three BA classes up front; everything else (BA27, MA Economics, MA Finance) behind "More".
function buildCohorts() {
  const cs = (S.meta?.sources || []).map((s) => s.cohort);
  if (S.prog !== 'all' && !cs.includes(S.prog)) S.prog = 'all';
  const ba = cs.filter((c) => /^BA/i.test(c)).sort().reverse();
  const main = ba.slice(0, 3), rest = cs.filter((c) => !main.includes(c));
  const chip = (c) => `<button data-v="${esc(c)}" title="${esc(c)}">${esc(cohortShort(c))}</button>`;
  $('#prog').innerHTML = `<button data-v="all">${esc(t('all'))}</button>` + main.map(chip).join('') +
    (rest.includes(S.prog) ? chip(S.prog) : '') +
    (rest.length ? `<button class="morebtn" data-more aria-expanded="false" aria-haspopup="true">${esc(t('more'))} ▾</button>` : '');
  $('#cmenu').innerHTML = rest.map((c) => `<button data-v="${esc(c)}" aria-pressed="${c === S.prog}"><b>${esc(cohortShort(c))}</b> ${esc(c)}</button>`).join('');
  for (const x of $('#prog').children) if (x.dataset.v) x.setAttribute('aria-pressed', x.dataset.v === S.prog);
}
function pickCohort(c) {
  S.prog = c; ls.set('aiset.prog', c);
  $('#cmenu').classList.add('hidden');
  buildCohorts();
  if (S.need) runSearch($('#q').value); else render();
  // On a phone, ride to the floor of the class's next lecture.
  if (c !== 'all' && isPhone()) { const v = nowView(); const next = cohortDay(S.events, c, v.date).find((e) => e.e > v.min); if (next) showFloorM(ROOMS.find((r) => r.id === next.r)?.floor || S.mfloor); }
}
function renderCohortNote(v, rooms) {
  const box = $('#cday');
  const none = S.prog !== 'all' && !Object.keys(rooms).length;
  // Exams at TSU, online classes and classes with no room yet have no card in the building, so they are listed here.
  const away = S.prog === 'all' ? [] : mergeSessions(cohortDay(S.meta?.elsewhere || [], S.prog, v.date));
  box.classList.toggle('hidden', !none && !away.length);
  if (away.length) box.innerHTML = `<b>${esc(t('awayH', { c: cohortShort(S.prog) }))}</b>` + away.map((e) => `<span class="aw${e.e <= v.min ? ' past' : ''}">${esc(hm(e.s))}–${esc(hm(e.e))} ${esc(shortTitle(e.t))}${/holiday/i.test(e.t) ? '' : ` · ${esc(e.r || t('noRoom'))}`}</span>`).join('');
  else if (none) box.textContent = t('cohortNone', { c: cohortShort(S.prog), d: fmtDate(v.date, { weekday: 'short', day: 'numeric', month: 'short' }) });
}
// One line with the next exam; tapping it opens the rest. Counted from today, whatever day is being viewed.
let examsHtml = '';
function renderExams() {
  const list = S.prog === 'all' ? [] : examsAhead([...S.events, ...(S.meta?.elsewhere || [])], S.prog, tbilisiNow());
  const today = tbilisiNow().date;
  const row = (e) => `<b>${esc(e.d === today ? t('today') : fmtDate(e.d, { weekday: 'short', day: 'numeric', month: 'short' }))}, ${esc(hm(e.s))}</b> ${esc(shortTitle(e.t))} · ${esc(ROOMS.some((r) => r.id === e.r) ? roomName(e.r) : e.r || t('noRoom'))}`;
  const html = !list.length ? '' : `<summary><span><small>${esc(t('nextExam', { c: cohortShort(S.prog) }))}</small>${row(list[0])}</span>${list.length > 1 ? `<i>${esc(t('moreN', { n: list.length - 1 }))}</i>` : ''}</summary>` + list.slice(1).map((e) => `<p>${row(e)}</p>`).join('');
  if (html === examsHtml) return;
  examsHtml = html;
  $('#exams').innerHTML = html;
  $('#exams').open = false;
  $('#exams').classList.toggle('hidden', !html);
  $('#exams').classList.toggle('single', list.length < 2);
}

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const pop = (el) => { if (!calm.matches) el.animate([{ scale: 0.94 }, { scale: 1.03, offset: 0.5 }, { scale: 1 }], { duration: 380, easing: 'ease-out' }); };

function render() {
  if (!S.events) return;
  const v = nowView();
  const E = evs();
  const freeSet = S.need ? new Set(findFree(S.need.date, S.need.start, S.need.dur, E, S.bookings).map((r) => r.id)) : null;
  const rooms = S.prog === 'all' ? {} : cohortRooms(S.events, S.prog, v.date);
  for (const r of ROOMS) {
    const st = roomStatus(r.id, v, E, S.bookings);
    const { cls, txt } = statusText(st, v);
    const mineToday = S.bookings.some((b) => b.owner === S.me && b.room === r.id && b.date === v.date && b.end > v.min);
    const key = r.id.replace('.', '-');
    for (const [el, stxt, max] of [[document.getElementById('room-' + key), txt, 2], [document.getElementById('g-room-' + key), shortStatus(st, v), 2], [document.getElementById('m-room-' + key), shortStatus(st, v), 4]]) {
      if (!el) continue;
      if (el.classList.contains('free') !== (cls === 'free') && /free|busy|soon/.test(el.className)) pop(el);
      el.classList.remove('busy', 'soon', 'free', 'dim', 'match');
      el.classList.add(cls);
      if (S.freeOnly && cls !== 'free') el.classList.add('dim');
      if (freeSet) el.classList.add(freeSet.has(r.id) ? 'match' : 'dim');
      el.querySelector('.st span').textContent = stxt;
      el.title = txt;
      const co = setCo(el, rooms[r.id], v, max);
      let tag = el.querySelector('.mine');
      if (mineToday && !tag) { tag = document.createElement('span'); tag.className = 'mine'; tag.textContent = t('yours'); el.appendChild(tag); }
      if (!mineToday && tag) tag.remove();
      el.setAttribute('aria-label', `${roomName(r.id)}, ${t('floorN', { n: r.floor })}. ${txt}${co ? `. ${cohortShort(S.prog)}: ${co}` : ''}`);
    }
  }
  renderMobileNav(v, rooms);
  renderCohortNote(v, rooms);
  renderExams();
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
  const fb = S.store?.kind === 'firestore', u = fb ? S.store.user() : null;
  if (fb && !u) { S.store.signIn(); return; }
  const req = { room: S.room, date: $('#bdate').value, start: +$('#bstart').value, end: +$('#bend').value, name: fb ? u.name : $('#bname').value.trim(), email: fb ? u.email : $('#bemail').value.trim(), purpose: $('#bpurpose').value.trim() };
  const errs = validateBooking(req, { events: S.events, bookings: S.bookings, now: tbilisiNow() });
  $('#berr').innerHTML = errs.map((e) => `<li>${esc(e)}</li>`).join('');
  if (errs.length) return;
  const mine = S.store?.mine();
  if (!mine) { $('#berr').innerHTML = `<li>${esc(t('notReady'))}</li>`; return; }
  if (!fb) ls.set('aiset.me', { name: req.name, email: req.email });
  const b = { id: Math.random().toString(36).slice(2, 10) + Date.now().toString(36), room: req.room, date: req.date, start: req.start, end: req.end, name: req.name, email: req.email, purpose: req.purpose, created: Date.now() };
  const today = tbilisiNow().date;
  const keep = mine.filter((x) => x.date >= addDays(today, -7));
  $('#bsubmit').disabled = true;
  try {
    if (S.store.add) await S.store.add(b); else await S.store.save([...keep, b]);
    $('#bpurpose').value = '';
    toast(t('booked', { room: roomName(b.room), when: `${fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short' })} ${toHHMM(b.start)}–${toHHMM(b.end)}` }));
    S.pdate = b.date; S.pview = 'day'; renderPanel();
  } catch (e) {
    console.warn(e);
    $('#berr').innerHTML = `<li>${esc(t(e.code === 'taken' ? 'taken' : 'saveFailed'))}</li>`;
  } finally { $('#bsubmit').disabled = false; }
}

async function cancelBooking(id, btn) {
  if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = t('sure'); btn.classList.add('red'); setTimeout(() => { if (btn.isConnected) { btn.dataset.sure = ''; btn.textContent = t('cancel'); btn.classList.remove('red'); } }, 4000); return; }
  const mine = S.store?.mine(); if (!mine) return;
  try { if (S.store.remove) await S.store.remove(id); else await S.store.save(mine.filter((x) => x.id !== id)); toast(t('cancelled')); } catch (e) { console.warn(e); toast(t('saveFailed')); }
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
    const room = e.target.closest('.room, .groom'); if (room) return openRoom(room.dataset.room);
    const ms = e.target.closest('[data-mf]'); if (ms) return showFloorM(+ms.dataset.mf);
    const gb = e.target.closest('[data-gf]'); if (gb) return liftTo(+gb.dataset.gf);
    const vw = e.target.closest('#viewsw button'); if (vw) return setView(vw.dataset.v);
    const op = e.target.closest('[data-open]'); if (op) return openRoom(op.dataset.open, op.dataset.date);
    const cn = e.target.closest('[data-cancel]'); if (cn) return cancelBooking(cn.dataset.cancel, cn);
    const lf = e.target.closest('.lift'); if (lf) return goFloor(+lf.dataset.f);
    if (e.target.closest('[data-clear]')) return clearSearch();
    const gap = e.target.closest('[data-gap]');
    if (gap) { const [a, b] = gap.dataset.gap.split('-').map(Number); $('#bdate').value = S.pdate; setSlot(a, Math.min(b, a + 60)); $('#bname').value ? $('#bpurpose').focus() : $('#bname').focus(); $('#bform').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
    const col = e.target.closest('[data-day]'); if (col) { S.pdate = col.dataset.day; S.pview = 'day'; $('#bdate').value = S.pdate; return renderPanel(); }
  });
  $('#prog').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.more !== undefined) { const m = $('#cmenu'); const open = m.classList.toggle('hidden') === false; b.setAttribute('aria-expanded', open); if (open) m.querySelector('button')?.focus(); return; }
    pickCohort(b.dataset.v);
  });
  $('#cmenu').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pickCohort(b.dataset.v); });
  document.addEventListener('click', (e) => { if (!e.target.closest('#cmenu, [data-more]')) $('#cmenu').classList.add('hidden'); });
  $('#ftoggle').addEventListener('click', () => { const open = $('.bar').classList.toggle('fopen'); $('#ftoggle').setAttribute('aria-expanded', open); });
  $('#freeonly').addEventListener('change', (e) => { S.freeOnly = e.target.checked; render(); });
  $('#vtime').addEventListener('input', (e) => { S.live = false; S.view = { ...S.view, date: $('#vdate').value || S.view.date, min: +e.target.value }; syncWhen(); render(); });
  $('#vdate').addEventListener('change', (e) => { if (!e.target.value) return; S.live = false; S.view = { date: e.target.value, min: +$('#vtime').value, dow: dowOf(e.target.value) }; syncWhen(); render(); });
  $('#live').addEventListener('click', () => { S.live = true; S.need = null; $('#found').classList.add('hidden'); tick(); });
  $('#search').addEventListener('submit', (e) => { e.preventDefault(); runSearch($('#q').value); });
  $('#pclose').addEventListener('click', closeRoom);
  $('#authbtn').addEventListener('click', () => { if (!S.store?.signIn) return; if (S.store.user()) S.store.signOut(); else S.store.signIn(); });
  $('#scrim').addEventListener('click', closeRoom);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') $('#cmenu').classList.add('hidden');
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
  new ResizeObserver(() => liftPlace(false)).observe($('#gb'));
  $('#gb').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') liftFollow(e); });
  $('#gb').addEventListener('pointerdown', liftFollow);
}

async function loadSchedule() {
  try {
    const res = await fetch('schedule.json');
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    S.events = data.events; S.meta = data;
    const when = new Date(data.syncedAt);
    const ago = (Date.now() - when) / 36e5;
    // The schedule refreshes every 30 minutes, 09:00–23:00 Tbilisi (redeployed at least every 2 hours), and not overnight.
    const hour = +new Date().toLocaleString('en-GB', { timeZone: 'Asia/Tbilisi', hour: '2-digit', hour12: false });
    const staleAfter = hour >= 10 && hour < 23 ? 4 : 13;
    $('#sync').textContent = t('synced', { when: when.toLocaleString(undefined, { timeZone: 'Asia/Tbilisi', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) + (data.sample ? ` · ${t('sample')}` : '');
    if (ago > staleAfter) $('#sync').textContent += ` · ${t('stale')}`;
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
  buildGuided();
  buildMobile();
  setView(S.vmode);
  for (const x of $('#prog').children) x.setAttribute('aria-pressed', x.dataset.v === S.prog);
  bind();
  syncWhen();
  tick();
  setInterval(tick, 30000);
  social = setupSocial({ S, esc, toast });
  loadSchedule().then(() => {
    buildCohorts();
    social.refresh();
    $('#gsync').textContent = $('#sync').textContent;
    // ?class=BA29 (the iPhone widget links here): pick that class.
    const qc = (new URLSearchParams(location.search).get('class') || '').toUpperCase();
    const full = qc && (S.meta?.sources || []).map((x) => x.cohort).find((c) => cohortShort(c) === qc);
    if (full) { S.prog = full; ls.set('aiset.prog', full); buildCohorts(); }
    if (S.prog !== 'all' && isPhone()) pickCohort(S.prog);
    render(); placeCar(); liftPlace(false);
    const m = location.hash.match(/^#room-(.+)$/); if (m) openRoom(m[1].replace('-', '.'));
  });
  connectStore();
  setupInstall();
}

/* ---------------- installable app ---------------- */
function setupInstall() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('service worker', e));
  }
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return;
  // Android / desktop Chrome and Edge: offer their own install dialog from a header button.
  let prompt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; $('#installbtn').classList.remove('hidden'); });
  $('#installbtn').addEventListener('click', async () => { if (!prompt) return; prompt.prompt(); await prompt.userChoice; prompt = null; $('#installbtn').classList.add('hidden'); });
  window.addEventListener('appinstalled', () => $('#installbtn').classList.add('hidden'));
  // iPhone / iPad Safari has no install dialog: a one-line hint, until dismissed.
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !ls.get('aiset.iosHintDone', false)) $('#ioshint').classList.remove('hidden');
  $('#iosx').addEventListener('click', () => { ls.set('aiset.iosHintDone', true); $('#ioshint').classList.add('hidden'); });
}
