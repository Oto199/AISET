// Decide whether the freshly synced schedule needs deploying: yes if its classes differ from the live site's,
// or if the live copy is over 2 hours old (so the page's "synced at" time stays honest). Prints true or false.
// Stops with an error, keeping the live copy, when a calendar suddenly lost most of its classes (renamed, emptied or made private).
// If that was on purpose, publish it with the "Run workflow" button on GitHub, which skips this check.
// Usage: node scripts/changed.mjs https://aiset.tech
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { tbilisiNow } from '../src/logic.js';

// Classes still to come, per calendar: those that had at least 10 and lost more than half since the live copy.
export function lost(live, fresh, today) {
  const count = (d) => {
    const n = {};
    for (const e of [...(d.events || []), ...(d.elsewhere || [])]) if (e.d > today) for (const c of [e.c, ...(e.also || [])]) n[c] = (n[c] || 0) + 1;
    return n;
  };
  const a = count(live), b = count(fresh);
  return Object.keys(a).filter((c) => a[c] >= 10 && (b[c] || 0) < a[c] / 2).map((c) => `${c}: ${a[c]} classes ahead before, ${b[c] || 0} now`);
}

async function main() {
  const site = (process.argv[2] || '').replace(/\/$/, '');
  const fresh = JSON.parse(await fs.readFile('data/schedule.json', 'utf8'));
  let live = null;
  try { const r = await fetch(`${site}/schedule.json`, { cache: 'no-store' }); if (r.ok) live = await r.json(); } catch {}
  // Sorted, because Google lists classes that start together in a different order from one day to the next.
  const sorted = (list) => (list || []).map((e) => JSON.stringify(e)).sort();
  const key = (d) => JSON.stringify([sorted(d.events), sorted(d.elsewhere), sorted(Object.entries(d.unmatched || {}))]);
  let why = 'first deploy';
  if (live) {
    const gone = lost(live, fresh, tbilisiNow().date);
    if (gone.length) { console.error(`::error::Not published, a calendar lost most of its classes. ${gone.join('; ')}`); process.exitCode = 1; return; }
    if (key(live) !== key(fresh)) why = 'classes changed';
    else if (Date.now() - new Date(live.syncedAt) > 2 * 3600e3) why = 'over 2 hours old';
    else why = '';
  }
  console.error(why ? `deploy: ${why}` : 'no change, live copy is recent');
  console.log(why ? 'true' : 'false');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
