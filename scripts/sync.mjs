import { pathToFileURL } from 'node:url';
// Fetch ISET's public class-schedule calendars, expand recurrences, map rooms, write data/schedule.json.
// Usage: node scripts/sync.mjs [--offline]   (--offline re-parses the last downloaded data/raw/*.ics)
import fs from 'node:fs/promises';
import ICAL from 'ical.js';
import { mapRoom, placeName, splitTitle, toHHMM, tbilisiNow, addDays } from '../src/logic.js';

export const CALENDARS = [
  { key: 'ba-2030', prog: 'BA', cohort: 'BA class of 2030', id: 'c_dbce19aba5b000efda5711585e65e061fd2957b92a4c9c36fc47740669e8116d' },
  { key: 'ba-2029', prog: 'BA', cohort: 'BA class of 2029', id: 'c_4aff5f701e8a59a032f1f44e02bb22fd66cba13b83bd75ee001fda73065f836b' },
  { key: 'ba-2028', prog: 'BA', cohort: 'BA class of 2028', id: 'c_cafa85478227bc419b9f9cf159b889cb880b8d7347293b982922ba99b42cc7ee' },
  { key: 'ba-2027', prog: 'BA', cohort: 'BA class of 2027', id: 'c_fd6b430df079d891d729b0a648064fbf0aa8922d59f1b7f8cb6e6cd5824d2ecd' },
  { key: 'mae-2028', prog: 'MA', cohort: 'MA Economics 2028', id: 'c_1dd36e6deb777b0ba701fcc7b0813a1dca10cd111d20dd54f032469a629e47cc' },
  { key: 'mae-2027', prog: 'MA', cohort: 'MA Economics 2027', id: 'c_b2c315658e4e1fa5f27c968034823521d5e96439196e27f38429fa6e7acda6ac' },
  { key: 'maf-2028', prog: 'MA', cohort: 'MA Finance 2028', id: 'c_aa26d4933b9c6655a6f7bbc743eb7ed23154df0dec6e313da13ce071e8d23d48' },
  { key: 'maf-2027', prog: 'MA', cohort: 'MA Finance 2027', id: 'c_6a97e7fb40a90a2ffebf0fa831ccfe6a2bcfb70fec595339ee03c62f168f3c6a' },
];
export const icsUrl = (id) => `https://calendar.google.com/calendar/ical/${encodeURIComponent(id + '@group.calendar.google.com')}/public/basic.ics`;

// ICAL.Time -> ISET local {d, m}. Tbilisi is UTC+4 year-round.
function local(t) {
  const js = t.toJSDate(); // correct instant (ical.js resolves TZID/UTC)
  const n = tbilisiNow(js);
  return { d: n.date, m: n.min };
}

// Parse one ICS text into occurrences within [from, to] (YYYY-MM-DD, inclusive).
export function parseIcs(text, cal, from, to) {
  const comp = new ICAL.Component(ICAL.parse(text));
  // ical.js needs the VTIMEZONE registered to resolve TZID; Tbilisi has none in some feeds, so register a fixed +04.
  for (const tz of comp.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(new ICAL.Timezone(tz));
  if (!ICAL.TimezoneService.has('Asia/Tbilisi')) {
    ICAL.TimezoneService.register(new ICAL.Timezone({ tzid: 'Asia/Tbilisi', component: ICAL.Component.fromString('BEGIN:VTIMEZONE\r\nTZID:Asia/Tbilisi\r\nBEGIN:STANDARD\r\nDTSTART:19700101T000000\r\nTZOFFSETFROM:+0400\r\nTZOFFSETTO:+0400\r\nEND:STANDARD\r\nEND:VTIMEZONE') }));
  }
  const vevents = comp.getAllSubcomponents('vevent');
  const overrides = new Map(); // uid -> [Event with recurrence-id]
  const masters = [];
  for (const v of vevents) {
    if (v.getFirstPropertyValue('status') === 'CANCELLED' && !v.hasProperty('recurrence-id')) continue;
    const ev = new ICAL.Event(v);
    if (ev.isRecurrenceException()) {
      if (!overrides.has(ev.uid)) overrides.set(ev.uid, []);
      overrides.get(ev.uid).push(ev);
    } else masters.push(ev);
  }
  for (const m of masters) for (const o of overrides.get(m.uid) || []) m.relateException(o);

  const out = [], elsewhere = [];
  const unmatched = new Map();
  const endLimit = ICAL.Time.fromDateString(addDays(to, 1));
  const push = (item, start, end, status) => {
    if (status === 'CANCELLED') return;
    if (start.isDate) return; // all-day items (holidays, deadlines) don't occupy rooms
    const a = local(start), b = local(end);
    if (a.d < from || a.d > to) return;
    const eMin = b.d === a.d ? b.m : 24 * 60;
    if (eMin <= a.m) return;
    const loc = item.location || '';
    const room = mapRoom(loc);
    if (room === null && loc.trim()) unmatched.set(loc.trim(), (unmatched.get(loc.trim()) || 0) + 1);
    const { course, lecturer } = splitTitle(item.summary);
    // Not in one of the building's rooms (TSU exams, online, no room given): kept apart, so a class still sees it.
    if (room === null || room === 'offsite') { elsewhere.push({ r: placeName(loc), d: a.d, s: a.m, e: eMin, t: course, c: cal.cohort }); return; }
    out.push({ r: room, d: a.d, s: a.m, e: eMin, t: course, l: lecturer, p: cal.prog, c: cal.cohort });
  };
  for (const ev of masters) {
    if (!ev.isRecurring()) { push(ev, ev.startDate, ev.endDate, ev.component.getFirstPropertyValue('status')); continue; }
    const it = ev.iterator();
    let next, guard = 0;
    while ((next = it.next()) && guard++ < 2000) {
      if (next.compare(endLimit) > 0) break;
      const det = ev.getOccurrenceDetails(next);
      push(det.item, det.startDate, det.endDate, det.item.component.getFirstPropertyValue('status'));
    }
  }
  return { events: out, elsewhere, unmatched };
}

export function dedupe(events) {
  // The same session in two calendars is one event; `also` lists the other classes that share it.
  const seen = new Map();
  for (const e of events) {
    const k = `${e.r}|${e.d}|${e.s}|${e.e}|${e.t}`, first = seen.get(k);
    if (!first) seen.set(k, { ...e });
    else if (first.c !== e.c && !first.also?.includes(e.c)) (first.also ||= []).push(e.c);
  }
  return [...seen.values()]
    .sort((a, b) => a.d.localeCompare(b.d) || a.s - b.s || a.r.localeCompare(b.r));
}

async function main() {
  const offline = process.argv.includes('--offline');
  const today = tbilisiNow().date;
  const from = addDays(today, -21), to = addDays(today, 180);
  await fs.mkdir('data/raw', { recursive: true });
  let all = [], elsewhere = [];
  const unmatched = new Map();
  const sources = [];
  for (const cal of CALENDARS) {
    let text;
    if (offline) text = await fs.readFile(`data/raw/${cal.key}.ics`, 'utf8');
    else {
      const res = await fetch(icsUrl(cal.id));
      if (!res.ok) throw new Error(`${cal.key}: HTTP ${res.status} from calendar.google.com`);
      text = await res.text();
      await fs.writeFile(`data/raw/${cal.key}.ics`, text);
    }
    const { events, elsewhere: ew, unmatched: um } = parseIcs(text, cal, from, to);
    for (const [k, v] of um) unmatched.set(k, (unmatched.get(k) || 0) + v);
    sources.push({ key: cal.key, cohort: cal.cohort, events: events.length });
    all = all.concat(events); elsewhere = elsewhere.concat(ew);
  }
  all = dedupe(all); elsewhere = dedupe(elsewhere);
  const out = { syncedAt: new Date().toISOString(), live: !offline || undefined, window: { from, to }, sources, unmatched: Object.fromEntries([...unmatched].sort((a, b) => b[1] - a[1])), events: all, elsewhere };
  await fs.writeFile('data/schedule.json', JSON.stringify(out));
  console.log(`events ${all.length} (${from} → ${to}), elsewhere ${elsewhere.length}, shared by classes ${all.filter((e) => e.also).length}`);
  for (const s of sources) console.log(`  ${s.cohort.padEnd(20)} ${s.events}`);
  console.log('unmatched locations:', out.unmatched);
}
// Run when called directly (works with Windows paths too), not when imported by the tests.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch((e) => { console.error(e.message); process.exit(1); });
