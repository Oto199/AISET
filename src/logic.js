// AISET shared logic — pure functions used by the page, the sync script and the tests.
// All times are ISET local time (Asia/Tbilisi, UTC+4, no DST). Dates are "YYYY-MM-DD", times are minutes after midnight.

export const ROOMS = [
  { id: '5.1', floor: 5, name: 'Room 5.1', kind: 'class' },
  { id: '5.2', floor: 5, name: 'Room 5.2', kind: 'class' },
  { id: '5.5', floor: 5, name: 'Room 5.5', kind: 'class' },
  { id: '5.8', floor: 5, name: 'Meeting Room', kind: 'meeting' },
  { id: '4.4', floor: 4, name: 'Room 4.4', kind: 'class' },
  { id: '3.13', floor: 3, name: 'Room 3.13', kind: 'class' },
  { id: '2.8', floor: 2, name: 'Room 2.8', kind: 'class' },
  { id: '2.2', floor: 2, name: 'Computer Lab', kind: 'lab' },
  { id: 'CH', floor: 1, name: 'Conference Hall', kind: 'hall' },
  { id: 'MMA', floor: 1, name: 'Mzia Mikheladze Auditorium', kind: 'hall' },
  { id: '1.5', floor: 1, name: 'Room 1.5', kind: 'class' },
];
// "5.8" is the meeting room and "2.2" the computer lab: eleven bookable spaces in all.

export const OPEN = 9 * 60;   // building hours used for booking
export const CLOSE = 22 * 60 + 30;
export const STEP = 30;
export const MAX_BOOK = 240; // longest single booking, minutes (the database rules enforce the same)
export const SOON = 60;       // "booked soon" window, minutes

const NUMBERED = ['5.1', '5.2', '5.5', '5.8', '4.4', '3.13', '2.8', '2.2', '1.5'];

// Map a free-text calendar LOCATION to a room id, 'offsite', or null (unmatched).
export function mapRoom(raw) {
  if (!raw) return null;
  const s = String(raw).toLowerCase().replace(/\\,/g, ',').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  if (/\btsu\b|online|moodle|zoom|examination cent|exam cent|library/.test(s)) return 'offsite';
  if (/m[zj]ia|mik[h]?[ea]l[ae]?dze|mikleadze|\bmma\b|მზია/.test(s)) return 'MMA';
  if (/computer\s*lab|კომპიუტერ/.test(s)) return '2.2';
  if (/meeting\s*room|co?n?f?e?rence room|coference room|შეხვედრ/.test(s)) return '5.8';
  if (/conf[a-z]*ce\s*hall|საკონფერენციო/.test(s)) return 'CH';
  const m = s.match(/(\d)\s*[.,]\s*(\d{1,2})\b/);
  if (m) {
    const id = `${m[1]}.${m[2]}`;
    if (NUMBERED.includes(id)) return id;
  }
  return null;
}

// A short name for a location that isn't one of the rooms: '' when none was given.
export function placeName(raw) {
  const s = String(raw || '').replace(/\\,/g, ',').replace(/\s+/g, ' ').trim();
  if (/^tba$/i.test(s)) return '';
  if (/\btsu\b.*exam|exam\w* cent/i.test(s)) return 'TSU exam center';
  return s;
}

// Is this event for the class? Joint sessions list the other classes in `also`.
export const isFor = (e, cohort) => e.c === cohort || !!e.also?.includes(cohort);

// Pull a lecturer / TA name off the end of a course title like "Micro 1 GR A - Lecturer Teimuraz Gogsadze".
export function splitTitle(summary) {
  const t = String(summary || '').replace(/\\,/g, ',').replace(/\s+/g, ' ').trim();
  const NAME = "([A-Z][A-Za-z.'’]+(?:\\s+(?:Mc\\s+|de\\s+)?[A-Z][A-Za-z.'’-]*){1,3})";
  const ROLE = "(?:(?:Lecturers?|Lecture|TA|Instructor|Teacher)\\b\\.?\\s*)?(?:by\\s+)?";
  const dash = t.match(new RegExp(`^(.*?)\\s*[-–]\\s*${ROLE}${NAME}\\s*$`));
  if (dash && dash[1].length > 2) return { course: dash[1].replace(/[\s_-]+$/, ''), lecturer: dash[2] };
  const by = t.match(new RegExp(`^(.*?)\\s+(?:by|with)\\s+${NAME}(?:\\s*\\/.*)?$`));
  if (by && by[1].length > 2) return { course: by[1], lecturer: by[2] };
  return { course: t, lecturer: '' };
}

export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const toHHMM = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const overlaps = (aS, aE, bS, bE) => aS < bE && bS < aE;

// Current ISET wall-clock time from any Date (independent of the viewer's time zone).
export function tbilisiNow(d = new Date()) {
  const t = new Date(d.getTime() + 4 * 3600e3);
  const date = t.toISOString().slice(0, 10);
  return { date, min: t.getUTCHours() * 60 + t.getUTCMinutes(), dow: t.getUTCDay() };
}

export function addDays(date, n) {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const dowOf = (date) => new Date(date + 'T00:00:00Z').getUTCDay();
export function weekStart(date) { const w = dowOf(date); return addDays(date, -((w + 6) % 7)); }

// Everything occupying a room on a date: classes and bookings, sorted, with a common shape.
export function itemsFor(room, date, events, bookings) {
  const out = [];
  for (const e of events) if (e.r === room && e.d === date) out.push({ type: 'class', s: e.s, e: e.e, title: e.t, who: e.l, prog: e.p, cohort: e.c });
  for (const b of bookings) if (b.room === room && b.date === date && !b.cancelled) out.push({ type: 'booking', s: b.start, e: b.end, title: b.purpose, who: b.name, id: b.id, owner: b.owner });
  return out.sort((a, b) => a.s - b.s || a.e - b.e);
}

// free | busy | soon, with the item that makes it so.
export function roomStatus(room, now, events, bookings, filter = {}) {
  const items = itemsFor(room, now.date, filterEvents(events, filter), bookings);
  const cur = items.find((i) => i.s <= now.min && now.min < i.e);
  if (cur) {
    // run through back-to-back items to find when the room frees up
    let until = cur.e;
    for (const i of items) if (i.s <= until && i.e > until) until = i.e;
    return { state: 'busy', item: cur, until };
  }
  const next = items.find((i) => i.s > now.min);
  if (next && next.s - now.min <= SOON) return { state: 'soon', item: next };
  return { state: 'free', item: next || null };
}

// prog: 'all', a programme ('BA' / 'MA'), or a full cohort name such as 'BA class of 2029'.
export function filterEvents(events, { prog } = {}) {
  if (!prog || prog === 'all') return events;
  if (prog === 'BA' || prog === 'MA') return events.filter((e) => e.p === prog);
  return events.filter((e) => isFor(e, prog));
}

// Short chip label for a cohort: 'BA class of 2029' -> 'BA29', 'MA Economics 2028' -> 'MAE28', 'MA Finance 2027' -> 'MAF27'.
export function cohortShort(c) {
  const s = String(c || '');
  const y = (s.match(/(\d{4})/) || [])[1];
  if (!y) return s;
  const yy = y.slice(2);
  if (/^BA/i.test(s)) return 'BA' + yy;
  if (/econ/i.test(s)) return 'MAE' + yy;
  if (/fin/i.test(s)) return 'MAF' + yy;
  return s;
}

// A cohort's classes on a date, in time order.
export function cohortDay(events, cohort, date) {
  return events.filter((e) => isFor(e, cohort) && e.d === date).sort((a, b) => a.s - b.s || a.e - b.e);
}

// The class's exams that aren't over yet, soonest first. Review sessions for an exam don't count.
export function examsAhead(events, cohort, now) {
  return events.filter((e) => isFor(e, cohort) && /\b(exam|midterm|quiz)\b/i.test(e.t) && !/review|consultation|recitation/i.test(e.t)
    && (e.d > now.date || (e.d === now.date && e.e > now.min))).sort((a, b) => a.d.localeCompare(b.d) || a.s - b.s);
}

// Short course name for a room card: "Mathematics for Economists 1 GR. 2" -> "Math 1 lecture",
// "Recitation in Microeconomics 1 Gr. 3" -> "Micro 1 recitation".
export function shortTitle(title) {
  let s = String(title || '').replace(/\s+/g, ' ').trim();
  s = s.replace(/^joint\b\s*-?\s*/i, '').replace(/\s*\((?:elective|optional)\)/gi, '').replace(/\s+TA\s+[A-Z].*$/, '')
    .replace(/\s*\b(?:gr|grp|group)\.?\s*\d*\s*(?:(?:and|&|-)\s*(?:gr\.?\s*)?\d+)?\.?(?=\s|$)/gi, '')
    .replace(/[\s,.-]+$/, '').trim();
  let kind = 'lecture';
  const m = s.match(/^(make-up recitation|recitation|review session|review|seminar|tutorial|tutoring session|office hours?|lab|exam|midterm|final exam|consultation)s?\s+(?:in|for|on|of)\s+(.+)$/i);
  if (m) { kind = m[1].toLowerCase().replace('review session', 'review').replace('tutoring session', 'tutoring').replace(/^office hours?$/, 'office hours'); s = m[2]; }
  else if (/\b(recitation|review|seminar|tutorial|tutoring|exam|midterm|lab|consultation|lecture|meeting|session|office|holiday)\b/i.test(s)) kind = '';
  s = s.replace(/\bmathematics\b/gi, 'Math').replace(/\bmicroeconomics\b/gi, 'Micro').replace(/\bmacroeconomics\b/gi, 'Macro')
    .replace(/\bstatistics\b/gi, 'Stats').replace(/\bintroduction to\b/gi, 'Intro to').replace(/\s+for economists\b/gi, '').replace(/\s+/g, ' ').trim();
  return kind ? `${s} ${kind}` : s;
}

// Join back-to-back sessions of the same class in the same room (09:00–09:45 + 10:00–10:45 -> 09:00–10:45).
export function mergeSessions(list, gap = 15) {
  const out = [];
  for (const e of [...list].sort((a, b) => a.s - b.s || a.e - b.e)) {
    const prev = out.find((x) => x.t === e.t && x.r === e.r && x.d === e.d && e.s >= x.e && e.s - x.e <= gap);
    if (prev) prev.e = Math.max(prev.e, e.e); else out.push({ ...e });
  }
  return out;
}

// A cohort's day grouped by room: { '5.2': [merged sessions…], … }.
export function cohortRooms(events, cohort, date) {
  const out = {};
  for (const e of mergeSessions(cohortDay(events, cohort, date))) (out[e.r] ||= []).push(e);
  return out;
}

// Per room: the cohort's class going on at `now`, or its next one later that day (null if none left).
export function cohortNext(events, cohort, now) {
  const out = {};
  for (const e of cohortDay(events, cohort, now.date)) if (e.e > now.min && !out[e.r]) out[e.r] = e;
  return out;
}

// Validate a booking request. Returns an array of error strings (empty = OK).
export function validateBooking(req, { events, bookings, now }) {
  const errs = [];
  const { room, date, start, end, name, email, purpose } = req;
  if (!ROOMS.some((r) => r.id === room)) errs.push('Pick a room.');
  if (!name || name.trim().length < 2) errs.push('Enter your name.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) errs.push('Enter a valid email.');
  if (!purpose || purpose.trim().length < 3) errs.push('Say what the room is for.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { errs.push('Pick a date.'); return errs; }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start % STEP || end % STEP) errs.push('Times must be on the half hour.');
  if (end <= start) errs.push('End must be after start.');
  else if (end - start > MAX_BOOK) errs.push(`A booking can be at most ${MAX_BOOK / 60} hours. Make two if you need longer.`);
  if (start < OPEN || end > CLOSE) errs.push(`Bookings must be between ${toHHMM(OPEN)} and ${toHHMM(CLOSE)}.`);
  if (dowOf(date) === 0) errs.push('The building is closed on Sundays.');
  if (date < now.date || (date === now.date && start < now.min)) errs.push('That time has already passed.');
  if (errs.length) return errs;
  const clash = itemsFor(room, date, events, bookings).find((i) => overlaps(start, end, i.s, i.e));
  if (clash) errs.push(`${clash.type === 'class' ? 'A class' : 'Another booking'} is in the room ${toHHMM(clash.s)}–${toHHMM(clash.e)}${clash.title ? ` (${clash.title})` : ''}.`);
  return errs;
}

// Free gaps in a room on a date, within building hours, at least minLen long.
export function freeGaps(room, date, events, bookings, minLen = STEP) {
  const items = itemsFor(room, date, events, bookings);
  const gaps = [];
  let t = OPEN;
  for (const i of items) {
    if (i.s > t) gaps.push([t, Math.min(i.s, CLOSE)]);
    t = Math.max(t, i.e);
  }
  if (t < CLOSE) gaps.push([t, CLOSE]);
  return gaps.filter(([a, b]) => b - a >= minLen);
}

// Rooms free for [start, start+dur) on date.
export function findFree(date, start, dur, events, bookings) {
  const end = start + dur;
  return ROOMS.filter((r) => !itemsFor(r.id, date, events, bookings).some((i) => overlaps(start, end, i.s, i.e)));
}

// Parse a search like "free room at 14:00 tue for 2h" / "thursday 10:30 90m". Returns {date,start,dur} or null.
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
export function parseQuery(q, now) {
  const s = String(q || '').toLowerCase();
  let date = now.date;
  const dm = s.match(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\b/);
  if (/\btomorrow\b/.test(s)) date = addDays(now.date, 1);
  else if (dm) { const want = DAYS.indexOf(dm[1]); date = addDays(now.date, (want - now.dow + 7) % 7); }
  const iso = s.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (iso) date = iso[1];
  const tm = s.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b(?!\s*(?:h|hr|hrs|hour|hours|m|min|mins|minutes)\b)/);
  if (!tm) return null;
  let h = +tm[1]; const mi = +(tm[2] || 0);
  if (tm[3] === 'pm' && h < 12) h += 12;
  if (tm[3] === 'am' && h === 12) h = 0;
  if (!tm[3] && h < 8) h += 12;
  let dur = 60;
  const dh = s.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/);
  const dmn = s.match(/(\d+)\s*(?:m|min|mins|minutes)\b/);
  if (dh) dur = Math.round(parseFloat(dh[1]) * 60);
  else if (dmn) dur = +dmn[1];
  return { date, start: h * 60 + mi, dur };
}

// Everything a class has on a date, in its building rooms and elsewhere (TSU, online, no room yet), in time order.
export function classDay(data, cohort, date) {
  return mergeSessions(cohortDay([...(data?.events || []), ...(data?.elsewhere || [])], cohort, date));
}
// The Monday to open the schedule on: this week, or the next one when this week has nothing left.
export function openingWeek(data, cohort, now) {
  const w = weekStart(now.date);
  for (let d = now.date; d < addDays(w, 7); d = addDays(d, 1)) if (classDay(data, cohort, d).some((e) => d > now.date || e.e > now.min)) return w;
  return addDays(w, 7);
}
export const isExam = (title) => /\b(exam|midterm|quiz)\b/i.test(title) && !/review|consultation|recitation/i.test(title);
