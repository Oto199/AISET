import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapRoom, splitTitle, validateBooking, roomStatus, freeGaps, findFree, parseQuery, overlaps, toMin, ROOMS, tbilisiNow, weekStart, cohortShort, cohortDay, cohortNext, filterEvents, shortTitle, mergeSessions, cohortRooms, classDay, openingWeek, isExam } from '../src/logic.js';

test('room mapping: every spelling seen in ISET calendars', () => {
  const cases = {
    '5.5': '5.5', 'room 5.1': '5.1', 'Room 5.2 ': '5.2', 'Aud. 4.4': '4.4', '3.13': '3.13', 'room 3.13': '3.13', 'room 1.5': '1.5', '2.8 ': '2.8',
    'Mzia Mikeladze Auditorium': 'MMA', 'Mzia MIkeladze Auditorium ': 'MMA', 'Mzia Mikleadze Auditorium': 'MMA', 'Mzia Mikheladze Auditorium': 'MMA', 'Mzia Mikeladze Auditorium (MMA)': 'MMA', 'mzia mikeladze auditorium': 'MMA', 'Mzia Mikeladze': 'MMA', 'მზია მიქელაძის აუდიტორია': 'MMA',
    'Conference Hall': 'CH', 'conference hall': 'CH', 'Conferece hall': 'CH', 'ISET Conference Hall': 'CH', 'Conference Hall of ISET': 'CH', 'საკონფერენციო დარბაზი': 'CH',
    'Computer Lab': '2.2', 'ISET Computer Lab ': '2.2', 'Computer Lab\\, Floor 2': '2.2', 'computer lab, 2nd floor': '2.2', 'Room 2.2': '2.2',
    'Meeting Room': '5.8', 'Conference room': '5.8', 'Coference room': '5.8', '5.8': '5.8',
    'TSU examination center': 'offsite', 'TSU Exam Centre': 'offsite', 'Online': 'offsite', 'moodle': 'offsite', 'TSU 1st Building\\, Library ': 'offsite',
  };
  for (const [raw, want] of Object.entries(cases)) assert.equal(mapRoom(raw), want, raw);
  for (const raw of ['TBA', 'English Department 3.12', '', null, 'ISET Building']) assert.equal(mapRoom(raw), null, String(raw));
});

test('every room id the mapper returns is a real room', () => {
  const ids = new Set(ROOMS.map((r) => r.id));
  for (const raw of ['5.1', '5.2', '5.5', '5.8', '4.4', '3.13', '2.8', '2.2', '1.5', 'Conference Hall', 'Mzia Mikeladze Auditorium']) assert.ok(ids.has(mapRoom(raw)), raw);
  assert.equal(ROOMS.length, 11);
});

test('course / lecturer split', () => {
  assert.deepEqual(splitTitle('Microeconomics 1 GR A - Lecturer Teimuraz Gogsadze'), { course: 'Microeconomics 1 GR A', lecturer: 'Teimuraz Gogsadze' });
  assert.deepEqual(splitTitle('Recitation in Calculus 1_GR A.1 - TA Giorgi Shavreshiani'), { course: 'Recitation in Calculus 1_GR A.1', lecturer: 'Giorgi Shavreshiani' });
  assert.deepEqual(splitTitle('International Trade GR 2-Lecturer by Lasha Chochua'), { course: 'International Trade GR 2', lecturer: 'Lasha Chochua' });
  assert.deepEqual(splitTitle('Microeconomics I by Teimuraz Gogsadze'), { course: 'Microeconomics I', lecturer: 'Teimuraz Gogsadze' });
  assert.deepEqual(splitTitle('Topics in Economics Gr. 1 - Lecture Giorgi Bakradze'), { course: 'Topics in Economics Gr. 1', lecturer: 'Giorgi Bakradze' });
  assert.deepEqual(splitTitle('Tutoring in Political Economy with Daniela Gvazava/Volunteer TA'), { course: 'Tutoring in Political Economy', lecturer: 'Daniela Gvazava' });
  assert.deepEqual(splitTitle('Final Exam in Quantitative Methods for Finance 1'), { course: 'Final Exam in Quantitative Methods for Finance 1', lecturer: '' });
});

const now = { date: '2026-12-14', min: toMin('10:20'), dow: 1 }; // Monday
const events = [
  { r: '5.5', d: '2026-12-14', s: toMin('10:00'), e: toMin('10:45'), t: 'English 1', l: 'Ia', p: 'BA' },
  { r: '5.5', d: '2026-12-14', s: toMin('10:45'), e: toMin('11:45'), t: 'English 2', l: 'Ia', p: 'BA' },
  { r: 'CH', d: '2026-12-14', s: toMin('11:00'), e: toMin('11:45'), t: 'Probability', l: 'Rati', p: 'BA' },
  { r: '5.1', d: '2026-12-14', s: toMin('19:00'), e: toMin('20:30'), t: 'Micro I', l: 'T', p: 'MA' },
];
const bookings = [{ id: 'b1', room: '4.4', date: '2026-12-14', start: toMin('10:00'), end: toMin('12:00'), purpose: 'Study group', name: 'Ana' },
  { id: 'b2', room: '4.4', date: '2026-12-14', start: toMin('14:00'), end: toMin('15:00'), purpose: 'Old', name: 'X', cancelled: true }];
const ok = { room: '4.4', date: '2026-12-15', start: toMin('12:00'), end: toMin('13:30'), name: 'Nino', email: 'nino@iset.ge', purpose: 'Group project' };

test('overlap is half-open', () => {
  assert.ok(overlaps(600, 660, 630, 700));
  assert.ok(!overlaps(600, 660, 660, 700));
  assert.ok(!overlaps(660, 700, 600, 660));
  assert.ok(overlaps(600, 700, 620, 640));
});

test('valid booking passes', () => assert.deepEqual(validateBooking(ok, { events, bookings, now }), []));

test('booking refused on class clash', () => {
  const e = validateBooking({ ...ok, room: '5.5', date: '2026-12-14', start: toMin('11:30'), end: toMin('12:30') }, { events, bookings, now });
  assert.match(e.join(), /A class is in the room 10:45–11:45/);
});

test('booking refused on double booking, but cancelled bookings free the slot', () => {
  assert.match(validateBooking({ ...ok, date: '2026-12-14', start: toMin('11:30'), end: toMin('12:30') }, { events, bookings, now }).join(), /Another booking/);
  assert.deepEqual(validateBooking({ ...ok, date: '2026-12-14', start: toMin('14:00'), end: toMin('15:00') }, { events, bookings, now }), []);
  assert.deepEqual(validateBooking({ ...ok, date: '2026-12-14', start: toMin('12:00'), end: toMin('13:00') }, { events, bookings, now }), [], 'back-to-back is fine');
});

test('booking refused in the past, off the half hour, outside hours, on Sunday, with bad fields', () => {
  const v = (x) => validateBooking({ ...ok, ...x }, { events, bookings, now }).join(' | ');
  assert.match(v({ date: '2026-12-13' }), /already passed/);
  assert.match(v({ date: '2026-12-14', start: toMin('10:00'), end: toMin('11:00') }), /already passed/);
  assert.match(v({ start: toMin('12:15') }), /half hour/);
  assert.match(v({ start: toMin('08:00') }), /between 09:00 and 22:30/);
  assert.match(v({ end: toMin('23:00') }), /between/);
  assert.match(v({ end: toMin('12:00') }), /End must be after start/);
  assert.match(v({ date: '2026-12-20' }), /Sundays/);
  assert.match(v({ email: 'nope' }), /valid email/);
  assert.match(v({ name: '' }), /your name/);
  assert.match(v({ purpose: '' }), /for/);
  assert.match(v({ room: 'X' }), /Pick a room/);
});

test('room status: busy (through back-to-back classes), soon, free, booking-busy, program filter', () => {
  const st = (r, f) => roomStatus(r, now, events, bookings, f);
  const b = st('5.5');
  assert.equal(b.state, 'busy'); assert.equal(b.until, toMin('11:45'));
  assert.equal(st('CH').state, 'soon');
  assert.equal(st('5.1').state, 'free');
  assert.equal(st('4.4').state, 'busy');
  assert.equal(st('4.4').item.type, 'booking');
  assert.equal(st('5.5', { prog: 'MA' }).state, 'free', 'MA filter hides BA classes');
});

test('free gaps and free-room search', () => {
  assert.deepEqual(freeGaps('5.5', '2026-12-14', events, bookings), [[540, 600], [705, 1350]]);
  const free = findFree('2026-12-14', toMin('11:00'), 60, events, bookings).map((r) => r.id);
  assert.ok(!free.includes('5.5') && !free.includes('CH') && !free.includes('4.4'));
  assert.ok(free.includes('5.1') && free.includes('MMA'));
});

test('search query parsing', () => {
  assert.deepEqual(parseQuery('free room at 14:00 Tue for 2h', now), { date: '2026-12-15', start: 840, dur: 120 });
  assert.deepEqual(parseQuery('thursday 10:30 90 min', now), { date: '2026-12-17', start: 630, dur: 90 });
  assert.deepEqual(parseQuery('3pm tomorrow', now), { date: '2026-12-15', start: 900, dur: 60 });
  assert.deepEqual(parseQuery('at 2 for 1.5 hours', now), { date: '2026-12-14', start: 840, dur: 90 });
  assert.deepEqual(parseQuery('mon 9', now), { date: '2026-12-14', start: 540, dur: 60 });
  assert.equal(parseQuery('anything', now), null);
});

test('Tbilisi clock is independent of the viewer zone', () => {
  assert.deepEqual(tbilisiNow(new Date('2026-12-14T20:30:00Z')), { date: '2026-12-15', min: 30, dow: 2 });
  assert.equal(weekStart('2026-12-17'), '2026-12-14');
  assert.equal(weekStart('2026-12-20'), '2026-12-14');
});

test('cohort chips: short labels, a cohort day, and each room\'s next class', () => {
  assert.equal(cohortShort('BA class of 2029'), 'BA29');
  assert.equal(cohortShort('MA Economics 2028'), 'MAE28');
  assert.equal(cohortShort('MA Finance 2027'), 'MAF27');
  const ev = [
    { r: '5.2', d: '2026-12-15', s: 600, e: 675, t: 'Macro', c: 'BA class of 2029', p: 'BA' },
    { r: '5.2', d: '2026-12-15', s: 1020, e: 1095, t: 'Micro', c: 'BA class of 2029', p: 'BA' },
    { r: 'CH', d: '2026-12-15', s: 840, e: 915, t: 'Stats', c: 'BA class of 2029', p: 'BA' },
    { r: '5.1', d: '2026-12-15', s: 840, e: 915, t: 'Other', c: 'BA class of 2030', p: 'BA' },
  ];
  assert.deepEqual(cohortDay(ev, 'BA class of 2029', '2026-12-15').map((e) => e.t), ['Macro', 'Stats', 'Micro']);
  const next = cohortNext(ev, 'BA class of 2029', { date: '2026-12-15', min: 780 });
  assert.equal(next['5.2'].t, 'Micro', 'past lecture skipped, later one shown');
  assert.equal(next.CH.t, 'Stats');
  assert.equal(next['5.1'], undefined, 'other cohorts ignored');
  assert.equal(filterEvents(ev, { prog: 'BA class of 2030' }).length, 1);
  assert.equal(filterEvents(ev, { prog: 'BA' }).length, 4);
});

test('short lecture names and per-room class lists', () => {
  assert.equal(shortTitle('Mathematics for Economists 1 GR. 2'), 'Math 1 lecture');
  assert.equal(shortTitle('Recitation in Microeconomics 1 Gr. 3'), 'Micro 1 recitation');
  assert.equal(shortTitle('Recitation in Econometrics 1 Gr. 2'), 'Econometrics 1 recitation');
  assert.equal(shortTitle('Political Science GR 1'), 'Political Science lecture');
  assert.equal(shortTitle('Review session in Mathematics'), 'Math review');
  const ev = [
    { r: 'MMA', d: '2026-12-15', s: 540, e: 585, t: 'Math', c: 'X' },
    { r: 'MMA', d: '2026-12-15', s: 600, e: 645, t: 'Math', c: 'X' },
    { r: 'MMA', d: '2026-12-15', s: 900, e: 945, t: 'Stats', c: 'X' },
    { r: '5.2', d: '2026-12-15', s: 600, e: 645, t: 'Math', c: 'X' },
  ];
  assert.deepEqual(mergeSessions(ev).map((e) => [e.r, e.s, e.e]), [['MMA', 540, 645], ['5.2', 600, 645], ['MMA', 900, 945]]);
  const rooms = cohortRooms(ev, 'X', '2026-12-15');
  assert.equal(rooms.MMA.length, 2); assert.equal(rooms['5.2'].length, 1);
});

test('bookings are capped at 4 hours, like the database rules', async () => {
  const { validateBooking } = await import('../src/logic.js');
  const base = { room: '3.13', date: '2026-12-21', name: 'Nino', email: 'nino@iset.ge', purpose: 'Study group' };
  const ctx = { events: [], bookings: [], now: { date: '2026-12-16', min: 600 } };
  assert.deepEqual(validateBooking({ ...base, start: 600, end: 840 }, ctx), []);
  assert.match(validateBooking({ ...base, start: 600, end: 870 }, ctx).join(' '), /at most 4 hours/);
});

test('schedule page: a class day joins rooms and places elsewhere, in time order', () => {
  const c = 'BA class of 2029', data = {
    events: [{ r: '4.4', d: '2026-12-24', s: 720, e: 765, t: 'Accounting', c }, { r: '4.4', d: '2026-12-24', s: 765, e: 810, t: 'Accounting', c }, { r: '5.2', d: '2026-12-24', s: 600, e: 645, t: 'Other', c: 'BA class of 2030' }],
    elsewhere: [{ r: 'TSU', d: '2026-12-24', s: 540, e: 600, t: 'Final Exam in Math', c }],
  };
  assert.deepEqual(classDay(data, c, '2026-12-24').map((e) => [e.r, e.s, e.e]), [['TSU', 540, 600], ['4.4', 720, 810]]);
  assert.deepEqual(classDay(null, c, '2026-12-24'), []);
  // Thu 24 Dec: this week while something is left, the next week once it is over.
  assert.equal(openingWeek(data, c, { date: '2026-12-24', min: 800 }), '2026-12-21');
  assert.equal(openingWeek(data, c, { date: '2026-12-24', min: 811 }), '2026-12-28');
  assert.equal(isExam('Final Exam in Math'), true); assert.equal(isExam('Midterm Exam Review Session'), false);
});
