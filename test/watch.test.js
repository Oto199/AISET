import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { lost } from '../scripts/changed.mjs';

const many = (n, c = 'BA class of 2029') => Array.from({ length: n }, (_, i) => ({ r: '5.5', d: '2026-12-29', s: 540 + i, e: 600, t: 'A' + i, c }));
test('a calendar that suddenly lost most of its coming classes stops the publish', () => {
  assert.deepEqual(lost({ events: many(40) }, { events: [] }, '2026-12-25'), ['BA class of 2029: 40 classes ahead before, 0 now']);
  assert.equal(lost({ events: many(40) }, { events: many(19) }, '2026-12-25').length, 1);
});
test('normal changes, small calendars and past classes do not', () => {
  assert.deepEqual(lost({ events: many(40) }, { events: many(25) }, '2026-12-25'), []);
  assert.deepEqual(lost({ events: many(9) }, { events: [] }, '2026-12-25'), []);
  assert.deepEqual(lost({ events: many(40) }, { events: [] }, '2026-12-29'), []);
  assert.deepEqual(lost({ events: many(20) }, { events: [], elsewhere: many(20) }, '2026-12-25'), []);
});

// The Google timer script, with Google's services replaced by stand-ins.
function timer({ hour, age, code = 200 }) {
  const mails = [], calls = [], props = { GITHUB_KEY: 'x' };
  const ctx = vm.createContext({ console: { log() {} }, Date, JSON, Number, Math,
    Utilities: { formatDate: (d, z, f) => (f === 'H' ? String(hour) : '2026-12-25') },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k], setProperty: (k, v) => { props[k] = v; } }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'me@example.com' }) },
    MailApp: { sendEmail: (...a) => mails.push(a) },
    UrlFetchApp: { fetch: (u) => { calls.push(u); return u.includes('github') ? { getResponseCode: () => 204, getContentText: () => '' } : { getResponseCode: () => code, getContentText: () => JSON.stringify({ syncedAt: new Date(Date.now() - age * 36e5) }) }; } } });
  vm.runInContext(fs.readFileSync(new URL('../scripts/refresh-timer.gs', import.meta.url), 'utf8'), ctx);
  return { run: () => ctx.timer(), mails, calls };
}
test('the timer emails once a day when the site is old or down, and still refreshes', () => {
  const old = timer({ hour: 14, age: 5 }); old.run(); old.run();
  assert.equal(old.mails.length, 1); assert.match(old.mails[0][2], /5 hours ago/);
  assert.equal(old.calls.filter((u) => u.includes('github')).length, 2);
  const down = timer({ hour: 14, age: 0, code: 500 }); down.run(); assert.equal(down.mails.length, 1);
});
test('no email while it works, or in the morning before the first refresh is out', () => {
  for (const c of [{ hour: 14, age: 2.4 }, { hour: 9, age: 10 }, { hour: 3, age: 6 }]) { const x = timer(c); x.run(); assert.equal(x.mails.length, 0); }
});
