// Effects for every page on a computer, in the style of React Bits (https://reactbits.dev; notice in react-bits-license.txt), written without React:
// squares background, gliding menu pill, click spark, magnet buttons, spotlight and tilt cards, decrypted text, typed placeholder, crosshair,
// count up, bubbles that move away from the mouse, and split titles. Phones get the light ones (entrances, tap glow and spark, decrypted text, count up);
// the rest needs a mouse. Reduced motion gets none. Home has its own in wow.js.
import { spark } from './wow.js';
import { OPEN, CLOSE, STEP, toHHMM } from './logic.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const wide = matchMedia('(min-width:1100px)'), still = matchMedia('(prefers-reduced-motion: reduce)');
const ok = () => !still.matches, on = () => wide.matches && ok();
const tab = () => document.body.dataset.tab;
const MAGNETS = '#authbtn,#sexbtn,#sclsb,#chsignin,#search .btn,.comgo', SPOTS = '.sitem,.cday,.chgate,.com', G = 28;

export function setupFx() {
  /* squares: the page's grid lights up under the mouse, and here and there by itself */
  const cv = document.createElement('canvas'), cx = cv.getContext('2d'), cells = new Map();
  cv.className = 'squares'; cv.setAttribute('aria-hidden', 'true'); document.body.prepend(cv);
  let raf = 0, idle = 0;
  const size = () => { cv.width = innerWidth; cv.height = innerHeight; };
  size(); addEventListener('resize', size);
  const light = (x, y, a) => { cells.set(`${Math.floor(x / G)},${Math.floor(y / G)}`, { t: performance.now(), a }); raf ||= requestAnimationFrame(paint); };
  function paint(now) {
    raf = 0; cx.clearRect(0, 0, cv.width, cv.height);
    for (const [k, c] of cells) {
      const p = (now - c.t) / 1100; if (p >= 1) { cells.delete(k); continue; }
      const [i, j] = k.split(',');
      cx.fillStyle = `rgba(218,41,28,${c.a * (1 - p) ** 2})`; cx.fillRect(i * G + 1, j * G + 1 - scrollY, G - 1, G - 1);
    }
    if (cells.size) raf = requestAnimationFrame(paint);
  }
  idle = setInterval(() => { if (on() && !document.hidden && tab() !== 'home') light(Math.random() * innerWidth, scrollY + Math.random() * innerHeight, 0.16); }, 260);

  /* the menu: a red pill glides to the page you point at */
  const nav = $('#tabs'), pill = document.createElement('span'); pill.className = 'navpill'; pill.setAttribute('aria-hidden', 'true'); nav.prepend(pill);
  const glide = (a = nav.querySelector(':scope>a[aria-current]')) => {
    if (!a) return;
    pill.style.cssText = `width:${a.offsetWidth}px;height:${a.offsetHeight}px;transform:translate(${a.offsetLeft}px,${a.offsetTop}px)`;
    nav.querySelectorAll(':scope>a').forEach((x) => x.classList.toggle('lit', x === a));
  };
  nav.addEventListener('pointerover', (e) => { const a = e.target.closest('#tabs>a'); if (a && e.pointerType === 'mouse') glide(a); });
  nav.addEventListener('pointerleave', () => glide());
  nav.addEventListener('focusin', (e) => { const a = e.target.closest('#tabs>a'); if (a) glide(a); }); nav.addEventListener('focusout', () => glide());
  addEventListener('resize', () => glide()); document.fonts?.ready.then(() => glide());

  /* fresh: lessons and blocks come in one after another when a page, week or class opens, and not when the clock redraws them */
  let done = 0;
  const fresh = () => { document.body.classList.add('fresh'); clearTimeout(done); done = setTimeout(() => document.body.classList.remove('fresh'), 1700); };
  new MutationObserver(() => { glide(); fresh(); }).observe(document.body, { attributes: true, attributeFilter: ['data-tab'] });
  glide(); fresh();

  /* decrypted text: a new week or day unscrambles into place */
  const CH = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
  function decrypt(el) {
    if (!ok()) return;
    const text = el.textContent; let n = 0, last = text; clearInterval(el.fx);
    el.fx = setInterval(() => {
      if (el.textContent !== last) return clearInterval(el.fx); // redrawn meanwhile: leave the new text alone
      n += 0.8; last = [...text].map((c, i) => (i < n || /[\s–,]/.test(c) ? c : CH[Math.floor(Math.random() * CH.length)])).join(''); el.textContent = last;
      if (n >= text.length) clearInterval(el.fx);
    }, 34);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('#sprev,#snext,#snow,#ttprev,#ttnext,#ttnow,#sclsm button,#sclasses button,#smenu button'); if (!b) return;
    fresh(); if (/^(s|tt)(prev|next|now)$/.test(b.id)) decrypt($(b.id.startsWith('tt') ? '#ttday' : '#sweek'));
  });

  /* everything that follows the mouse, at most once a frame */
  const cross = document.createElement('div'); cross.className = 'cross'; cross.hidden = true; cross.innerHTML = '<b></b>'; $('#tt').append(cross);
  let ev = null, card = null;
  const leave = () => { if (card) for (const p of ['--mx', '--my', '--rx', '--ry']) card.style.removeProperty(p); card = null; };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !on()) return; if (!ev) requestAnimationFrame(follow); ev = e; }, { passive: true });
  function follow() {
    const e = ev, x = e.clientX, y = e.clientY, at = e.target; ev = null;
    if (!at.closest) return;
    if (tab() !== 'home') light(x, y + scrollY, 0.34);
    const c = at.closest(SPOTS); if (c !== card) leave();
    if (c) { const r = c.getBoundingClientRect(), a = (x - r.left) / r.width, b = (y - r.top) / r.height; card = c; c.style.setProperty('--mx', `${a * 100}%`); c.style.setProperty('--my', `${b * 100}%`); c.style.setProperty('--rx', (0.5 - b).toFixed(3)); c.style.setProperty('--ry', (a - 0.5).toFixed(3)); }
    for (const m of $$(MAGNETS)) { const r = m.getBoundingClientRect(); if (!r.width) continue; const dx = x - r.left - r.width / 2, dy = y - r.top - r.height / 2; m.style.translate = Math.abs(dx) < r.width / 2 + 36 && Math.abs(dy) < r.height / 2 + 30 ? `${(dx / 8).toFixed(1)}px ${(dy / 6).toFixed(1)}px` : ''; }
    if (tab() === 'chat') for (const li of $$('#chinside li')) { const r = li.getBoundingClientRect(), dx = r.left + r.width / 2 - x, dy = r.top + r.height / 2 - y, d = Math.hypot(dx, dy) || 1, f = Math.max(0, 1 - d / 210) * 46; li.style.translate = f ? `${(dx / d * f).toFixed(1)}px ${(dy / d * f).toFixed(1)}px` : ''; }
    // crosshair: the half hour an empty spot would book
    const row = tab() === 'timetable' && at.dataset.ttrow ? at : null; cross.hidden = !row;
    if (row) {
      const r = row.getBoundingClientRect(), tt = $('#tt'), o = tt.getBoundingClientRect(), n = (CLOSE - OPEN) / STEP, i = Math.max(0, Math.min(n - 1, Math.floor(((x - r.left) / r.width) * n)));
      cross.style.cssText = `left:${r.left - o.left - tt.clientLeft + tt.scrollLeft + (r.width / n) * i}px;width:${r.width / n}px;height:${$('#ttgrid').offsetHeight}px`; cross.firstChild.style.top = `${r.top - o.top + tt.scrollTop + 8}px`; cross.firstChild.textContent = toHHMM(OPEN + i * STEP);
    }
  }
  document.documentElement.addEventListener('pointerleave', () => { leave(); cross.hidden = true; $$(MAGNETS + ',#chinside li').forEach((m) => { m.style.translate = ''; }); });

  /* click spark */
  // and on a phone a glow where you tap. A finger waits for the click, so that scrolling sets nothing off.
  let touch = false;
  document.addEventListener('pointerdown', (e) => { touch = e.pointerType !== 'mouse'; if (!touch && ok() && !e.target.closest('#t-home')) spark(e.clientX, e.clientY); });
  document.addEventListener('click', (e) => {
    if (!touch || !e.detail || !ok() || e.target.closest('#t-home')) return;
    spark(e.clientX, e.clientY);
    const c = e.target.closest(SPOTS); if (!c) return;
    const r = c.getBoundingClientRect(); c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
    c.classList.add('tap'); setTimeout(() => c.classList.remove('tap'), 380);
  });

  /* typed text: the search box types examples of what it understands */
  const q = $('#q'), rest = q.placeholder, say = ['14:00 Fri for 2h', 'tomorrow 10:30 90 min', '3pm', 'Tue 12:00 for 1h']; let w = 0, k = 0, dir = 1, wait = 0;
  setInterval(() => {
    if (!ok() || !(wide.matches || tab() === 'rooms') || document.hidden || document.activeElement === q) { if (q.placeholder !== rest) { q.placeholder = rest; k = 0; dir = 1; } return; }
    if (wait-- > 0) return; wait = 0; k += dir; q.placeholder = say[w].slice(0, k) + '|';
    if (k >= say[w].length && dir > 0) { dir = -1; wait = 26; } else if (k <= 0 && dir < 0) { dir = 1; w = (w + 1) % say.length; wait = 5; }
  }, 70);

  /* count up: the numbers beside the building */
  const seen = new IntersectionObserver((es) => { for (const { isIntersecting, target: b } of es) if (isIntersecting) {
    seen.unobserve(b); const to = +b.textContent, t0 = performance.now(); if (!ok() || !to) continue;
    const step = (now) => { const p = Math.min(1, (now - t0) / 1300); b.textContent = Math.round(to * (1 - (1 - p) ** 4)); if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step);
  } });
  new MutationObserver(() => $$('#stats b').forEach((b) => seen.observe(b))).observe($('#stats'), { childList: true });
  $$('#stats b').forEach((b) => seen.observe(b));

  /* split titles */
  for (const h of $$('.tabpage>h2:not(.vh)')) { const text = h.textContent; h.setAttribute('aria-label', text); h.innerHTML = `<span class="sw" aria-hidden="true">${[...text].map((c, i) => `<i style="--n:${i}">${c}</i>`).join('')}</span>`; }
}
