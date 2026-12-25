// Assemble the publishable site in dist/: the page, its scripts, the shared logic, the synced schedule, and the installable-app files.
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { ROOMS, OPEN, CLOSE, tbilisiNow, addDays, shortTitle, cohortShort, mergeSessions } from '../src/logic.js';

await fs.rm('dist', { recursive: true, force: true });
await fs.mkdir('dist/icons', { recursive: true });
const files = [
  ['web/index.html', 'index.html'], ['web/app.js', 'app.js'], ['web/i18n.js', 'i18n.js'], ['src/logic.js', 'logic.js'],
  ['web/firebase.js', 'firebase.js'], ['web/firebase-config.js', 'firebase-config.js'], ['web/manifest.webmanifest', 'manifest.webmanifest'],
  ['web/social.js', 'social.js'], ['web/scenes.js', 'scenes.js'], ['web/pages.js', 'pages.js'], ['web/tunnel.js', 'tunnel.js'], ['web/wow.js', 'wow.js'], ['web/fx.js', 'fx.js'], ['web/timetable.js', 'timetable.js'], ['web/matrix.js', 'matrix.js'], ['web/clash.js', 'clash.js'], ['src/matrix.js', 'matrix-logic.js'], ['web/react-bits-license.txt', 'react-bits-license.txt'], ['data/communities.json', 'communities.json'],
  ['data/schedule.json', 'schedule.json'],
];
for (const f of await fs.readdir('web/icons')) files.push([`web/icons/${f}`, `icons/${f}`]);
const hash = crypto.createHash('sha256');
for (const [from, to] of files) { await fs.copyFile(from, `dist/${to}`); if (to !== 'schedule.json') hash.update(await fs.readFile(from)); }
// widget.json: what the iPhone widget needs, small enough to load in a widget. Four days from today, short titles,
// back-to-back sessions joined. The refresh workflow rebuilds it at least every 2 hours during the day.
const sched = JSON.parse(await fs.readFile('data/schedule.json', 'utf8'));
const today = tbilisiNow().date, last = addDays(today, 3);
const label = (r) => ({ MMA: 'MZIA', CH: 'Conf. hall', '5.8': 'Meeting room', '2.2': 'Computer lab' })[r.id] || r.id;
const byCohort = {};
for (const e of [...sched.events, ...(sched.elsewhere || []).map((x) => ({ ...x, r: x.r || (/holiday/i.test(x.t) ? '' : 'No room yet') }))]) if (e.d >= today && e.d <= last) for (const c of [e.c, ...(e.also || [])]) (byCohort[c] ||= []).push({ r: e.r, d: e.d, s: e.s, e: e.e, t: shortTitle(e.t) });
const wevents = [];
for (const [c, list] of Object.entries(byCohort)) for (const e of mergeSessions(list)) wevents.push({ ...e, c: cohortShort(c) });
wevents.sort((a, b) => a.d.localeCompare(b.d) || a.s - b.s);
await fs.writeFile('dist/widget.json', JSON.stringify({
  syncedAt: sched.syncedAt, open: OPEN, close: CLOSE,
  rooms: ROOMS.map((r) => [r.id, label(r)]), classes: [...new Set(sched.sources.map((x) => cohortShort(x.cohort)))], events: wevents,
}));
await fs.copyFile('web/widget/aiset-widget.js', 'dist/aiset-widget.js');
await fs.copyFile('web/widget/widget.html', 'dist/widget.html');
hash.update(await fs.readFile('web/widget/aiset-widget.js')); hash.update(await fs.readFile('web/widget/widget.html'));

// The service worker's cache name changes whenever the app changes, so installed copies update on their next visit.
const sw = (await fs.readFile('web/sw.js', 'utf8')).replace('__VERSION__', hash.digest('hex').slice(0, 12));
await fs.writeFile('dist/sw.js', sw);
console.log('dist/ ready');
