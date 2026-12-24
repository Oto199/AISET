// Effects for the Home page only, in the style of React Bits (https://reactbits.dev; notice in react-bits-license.txt), written without React:
// split and rotating text, shiny text, star border, magnet buttons, count up, split-flap board, scroll velocity, spotlight and tilt cards, click spark, reveal on scroll.
// All of it stands still when the visitor's device asks for reduced motion.
import { lightTunnel } from './tunnel.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const GLYPHS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789:.-&';

// The page is drawn smaller on a computer (--z in index.html): mouse positions are in window pixels, styles in page pixels.
export const zoom = () => +getComputedStyle(document.documentElement).getPropertyValue('--z') || 1;

// Click spark: a small burst wherever you press.
export function spark(x, y) {
  const z = zoom();
  const s = document.createElement('span'); s.className = 'spark'; s.style.cssText = `left:${x / z}px;top:${y / z}px`;
  s.innerHTML = Array.from({ length: 8 }, (_, i) => `<i style="--a:${i * 45}deg"></i>`).join('');
  document.body.append(s); setTimeout(() => s.remove(), 520);
}

export function setupWow(root) {
  const $$ = (s) => [...root.querySelectorAll(s)];
  const active = () => document.body.dataset.tab === 'home' && !document.hidden && !still.matches;
  const phone = matchMedia('(max-width:720px)').matches;

  lightTunnel(root.querySelector('.hero'), {
    lightMode: true, cableColor: '#d71920', pulseColor: '#d71920', tunnelColor: '#d71920', cableCount: 56, pulseDensity: 0.5, flowDirection: 'inward', clickSurge: true,
    pulseSpeed: 1.9, pulseWidth: 1.4, thickness: 0.4, size: phone ? 1.5 : 1.2, mouseStrength: 0.25, centerX: phone ? 0.1 : 0.34, centerY: phone ? 0.12 : 0, dpr: phone ? 1.5 : 2,
  });

  // Split text: the letters of the headline rise in one after another. Screen readers get the whole line.
  for (const el of $$('[data-split]')) {
    const text = el.textContent.trim(); let n = 0;
    el.setAttribute('role', 'text'); el.setAttribute('aria-label', text);
    el.innerHTML = text.split(' ').map((w) => `<span class="sw" aria-hidden="true">${[...w].map((c) => `<i style="--n:${n++}">${c}</i>`).join('')}</span>`).join(' ');
  }

  // Rotating text: the last word of the headline changes every few seconds.
  const rot = root.querySelector('[data-rotate]');
  if (rot) {
    const words = rot.dataset.rotate.split('|'); let at = 0;
    const set = (w) => { rot.innerHTML = [...w].map((c, i) => `<i style="--n:${i}">${c === ' ' ? '&nbsp;' : c}</i>`).join(''); };
    set(words[0]);
    setInterval(() => { if (!active()) return; rot.classList.add('out'); setTimeout(() => { at = (at + 1) % words.length; set(words[at]); rot.classList.remove('out'); }, 320); }, 3200);
  }

  // Reveal on scroll, and count up the first time a number is seen.
  const seen = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); if (e.target.dataset.to !== undefined) run(e.target); } }, { threshold: 0.15 });
  $$('[data-reveal],[data-count]').forEach((el) => seen.observe(el));
  function run(el) {
    const to = +el.dataset.to; if (still.matches || !Number.isFinite(to)) { el.textContent = el.dataset.to; return; }
    const t0 = performance.now();
    const step = (now) => { const p = Math.min(1, (now - t0) / 1400); el.textContent = Math.round(to * (1 - (1 - p) ** 4)); if (p < 1 && el.dataset.to === String(to)) requestAnimationFrame(step); else el.textContent = el.dataset.to; };
    requestAnimationFrame(step);
  }
  function count(el, value) { value = String(value); if (el.dataset.to === value) return; el.dataset.to = value; if (el.classList.contains('in')) run(el); else el.textContent = Number.isFinite(+value) ? '0' : value; }

  // Spotlight and tilt: a card leans toward the mouse, with a soft light under it. Mouse only.
  // Magnet: a button moves a little toward the mouse.
  root.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || still.matches) return;
    const card = e.target.closest('.wcard');
    if (card) { const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; card.style.cssText = `--mx:${x * 100}%;--my:${y * 100}%;--rx:${(0.5 - y) * 9}deg;--ry:${(x - 0.5) * 11}deg`; }
    for (const m of $$('[data-magnet]')) {
      const r = m.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const near = Math.abs(dx) < r.width / 2 + 50 && Math.abs(dy) < r.height / 2 + 50;
      m.style.translate = near ? `${dx / 7}px ${dy / 5}px` : '';
    }
  });
  root.addEventListener('pointerout', (e) => { const c = e.target.closest?.('.wcard'); if (c && !c.contains(e.relatedTarget)) c.style.cssText = ''; });
  root.addEventListener('pointerleave', () => $$('[data-magnet]').forEach((m) => { m.style.translate = ''; }));

  root.addEventListener('pointerdown', (e) => { if (!still.matches) spark(e.clientX, e.clientY); });

  // Scroll velocity: the strips always drift, and run faster while the page is being scrolled.
  const strips = $$('[data-velocity]').map((el) => { const one = el.innerHTML; el.innerHTML = `<div>${one.repeat(6)}</div>`; return { el: el.firstChild, dir: +el.dataset.velocity, x: 0, w: 0 }; });
  let raf = 0, last = 0, lastY = scrollY, push = 0, near = false;
  const drift = (now) => {
    raf = 0; if (!active() || !near) return;
    const dt = Math.min(50, now - last) / 1000; last = now;
    push = push * 0.92 + Math.min(1400, Math.abs(scrollY - lastY) / Math.max(dt, 0.008)) * 0.08; lastY = scrollY;
    for (const s of strips) { s.w ||= s.el.scrollWidth / 6; if (!s.w) continue; s.x = (s.x + (45 + push * 0.5) * dt) % s.w; s.el.style.transform = `translate3d(${s.dir > 0 ? s.x - s.w : -s.x}px,0,0)`; }
    raf = requestAnimationFrame(drift);
  };
  const wake = () => { if (!raf && active() && near) { last = performance.now(); lastY = scrollY; raf = requestAnimationFrame(drift); } };
  const strip = root.querySelector('.strips');
  if (strip) new IntersectionObserver(([e]) => { near = e.isIntersecting; wake(); }).observe(strip);
  document.addEventListener('visibilitychange', wake);
  addEventListener('resize', () => strips.forEach((s) => { s.w = 0; }));

  // Split-flap board: each letter clacks through a few others before it lands.
  function flap(el, text, len) {
    text = text.toUpperCase().slice(0, len).padEnd(len);
    while (el.children.length < len) el.append(document.createElement('i'));
    while (el.children.length > len) el.lastChild.remove();
    [...text].forEach((ch, i) => {
      const cell = el.children[i]; if (cell.dataset.c === ch) return;
      cell.dataset.c = ch; clearInterval(cell.timer);
      if (still.matches || document.body.dataset.tab !== 'home') { cell.textContent = ch; return; }
      let left = 4 + Math.floor(i * 0.7) + Math.floor(Math.random() * 4);
      cell.timer = setInterval(() => {
        cell.textContent = left-- > 0 ? GLYPHS[Math.floor(Math.random() * GLYPHS.length)] : ch;
        cell.classList.toggle('flip');
        if (left < 0) clearInterval(cell.timer);
      }, 55);
    });
  }
  // Animated list: a menu whose items spring in one by one, with a red highlight that glides to the one you point at.
  // It opens in the browser's top layer, so nothing on the page can cover or cut it.
  function menu(btn, box, onPick) {
    let key = ''; box.tabIndex = -1; box.setAttribute('aria-label', btn.querySelector('span').textContent);
    const items = () => [...box.querySelectorAll('button')], glide = document.createElement('span');
    glide.className = 'glide'; glide.setAttribute('aria-hidden', 'true');
    const to = (b) => {
      if (!b) return;
      items().forEach((x) => { x.classList.toggle('on', x === b); x.tabIndex = x === b ? 0 : -1; });
      glide.style.cssText = `width:${b.offsetWidth}px;height:${b.offsetHeight}px;transform:translate(${b.offsetLeft}px,${b.offsetTop}px)`;
    };
    const place = () => {
      const z = zoom(), q = btn.getBoundingClientRect(), r = { left: q.left / z, top: q.top / z, bottom: q.bottom / z, width: q.width / z }, vw = innerWidth / z, vh = innerHeight / z;
      const w = Math.min(300, vw - 24), below = vh - r.bottom, up = below < 270 && r.top > below;
      const left = Math.max(12, Math.min(r.left, vw - w - 12));
      box.style.left = `${left}px`; box.style.top = up ? 'auto' : `${r.bottom + 8}px`; box.style.bottom = up ? `${vh - r.top + 8}px` : 'auto';
      box.style.setProperty('--ox', `${r.left + r.width / 2 - left}px`); box.style.setProperty('--oy', up ? '100%' : '0%');
    };
    box.addEventListener('beforetoggle', (e) => { if (e.newState === 'open') place(); });
    box.addEventListener('toggle', (e) => {
      const open = e.newState === 'open'; btn.setAttribute('aria-expanded', open);
      if (!open) return;
      const b = box.querySelector('[aria-selected=true]'); // with nothing chosen yet, nothing is highlighted
      if (b) to(b); else { glide.style.cssText = 'opacity:0'; items().forEach((x, i) => { x.classList.remove('on'); x.tabIndex = i ? -1 : 0; }); }
      (b || box).focus({ preventScroll: true });
    });
    box.addEventListener('pointerover', (e) => to(e.target.closest('button')));
    box.addEventListener('focusin', (e) => to(e.target.closest('button')));
    box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { box.hidePopover(); btn.focus({ preventScroll: true }); onPick(b.dataset.v); } });
    box.addEventListener('keydown', (e) => {
      const b = e.target.closest('button'), cols = [...box.querySelectorAll('div')].map((d) => [...d.querySelectorAll('button')]), c = cols.findIndex((l) => l.includes(b));
      if (c < 0) { if (e.key.startsWith('Arrow')) { e.preventDefault(); items()[0]?.focus(); } return; }
      const i = cols[c].indexOf(b), n = cols[c].length;
      const next = { ArrowDown: cols[c][(i + 1) % n], ArrowUp: cols[c][(i + n - 1) % n], ArrowRight: cols[c + 1]?.[Math.min(i, cols[c + 1].length - 1)], ArrowLeft: cols[c - 1]?.[Math.min(i, cols[c - 1].length - 1)], Home: items()[0], End: items().at(-1) }[e.key];
      if (next) { e.preventDefault(); next.focus(); }
    });
    addEventListener('scroll', () => { if (box.matches(':popover-open')) place(); }, { passive: true });
    addEventListener('resize', () => { if (box.matches(':popover-open')) box.hidePopover(); });
    return {
      set(list, value, empty) {
        const k = JSON.stringify([list, value]); if (k === key) return; key = k;
        btn.querySelector('b').textContent = list.find((x) => x.value === value)?.label || empty;
        box.replaceChildren(glide); let n = 0;
        for (const g of new Set(list.map((x) => x.group))) {
          const col = document.createElement('div'), h = document.createElement('small'); h.textContent = g; col.append(h); col.setAttribute('role', 'group'); col.setAttribute('aria-label', g);
          for (const x of list.filter((y) => y.group === g)) {
            const b = document.createElement('button'); b.type = 'button'; b.dataset.v = x.value; b.textContent = x.label; b.title = x.value;
            b.setAttribute('role', 'option'); b.setAttribute('aria-selected', x.value === value); b.style.setProperty('--n', n++); col.append(b);
          }
          box.append(col);
        }
      },
    };
  }
  return { count, flap, menu };
}
