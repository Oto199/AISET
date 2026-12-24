// The Matrix page, kept to two questions: "I am in this semester and failed these, what now?" and "what does this subject need?".
// The whole matrix is a third, plain view. The semester and the failed subjects are kept in this browser only.
import { COURSES, MAX_ECTS, NORMAL_ECTS, course, needsOf, blockedBy, plan, semesterOf, termOf, addFailed, findSubjects } from './matrix-logic.js';
import { tbilisiNow } from './logic.js';
import { decrypt } from './fx.js';
import { t } from './i18n.js';

const $ = (s) => document.querySelector(s), KEY = 'aiset.matrix', NS = 'http://www.w3.org/2000/svg';
const still = matchMedia('(prefers-reduced-motion: reduce)'), wide = matchMedia('(min-width:1300px)');
const TOP = ['Principles of Microeconomics', 'Calculus 1', 'Microeconomics 1', 'Statistics for Economists', 'Academic Writing']; // offered before you type

export function setupMatrix({ S, esc }) {
  let mode = 'plan', me = null, what = false, built = false, sem = 1, saved = load();
  const chips = new Map(), cols = [], term = () => termOf(tbilisiNow().date);
  function load() {
    try { const m = JSON.parse(localStorage.getItem(KEY)) || {}; return { sem: m.sem >= 1 && m.sem <= 8 ? m.sem : null, term: +m.term || 0, failed: (Array.isArray(m.failed) ? m.failed : []).filter(course) }; } catch { return { sem: null, term: 0, failed: [] }; }
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };
  // The semester you chose moves on by itself with the calendar; before you choose, it comes from your class.
  const current = () => (saved.sem ? Math.max(1, Math.min(8, saved.sem + term() - saved.term)) : semesterOf(S.cls, tbilisiNow().date) || 1);

  function build() {
    built = true;
    const map = $('#mxmap');
    for (let s = 1; s <= 14; s++) {
      const col = document.createElement('section'); col.className = 'mxsem'; col.style.setProperty('--c', s - 1);
      col.innerHTML = `<h3><b>${esc(t('mxSem', { n: s }))}</b><small>${esc(t('mxYear', { n: Math.ceil(s / 2) }))}</small><em></em></h3><div class="mxlist"></div>`;
      map.append(col); cols.push(col);
    }
    for (const c of COURSES) {
      const b = document.createElement('button'); b.type = 'button'; b.dataset.n = c.name;
      b.innerHTML = `<b>${esc(c.name)}</b>${c.kind === 'O' ? '' : `<small>${esc(t('mxKind' + c.kind))}</small>`}<span class="mxm" hidden></span><span class="vh"></span>`;
      chips.set(c.name, b);
    }
    map.addEventListener('click', (e) => { const b = e.target.closest('.mxc'); if (b) open(b.dataset.n); });
    new ResizeObserver(() => lines(false)).observe(map); document.fonts?.ready.then(() => lines(false));
    $('#mxmode').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.v !== mode) { mode = b.dataset.v; what = false; draw(); } });

    $('#mxsems').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<button type="button" data-s="${n}" aria-label="${esc(t('mxSem', { n }))}">${n}</button>`).join('');
    $('#mxsems').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      saved.sem = +b.dataset.s; saved.term = term(); saved.failed = saved.failed.filter((n) => course(n).sem <= saved.sem); save(); draw();
    });
    $('#mxfailed').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { saved.failed = saved.failed.filter((n) => n !== b.dataset.n); save(); draw(); $('#mxfailq').focus({ preventScroll: true }); } });
    $('#mxtop').innerHTML = TOP.map((n) => `<button type="button" class="mxpill" data-n="${esc(n)}">${esc(n)}</button>`).join('');
    $('#mxtop').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) open(b.dataset.n); });
    $('#mxwhat').addEventListener('click', () => { what = !what; draw(); });
    // You can only have failed something you have reached, and not something that waits for a subject you failed.
    picker($('#mxfailq'), () => { const no = new Set(saved.failed.flatMap((n) => [n, ...blockedBy(n)])); return COURSES.filter((c) => c.sem <= sem && !no.has(c.name)).sort((a, b) => b.sem - a.sem); }, (n) => { saved.failed = addFailed(saved.failed, n); save(); draw(); });
    picker($('#mxfindq'), () => COURSES, open);
  }

  // A search box with its list. Arrow keys move, Enter takes the marked one or the first.
  function picker(input, from, take) {
    const box = input.parentElement.querySelector('.mxopts'); let at = -1, list = [];
    const show = () => {
      list = findSubjects(from(), input.value); at = -1; input.removeAttribute('aria-activedescendant');
      box.innerHTML = list.map((c, i) => `<li role="option" id="${box.id}-${i}" aria-selected="false" data-n="${esc(c.name)}" style="--r:${Math.min(i, 8)}"><b>${esc(c.name)}</b><small>${esc(t('mxSem', { n: c.sem }))}</small></li>`).join('') || `<li class="none">${esc(t('mxNone'))}</li>`;
      box.hidden = false; input.setAttribute('aria-expanded', 'true');
    };
    const hide = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); };
    const choose = (n) => { input.value = ''; hide(); take(n); };
    input.addEventListener('focus', show); input.addEventListener('click', () => { if (box.hidden) show(); }); input.addEventListener('input', show); input.addEventListener('blur', hide);
    box.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') e.preventDefault(); }); // keep the focus until the click
    box.addEventListener('mousedown', (e) => e.preventDefault());
    box.addEventListener('click', (e) => { const li = e.target.closest('[data-n]'); if (li) { choose(li.dataset.n); input.blur(); } });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hide();
      else if (e.key === 'Enter') { e.preventDefault(); const c = list[Math.max(0, at)]; if (c && !box.hidden) choose(c.name); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (box.hidden) show(); if (!list.length) return;
        box.children[at]?.setAttribute('aria-selected', 'false'); at = (at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + list.length) % list.length;
        const li = box.children[at]; li.setAttribute('aria-selected', 'true'); input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' });
      }
    });
  }
  function open(name) {
    mode = 'find'; me = name; what = false; draw(); decrypt($('#mxname'));
    const y = $('#mxmode').getBoundingClientRect().top; if (y < 0) scrollBy({ top: y - 84, behavior: still.matches ? 'instant' : 'smooth' });
  }

  const num = (el, to) => { // count up, or down
    const from = +el.dataset.v || 0; el.dataset.v = to; if (from === to || still.matches) { el.textContent = to; return; }
    const t0 = performance.now(), step = (now) => { if (+el.dataset.v !== to) return; const p = Math.min(1, (now - t0) / 700); el.textContent = Math.round(from + (to - from) * (1 - (1 - p) ** 3)); if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  };
  const tell = (el, text) => { if (el.textContent !== text) { el.textContent = text; if (text && !still.matches) el.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0' }], { duration: 320, easing: 'ease-out' }); } };
  const heavy = (P) => P.heavy.filter((s) => s >= sem).map((s) => t('mxHeavy', { s, n: P.load[s] })).join(', ');

  // Why the plan is long or heavy: a year lost to the credit limit alone is said so, because that limit is an estimate.
  const why = (P, opts) => (P.year > 4 ? (plan({ ...opts, limit: Infinity }).year < P.year ? t('mxLimit', { n: MAX_ECTS }) : '') : heavy(P) ? t('mxTight', { s: heavy(P) }) : '');

  let up = new Set(), down = new Set(), seen = new Set(); // for the lines: before the subject, after it, and all that is shown
  function draw() {
    sem = current();
    const failed = mode === 'plan' ? saved.failed : mode === 'find' && what && me ? [me] : [];
    const opts = { failed, now: mode === 'plan' ? sem : 1 }, P = plan(opts), moved = new Set(P.moved), map = $('#mxmap');
    for (const b of $('#mxmode').children) b.setAttribute('aria-pressed', b.dataset.v === mode);
    for (const m of ['plan', 'find']) $('#mx-' + m).classList.toggle('hidden', m !== mode);

    if (mode === 'plan') {
      for (const b of $('#mxsems').children) b.setAttribute('aria-pressed', +b.dataset.s === sem);
      const html = failed.map((n) => `<button type="button" class="mxpill bad" data-n="${esc(n)}" aria-label="${esc(t('mxRemove', { x: n }))}">${esc(n)}<i aria-hidden="true">×</i></button>`).join('');
      if ($('#mxfailed').innerHTML !== html) $('#mxfailed').innerHTML = html;
      num($('#mxyr'), P.year); $('#mxres').classList.toggle('bad', P.year > 4);
      tell($('#mxhead'), !failed.length ? t('mxOnTrack') : P.year > 4 ? t('mxYear5', { n: P.year }) : t('mxFine'));
      tell($('#mxsay'), !failed.length ? t('mxAddFailed') : [failed.map((n) => t('mxRetakeX', { x: n, s: P.at[n] })).join(' '), why(P, opts)].filter(Boolean).join(' '));
      up = new Set(); down = moved; seen = new Set([...failed, ...moved]);
    } else if (mode === 'find') {
      up = me ? needsOf(me) : new Set(); down = me ? blockedBy(me) : new Set(); seen = new Set(me ? [...up, me, ...down] : []);
      $('#mxgot').classList.toggle('hidden', !me); $('#mxtopw').classList.toggle('hidden', !!me);
      if (me) {
        const c = course(me); $('#mxname').textContent = me; $('#mxinfo').textContent = [t('mxSem', { n: c.sem }), t('mxKind' + c.kind), `${c.ects} ECTS`].join(' · ');
        num($('#mxup'), up.size); num($('#mxdown'), down.size);
        $('#mxwhat').setAttribute('aria-pressed', what); $('#mxwhat').innerHTML = `<span>${esc(t(what ? 'mxBack' : 'mxWhat'))}</span>`;
        const n = P.moved.filter((x) => x !== me).length;
        tell($('#mxiff'), what ? [t('mxRetake', { s: P.at[me] }), n ? t(n === 1 ? 'mxMoves1' : 'mxMoves', { n }) : t('mxMoves0'), P.year > 4 ? t('mxYear5', { n: P.year }) : t('mxFine'), why(P, opts)].filter(Boolean).join(' ') : '');
        $('#mxiff').classList.toggle('bad', what && P.year > 4);
      }
    } else { up = down = new Set(); seen = new Set(COURSES.map((c) => c.name)); }

    const fold = mode !== 'all', focus = document.activeElement;
    const before = new Map([...chips].map(([n, b]) => [n, b.isConnected && b.offsetParent ? [b.offsetLeft, b.offsetTop] : null]));
    map.classList.toggle('fold', fold); map.classList.toggle('hidden', !seen.size); let shown = 0;
    cols.forEach((col, i) => {
      const s = i + 1, here = COURSES.filter((c) => P.at[c.name] === s && seen.has(c.name)), list = col.querySelector('.mxlist'), want = here.map((c) => chips.get(c.name));
      if (want.length !== list.children.length || want.some((b, k) => list.children[k] !== b)) list.replaceChildren(...want);
      want.forEach((b, k) => b.style.setProperty('--r', k));
      col.hidden = !want.length; if (want.length) shown++; col.classList.toggle('now', s === sem && mode !== 'find'); col.classList.toggle('extra', s > 8);
      const n = P.load[s] || 0, hot = failed.length > 0 && n > NORMAL_ECTS, tag = col.querySelector('em'); tag.textContent = hot ? `${n} ECTS` : s === sem && mode !== 'find' ? t('now') : ''; tag.classList.toggle('hot', hot);
    });
    map.style.setProperty('--n', shown);
    for (const c of COURSES) {
      const b = chips.get(c.name), n = c.name, main = mode === 'find' ? n === me : failed.includes(n), role = main ? 'me' : up.has(n) ? 'need' : down.has(n) ? 'block' : '';
      b.className = `mxc k${c.kind} ${role}`;
      const m = b.querySelector('.mxm'); m.hidden = P.at[n] === c.sem; m.textContent = m.hidden ? '' : t('mxWas', { n: c.sem });
      b.querySelector('.vh').textContent = role === 'need' || role === 'block' ? t('mxA_' + role) : failed.includes(n) ? t('mxA_failed') : '';
    }
    if (focus?.isConnected && focus !== document.activeElement && focus.classList.contains('mxc')) focus.focus({ preventScroll: true });
    $('#mxkey').classList.toggle('hidden', !(mode === 'find' && me));
    lines(true);
    // Subjects glide from where they were to where they are now; new ones pop in, one semester after another.
    if (!still.matches && document.body.dataset.tab === 'matrix') for (const [n, b] of chips) {
      const a = before.get(n); if (!b.offsetParent) continue;
      if (!a) { b.animate([{ opacity: 0, scale: 0.8, translate: '0 18px' }, { opacity: 1, scale: 1, translate: '0 0' }], { duration: 460, delay: P.at[n] * 45, easing: 'cubic-bezier(.2,1.2,.35,1)', fill: 'backwards' }); continue; }
      const dx = a[0] - b.offsetLeft, dy = a[1] - b.offsetTop; if (dx || dy) b.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], { duration: 620, easing: 'cubic-bezier(.2,1.12,.35,1)' });
    }
  }

  // The tree's branches: drawn in one after another, then a light runs along each toward what it unlocks.
  function lines(grow) {
    const svg = $('#mxlines'); if (!built) return; svg.replaceChildren(); if (mode === 'all' || !seen.size || !$('#mxmap').offsetWidth) return;
    let i = 0;
    for (const c of COURSES) for (const p of c.needs) {
      if (!seen.has(c.name) || !seen.has(p)) continue;
      const need = up.has(p) && (c.name === me || up.has(c.name)); if (!need && up.has(p)) continue; // what else those subjects unlock is not this tree
      const a = chips.get(p), b = chips.get(c.name); let d;
      if (wide.matches) { const x = a.offsetLeft + a.offsetWidth, y = a.offsetTop + a.offsetHeight / 2, X = b.offsetLeft, Y = b.offsetTop + b.offsetHeight / 2, k = Math.max(18, (X - x) / 2); d = `M${x} ${y}C${x + k} ${y} ${X - k} ${Y} ${X} ${Y}`; }
      else { const x = a.offsetLeft + a.offsetWidth / 2, y = a.offsetTop + a.offsetHeight, X = b.offsetLeft + b.offsetWidth / 2, Y = b.offsetTop, k = Math.max(14, (Y - y) / 2); d = `M${x} ${y}C${x} ${y + k} ${X} ${Y - k} ${X} ${Y}`; }
      for (const cls of ['wire', 'beam']) {
        const path = document.createElementNS(NS, 'path'); path.setAttribute('d', d); path.setAttribute('pathLength', '100'); path.setAttribute('class', `${cls} ${need ? 'need' : 'block'}${grow ? ' grow' : ''}`); path.style.setProperty('--w', Math.min(i, 14) / 3); svg.append(path);
      }
      i++;
    }
  }

  return { render() { if (!built) { build(); draw(); } else if (current() !== sem) draw(); else lines(false); } };
}
