// Runs the iPhone widget script (web/widget/aiset-widget.js) against a fake Scriptable, at fixed Tbilisi times,
// and checks what each widget size would show. Run: node --test test/widget.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const SRC = fs.readFileSync('web/widget/aiset-widget.js', 'utf8');
const DATA = {
  syncedAt: '2026-12-16T05:00:00Z', open: 540, close: 1350,
  rooms: [['5.1', '5.1'], ['5.2', '5.2'], ['2.2', 'Computer lab'], ['2.8', '2.8'], ['MMA', 'MZIA']],
  classes: ['BA30', 'BA29'],
  events: [
    { r: 'MMA', d: '2026-12-16', s: 540, e: 645, t: 'Calculus 1 lecture', c: 'BA30' },
    { r: '5.2', d: '2026-12-16', s: 600, e: 720, t: 'Political Science lecture', c: 'BA29' },
    { r: '2.2', d: '2026-12-16', s: 1080, e: 1185, t: 'Computer Literacy lecture', c: 'BA30' },
    { r: '2.8', d: '2026-12-16', s: 1080, e: 1200, t: 'Macro 1 recitation', c: 'BA29' },
    { r: 'MMA', d: '2026-12-17', s: 540, e: 645, t: 'Calculus 1 lecture', c: 'BA30' },
  ],
};

// A tiny fake of Scriptable's widget API that records every text in order.
async function run({ at, param = '', family = 'medium', data = DATA, offline = false }) {
  const texts = [];
  class Stack { addText(s) { const t = { text: s }; texts.push(t); return t; } addStack() { return new Stack(); } addSpacer() {} layoutVertically() {} layoutHorizontally() {} centerAlignContent() {} setPadding() {} }
  class ListWidget extends Stack { async presentMedium() {} }
  const cache = {};
  const g = {
    args: { widgetParameter: param }, config: { widgetFamily: family, runsInWidget: true },
    Color: Object.assign(function Color(h) { this.hex = h; }, { dynamic: (a) => a }),
    Font: { systemFont: (n) => n, boldSystemFont: (n) => n },
    ListWidget,
    Request: function () { this.loadJSON = async () => { if (offline) throw new Error('offline'); return data; }; },
    FileManager: { local: () => ({ cacheDirectory: () => '/c', joinPath: (a, b) => a + '/' + b, writeString: (p, s) => { cache[p] = s; }, readString: (p) => cache[p], fileExists: (p) => p in cache }) },
    Script: { setWidget: (w) => { g.widget = w; }, complete() {} },
  };
  const realNow = Date.now;
  Date.now = () => new Date(at + '+04:00').getTime();
  try {
    const fn = new Function(...Object.keys(g), `return (async () => {\n${SRC.replace('__SITE__', 'https://aiset.tech')}\n})()`);
    await fn(...Object.values(g));
  } finally { Date.now = realNow; }
  return { lines: texts.map((t) => t.text), widget: g.widget };
}

test('class widget at 10:00: the class going on now, then later today, and rooms with no class', async () => {
  const { lines, widget } = await run({ at: '2026-12-16T10:00', param: 'ba29' });
  const s = lines.join(' | ');
  assert.match(s, /BA29/);
  assert.match(s, /now · till 12:00 \| 5\.2 \| Political Science lecture/);
  assert.match(s, /18:00–20:00 \| 2\.8 \| Macro 1 recitation/);
  assert.match(s, /No class now \| 5\.1 · Computer lab · 2\.8/);   // MZIA has Calculus now, 5.2 has BA29
  assert.equal(widget.url, 'https://aiset.tech/?class=BA29');
  assert.ok(widget.refreshAfterDate > new Date('2026-12-16T10:00+04:00'));
});

test('BA30 in the evening: the computer-lab lecture shows as now', async () => {
  const { lines } = await run({ at: '2026-12-16T18:30', param: 'BA30' });
  assert.match(lines.join(' | '), /now · till 19:45 \| Computer lab \| Computer Literacy lecture/);
});

test('after the last class: says so and shows tomorrow', async () => {
  const { lines } = await run({ at: '2026-12-16T21:00', param: 'BA30' });
  const s = lines.join(' | ');
  assert.match(s, /No more classes today/);
  assert.match(s, /Thu 9:00–10:45 \| MZIA \| Calculus 1 lecture/);
});

test('free rooms only: longest free first, rooms with a class within 30 minutes left out', async () => {
  const { lines } = await run({ at: '2026-12-16T17:40', family: 'large' });
  const s = lines.join(' | ');
  assert.match(s, /Free now/);
  assert.ok(s.indexOf('5.1') < s.indexOf('MZIA'), s);
  assert.doesNotMatch(s, /Computer lab/);   // class at 18:00, 20 minutes away
  assert.match(s, /5\.1 \| rest of day/);
});

test('closed at night; unknown class; offline uses the last copy', async () => {
  assert.match((await run({ at: '2026-12-16T23:30' })).lines.join(' '), /Building closed\. Opens 9:00/);
  assert.match((await run({ at: '2026-12-16T10:00', param: 'BA99' })).lines.join(' '), /No class called BA99.*BA30, BA29/);
  assert.match((await run({ at: '2026-12-16T10:00', offline: true })).lines.join(' '), /No connection yet/);
});

test('every size draws without errors', async () => {
  for (const family of ['small', 'medium', 'large', 'extraLarge', 'accessoryInline', 'accessoryCircular', 'accessoryRectangular']) {
    for (const param of ['', 'BA30']) {
      const { lines } = await run({ at: '2026-12-16T12:15', param, family });
      assert.ok(lines.length > 0 && lines.every((l) => typeof l === 'string' && !/undefined|NaN/.test(l)), `${family} ${param}: ${lines}`);
    }
  }
  assert.deepEqual((await run({ at: '2026-12-16T18:30', param: 'BA30', family: 'accessoryInline' })).lines, ['BA30 now · Computer lab']);
});
