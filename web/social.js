// The Communities and Chats tabs. Rooms stay in app.js; this file only needs a few helpers from it.
import { t, fmtDate } from './i18n.js';
import { cohortShort } from './logic.js';

const $ = (s) => document.querySelector(s);
const TABS = ['rooms', 'communities', 'chat'];
const ICON = { 'instagram.com': 'IG', 'facebook.com': 'f', 'youtube.com': '▶', 'linkedin.com': 'in', 'x.com': 'X' };

export function setupSocial({ S, esc, toast }) {
  let tab = 'rooms', comLoaded = false;
  let channel = 'all', stop = null, listening = '', msgs = null, reported = new Set(), failed = false;

  /* ---------------- tabs ---------------- */
  const fromHash = () => { const h = location.hash.slice(1); return TABS.includes(h) ? h : 'rooms'; };
  function show(next) {
    tab = next;
    document.body.dataset.tab = tab;
    for (const x of TABS) $('#t-' + x).classList.toggle('hidden', x !== tab);
    for (const b of document.querySelectorAll('#tabs a')) { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
    if (tab === 'communities' && !comLoaded) loadCommunities();
    chat();
  }
  $('#tabs').addEventListener('click', (e) => {
    const a = e.target.closest('a'); if (!a) return;
    e.preventDefault();
    if (a.dataset.tab !== tab) history.pushState(null, '', a.dataset.tab === 'rooms' ? location.pathname + location.search : '#' + a.dataset.tab);
    show(a.dataset.tab); scrollTo(0, 0);
  });
  window.addEventListener('hashchange', () => show(fromHash()));
  window.addEventListener('popstate', () => show(fromHash()));

  /* ---------------- communities ---------------- */
  async function loadCommunities() {
    try {
      const r = await fetch('communities.json'); if (!r.ok) throw new Error(r.status);
      $('#comlist').innerHTML = (await r.json()).items.filter((c) => /^https:\/\//.test(c.url)).map((c) => `<a class="ccard" href="${esc(c.url)}" target="_blank" rel="noopener">
        <i aria-hidden="true">${esc(ICON[new URL(c.url).hostname.replace(/^www\./, '')] || '↗')}</i><span><b>${esc(c.name)}</b><small>${esc(c.about)}</small></span></a>`).join('');
      comLoaded = true;
    } catch (e) { console.warn(e); $('#comlist').innerHTML = `<p class="empty">${esc(t('comFailed'))}</p>`; }
  }

  /* ---------------- chats ---------------- */
  const api = () => S.store?.chat;
  const channels = () => {
    const mine = S.prog !== 'all' ? cohortShort(S.prog) : null;
    const rest = (S.meta?.sources || []).map((x) => cohortShort(x.cohort));
    return ['all', ...new Set([...(mine ? [mine] : []), ...rest])];
  };
  // Listens only while the tab is open and visible, which keeps the free database reads low.
  function chat() {
    const user = S.store?.user?.();
    const want = tab === 'chat' && api() && user && !document.hidden ? `${user.uid}/${channel}` : '';
    if (want !== listening) {
      stop?.(); stop = null; listening = want; msgs = null; failed = false;
      if (want) stop = api().listen(channel, (list) => { msgs = list; draw(); }, () => { failed = true; draw(); }, (ids) => { reported = ids; draw(); });
    }
    if (tab === 'chat') draw();
  }
  function draw() {
    const user = S.store?.user?.();
    $('#chgate').classList.toggle('hidden', !!user);
    $('#chbox').classList.toggle('hidden', !user);
    if (!user) {
      msgs = null; $('#chlist').replaceChildren();
      $('#chgatetext').textContent = t(api() ? 'chatSignIn' : 'chatSoon');
      $('#chsignin').classList.toggle('hidden', !api());
      return;
    }
    $('#chans').innerHTML = channels().map((c) => `<button data-c="${esc(c)}" aria-pressed="${c === channel}">${esc(c === 'all' ? t('chatAll') : c)}</button>`).join('');
    const el = $('#chlist');
    const atEnd = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (failed) { el.innerHTML = `<p class="empty">${esc(t('chatFailed'))}</p>`; return; }
    if (!msgs) { el.innerHTML = `<p class="empty">${esc(t('chatLoading'))}</p>`; return; }
    if (!msgs.length) { el.innerHTML = `<p class="empty">${esc(t('chatEmpty'))}</p>`; return; }
    const admin = api().admin();
    let day = '', who = '';
    el.innerHTML = msgs.map((m) => {
      const at = new Date(m.at + 4 * 3600e3).toISOString(), d = at.slice(0, 10), own = m.uid === user.uid;
      const head = d !== day ? `<p class="chday">${esc(fmtDate(d, { weekday: 'short', day: 'numeric', month: 'short' }))}</p>` : '';
      const first = head || m.uid !== who; day = d; who = m.uid;
      return `${head}<div class="msg${own ? ' own' : ''}${admin && reported.has(m.id) ? ' flagged' : ''}">${first && !own ? `<b>${esc(m.name)}</b>` : ''}<p>${esc(m.text)}</p>
        <small><time>${at.slice(11, 16)}</time>${admin && reported.has(m.id) ? ` · ${esc(t('chatFlagged'))}` : ''}${own || admin ? ` <button data-del="${esc(m.id)}">${esc(t('chatDelete'))}</button>` : ''}${own ? '' : ` <button data-rep="${esc(m.id)}">${esc(t('chatReport'))}</button>`}</small></div>`;
    }).join('');
    if (atEnd) el.scrollTop = el.scrollHeight;
  }
  document.addEventListener('visibilitychange', chat);
  $('#chsignin').addEventListener('click', () => S.store.signIn());
  $('#chans').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { channel = b.dataset.c; chat(); } });
  $('#chlist').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = t('chatSure'); return; }
    try {
      if (b.dataset.del) await api().remove(channel, b.dataset.del);
      else { await api().report(channel, b.dataset.rep); toast(t('chatReported')); draw(); }
    } catch (err) { console.warn(err); toast(t('saveFailed')); }
  });
  $('#chform').addEventListener('submit', async (e) => {
    e.preventDefault();
    const box = $('#chtext'), text = box.value.trim();
    if (!text || $('#chsend').disabled) return;
    $('#chsend').disabled = true;
    try { await api().send(channel, text); box.value = ''; $('#chlist').scrollTop = $('#chlist').scrollHeight; }
    catch (err) { console.warn(err); toast(t(err.code === 'permission-denied' ? 'chatSlow' : 'saveFailed')); }
    finally { $('#chsend').disabled = false; box.focus(); }
  });

  show(fromHash());
  return { refresh: chat };
}
