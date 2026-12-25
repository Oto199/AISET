// Two classes in one room: a mark on the class, and a ready message to the administration that the student sends.
import { clashes, toHHMM, tbilisiNow, cohortShort } from './logic.js';
import { t, fmtDate } from './i18n.js';

const ADMIN = 'info@iset.ge'; // the public address on iset.ge
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l9 16H3zM12 10v5M12 17.6v.1"/></svg>';
const $ = (s) => document.querySelector(s);

export function setupClash({ S, esc, roomName, toast }) {
  let from = null, list = [], now = null, last = null;
  const told = () => { try { return JSON.parse(localStorage.getItem('aiset.told')) || []; } catch { return []; } };
  const key = (c) => [c.d, c.r, c.s, c.a.t, c.b.t].join('|');
  const all = () => {
    now = tbilisiNow();
    if (from !== S.events) { from = S.events; list = clashes(S.events || []); }
    return list.filter((c) => c.d > now.date || (c.d === now.date && c.e > now.min));
  };
  const button = (c, label) => `<button type="button" class="clash" data-clash="${esc(key(c))}">${ICON}<span>${esc(told().includes(key(c)) ? t('clashTold') : label)}</span></button>`;
  // The mark for one class of the schedule.
  const forClass = (e) => { const c = all().find((x) => x.r === e.r && x.d === e.d && [x.a, x.b].some((y) => y.t === e.t && y.s < e.e && e.s < y.e)); return c ? button(c, t('clashMark')) : ''; };
  // The marks for a room on a day.
  const forRoom = (r, d) => all().filter((x) => x.r === r && x.d === d).map((c) => button(c, t('clashRoom', { a: toHHMM(c.s) }))).join('');

  const who = (e) => [e.c, ...(e.also || [])].filter(Boolean).map(cohortShort).join(', ');
  const line = (e) => `${toHHMM(e.s)}–${toHHMM(e.e)} ${e.t} (${who(e)})`;
  const day = (c) => fmtDate(c.d, { weekday: 'long', day: 'numeric', month: 'long' });
  const subject = (c) => t('clashSubject', { room: roomName(c.r), day: day(c), a: toHHMM(c.s) });
  const body = (c) => t('clashBody', { room: roomName(c.r), day: day(c), one: line(c.a), two: line(c.b) });

  function open(k) {
    const c = all().find((x) => key(x) === k); if (!c) return;
    last = c;
    const box = (e) => `<li><time>${toHHMM(e.s)}–${toHHMM(e.e)}</time><b>${esc(e.t)}</b><small>${esc(who(e))}</small></li>`;
    $('#clashw').textContent = `${roomName(c.r)}, ${day(c)}`;
    $('#clashl').innerHTML = box(c.a) + box(c.b);
    // Phones open their mail app. On a computer it is Gmail, which every @iset.ge account has.
    const q = (o) => Object.entries(o).map(([a, b]) => `${a}=${encodeURIComponent(b)}`).join('&');
    const phone = matchMedia('(pointer:coarse)').matches;
    $('#clashgo').href = phone ? `mailto:${ADMIN}?${q({ subject: subject(c), body: body(c) })}` : `https://mail.google.com/mail/?${q({ view: 'cm', to: ADMIN, su: subject(c), body: body(c) })}`;
    $('#clash').showModal();
  }
  function done() {
    try { localStorage.setItem('aiset.told', JSON.stringify([...new Set([...told(), key(last)])].slice(-50))); } catch {}
    dispatchEvent(new Event('aiset-told'));
  }
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-clash]'); if (b) open(b.dataset.clash); });
  $('#clashgo').addEventListener('click', () => { done(); $('#clash').close(); });
  $('#clashcopy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(`${subject(last)}\n\n${body(last)}`); toast(t('clashCopied')); } catch { toast(t('clashNoCopy')); }
  });
  $('#clash').addEventListener('click', (e) => { if (e.target.id === 'clash' || e.target.closest('[data-close]')) $('#clash').close(); });
  return { forClass, forRoom };
}
