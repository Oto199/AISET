// UI strings. To add Georgian, add a `ka` block with the same keys and set LANG = 'ka' (or read it from a toggle).
const STR = {
  en: {
    tagline: 'Rooms at ISET, live', tbilisi: 'Tbilisi time', find: 'Find', all: 'All classes', live: 'Live', freeOnly: 'Only free rooms',
    free: 'Free', soonL: 'Starts within the hour', busy: 'In use', myBookings: 'My bookings', whereFrom: 'Where the schedule comes from',
    today: 'Today', day: 'Day', week: 'Week', bookThis: 'Book this room', date: 'Date', from: 'From', to: 'To', name: 'Your name', email: 'Email',
    purpose: 'What is it for?', confirm: 'Book it',
    floor5: 'Fifth floor', floor4: 'Fourth floor', floor3: 'Third floor', floor2: 'Second floor', floor1: 'Ground floor', floorL: 'Floor', floorN: 'Floor {n}',
    room: 'Classroom', entrance: 'Entrance', yours: 'Yours',
    kind_class: 'classroom', kind_meeting: 'meeting room', kind_lab: 'computer lab', kind_hall: 'hall',
    busyClass: '{what} · until {until}', busyBook: 'Booked: {what} · until {until}', soon: '{what} at {at}', freeUntil: 'Free until {at}', freeRest: 'Free for the rest of the day', closed: 'Building closed',
    bookGap: 'Free {a}–{b} · book', yourBooking: 'Your booking', bookedBy: 'Booked by {who}', now: 'Now', nothing: 'No classes', sunday: 'Closed on Sundays', items: 'items',
    weekHint: 'Red blocks are classes, blue are bookings. Pick a day to book.',
    noBookings: 'No bookings yet. Pick a free room in the building above.', open: 'Open room', cancel: 'Cancel', sure: 'Yes, cancel', cancelled: 'Booking cancelled',
    booked: 'Booked {room}, {when}', saveFailed: 'Could not save. Check your connection and try again.', notReady: 'Bookings are still connecting. Try again in a moment.',
    raceLost: 'Someone booked {room} at the same moment, just before you, so your booking was withdrawn.',
    dbError: 'Lost the connection to shared bookings.', connecting: 'Connecting to shared bookings…',
    localNote: '<b>Preview mode.</b> Bookings are saved in this browser only. Open AISET on claude.ai to share them with everyone.',
    searchHelp: 'Try a time and a day, like “14:00 Tue for 2h” or “tomorrow 10:30 90 min”.', searchHead: 'Free {when}:', noneFree: 'No room is free then.', clear: 'Clear',
    synced: 'Schedule synced {when}', sample: 'sample data', stale: 'may be out of date', loadFailed: 'Could not load the schedule',
    sessions: 'class sessions loaded', calendars: 'ISET calendars',
    srcText: 'Class times are read from ISET’s eight public class calendars (BA classes of 2027–2030, MA Economics and MA Finance) on iset.ge, from {from} to {to}, and combined with bookings made here. Exams at TSU and online sessions are left out. If a class moves, the schedule updates at the next sync.',
  },
};
let LANG = 'en';
export function t(key, vars = {}) {
  const s = STR[LANG][key] ?? STR.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}
export function applyI18n(root = document) {
  for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  document.documentElement.lang = LANG;
}
export function fmtDate(date, opts) {
  return new Date(date + 'T12:00:00Z').toLocaleDateString(LANG === 'ka' ? 'ka-GE' : 'en-GB', { timeZone: 'UTC', ...opts });
}
