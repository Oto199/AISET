// Decide whether the freshly synced schedule needs deploying: yes if its classes differ from the live site's,
// or if the live copy is over 2 hours old (so the page's "synced at" time stays honest). Prints true or false.
// Usage: node scripts/changed.mjs https://aiset.tech
import fs from 'node:fs/promises';

const site = (process.argv[2] || '').replace(/\/$/, '');
const fresh = JSON.parse(await fs.readFile('data/schedule.json', 'utf8'));
let live = null;
try { const r = await fetch(`${site}/schedule.json`, { cache: 'no-store' }); if (r.ok) live = await r.json(); } catch {}
const key = (d) => JSON.stringify([d.events, d.elsewhere, d.unmatched]);
let why = 'first deploy';
if (live) {
  if (key(live) !== key(fresh)) why = 'classes changed';
  else if (Date.now() - new Date(live.syncedAt) > 2 * 3600e3) why = 'over 2 hours old';
  else why = '';
}
console.error(why ? `deploy: ${why}` : 'no change, live copy is recent');
console.log(why ? 'true' : 'false');
