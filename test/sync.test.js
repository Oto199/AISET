import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseIcs, dedupe, CALENDARS } from '../scripts/sync.mjs';

const cal = { prog: 'BA', cohort: 'BA class of 2028' };
const ics = (body) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:test\r\nX-WR-TIMEZONE:Asia/Tbilisi\r\n${body}END:VCALENDAR\r\n`;
const ev = (lines) => `BEGIN:VEVENT\r\n${lines.join('\r\n')}\r\nEND:VEVENT\r\n`;

test('parses single, UTC and folded events and maps rooms', () => {
  const text = ics(
    ev(['UID:a', 'DTSTART;TZID=Asia/Tbilisi:20261214T090000', 'DTEND;TZID=Asia/Tbilisi:20261214T094500', 'LOCATION:Mzia Mikeladze Auditorium ', 'SUMMARY:Microeconomics 1 GR A - Lecturer Teimu', ' raz Gogsadze']) +
    ev(['UID:b', 'DTSTART:20261214T150000Z', 'DTEND:20261214T163000Z', 'LOCATION:room 5.1', 'SUMMARY:Micro I by Teimuraz Gogsadze']) +
    ev(['UID:c', 'DTSTART;VALUE=DATE:20261214', 'DTEND;VALUE=DATE:20261215', 'LOCATION:5.5', 'SUMMARY:Holiday']) +
    ev(['UID:d', 'DTSTART:20261214T080000Z', 'DTEND:20261214T090000Z', 'LOCATION:TSU Exam Centre', 'SUMMARY:Exam']) +
    ev(['UID:e', 'DTSTART:20261214T080000Z', 'DTEND:20261214T090000Z', 'LOCATION:TBA', 'SUMMARY:Who knows'])
  );
  const { events, unmatched } = parseIcs(text, cal, '2026-12-01', '2026-12-31');
  assert.deepEqual(events, [
    { r: 'MMA', d: '2026-12-14', s: 540, e: 585, t: 'Microeconomics 1 GR A', l: 'Teimuraz Gogsadze', p: 'BA', c: 'BA class of 2028' },
    { r: '5.1', d: '2026-12-14', s: 19 * 60, e: 20 * 60 + 30, t: 'Micro I', l: 'Teimuraz Gogsadze', p: 'BA', c: 'BA class of 2028' },
  ]);
  assert.deepEqual([...unmatched], [['TBA', 1]]);
});

test('expands weekly recurrences with EXDATE, moved and cancelled occurrences, and the window', () => {
  const text = ics(
    ev(['UID:r', 'DTSTART;TZID=Asia/Tbilisi:20261130T100000', 'DTEND;TZID=Asia/Tbilisi:20261130T104500', 'RRULE:FREQ=WEEKLY;BYDAY=MO;UNTIL=20261228T235959Z', 'EXDATE;TZID=Asia/Tbilisi:20261207T100000', 'LOCATION:2.8', 'SUMMARY:English 1 - Lecturer Ia Gioshvili']) +
    ev(['UID:r', 'RECURRENCE-ID;TZID=Asia/Tbilisi:20261214T100000', 'DTSTART;TZID=Asia/Tbilisi:20261214T120000', 'DTEND;TZID=Asia/Tbilisi:20261214T124500', 'LOCATION:3.13', 'SUMMARY:English 1 - Lecturer Ia Gioshvili']) +
    ev(['UID:r', 'RECURRENCE-ID;TZID=Asia/Tbilisi:20261221T100000', 'DTSTART;TZID=Asia/Tbilisi:20261221T100000', 'DTEND;TZID=Asia/Tbilisi:20261221T104500', 'STATUS:CANCELLED', 'LOCATION:2.8', 'SUMMARY:English 1'])
  );
  const { events } = parseIcs(text, cal, '2026-12-01', '2027-01-31');
  assert.deepEqual(events.map((e) => `${e.d} ${e.s} ${e.r}`), ['2026-12-14 720 3.13', '2026-12-28 600 2.8']);
});

test('dedupe drops the same class listed in two cohorts', () => {
  const a = { r: '5.5', d: '2026-12-14', s: 600, e: 645, t: 'Joint', l: '', p: 'BA', c: 'x' };
  assert.equal(dedupe([a, { ...a, c: 'y' }]).length, 1);
});

test('real downloaded feeds parse, and all 8 calendars are configured', { skip: !fs.existsSync('data/raw/ba-2028.ics') }, () => {
  assert.equal(CALENDARS.length, 8);
  let total = 0;
  for (const c of CALENDARS) total += parseIcs(fs.readFileSync(`data/raw/${c.key}.ics`, 'utf8'), c, '2026-09-01', '2027-01-31').events.length;
  assert.ok(total > 500, `got ${total}`);
});
