import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIcs, dedupe } from '../scripts/sync.mjs';
import { cohortDay, examsAhead, placeName, shortTitle } from '../src/logic.js';

const ics = (loc) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nDTSTART:20261223T060000Z\r\nDTEND:20261223T080000Z\r\nSUMMARY:Final Exam in Statistics\r\n${loc ? `LOCATION:${loc}\r\n` : ''}END:VEVENT\r\nEND:VCALENDAR`;
const parse = (loc, cohort = 'BA class of 2029') => parseIcs(ics(loc), { prog: 'BA', cohort }, '2026-12-01', '2026-12-31');

test('classes outside the rooms are kept in their own list, never in a room', () => {
  for (const [loc, name] of [['TSU Examination Centre', 'TSU exam center'], ['Online', 'Online'], ['Roy Southworth Hall', 'Roy Southworth Hall'], ['', '']]) {
    const { events, elsewhere } = parse(loc);
    assert.equal(events.length, 0);
    assert.deepEqual(elsewhere.map((e) => [e.r, e.d, e.s, e.e]), [[name, '2026-12-23', 600, 720]], loc);
  }
  assert.equal(parse('Room 5.1').elsewhere.length, 0);
  assert.equal(placeName('TBA'), '');
});

test('a joint class shows for every class that shares it, and once in the room', () => {
  const all = dedupe(['MA Economics 2028', 'MA Finance 2028', 'MA Finance 2028'].flatMap((c) => parse('Room 5.1', c).events));
  assert.equal(all.length, 1);
  for (const c of ['MA Economics 2028', 'MA Finance 2028']) assert.equal(cohortDay(all, c, '2026-12-23').length, 1, c);
  assert.equal(cohortDay(all, 'BA class of 2029', '2026-12-23').length, 0);
});

test('a public holiday is not called a lecture', () => assert.equal(shortTitle('PUBLIC HOLIDAY'), 'PUBLIC HOLIDAY'));

test('exams ahead: only the class\'s own, not over yet, without review sessions, soonest first', () => {
  const e = (d, s, t, c = 'BA class of 2029', also) => ({ r: '', d, s, e: s + 60, t, c, also });
  const list = examsAhead([
    e('2027-01-15', 540, 'Final exam in Economic History'), e('2026-12-23', 600, 'Midterm in Stats'), e('2026-12-23', 480, 'Quiz over already'),
    e('2026-12-24', 660, 'Midterm Exam Review Session in Financial Accounting'), e('2027-01-11', 540, 'Final exam in Game Theory', 'BA class of 2028'),
    e('2027-01-12', 540, 'Make-up exam in Trade', 'BA class of 2028', ['BA class of 2029']), e('2027-01-13', 540, 'Calculus 1'),
  ], 'BA class of 2029', { date: '2026-12-23', min: 600 });
  assert.deepEqual(list.map((x) => x.t), ['Midterm in Stats', 'Make-up exam in Trade', 'Final exam in Economic History']);
});
