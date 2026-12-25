// UI strings. To add Georgian, add a `ka` block with the same keys and set LANG = 'ka' (or read it from a toggle).
const STR = {
  en: {
    tbilisi: 'Tbilisi time', all: 'All classes', live: 'Live', pickTime: 'Choose time', freeOnly: 'Only free rooms',
    free: 'Free', soonL: 'Starts within the hour', busy: 'In use', myBookings: 'My bookings', whereFrom: 'Where the schedule comes from',
    today: 'Today', day: 'Day', week: 'Week', bookThis: 'Book this room', date: 'Date', from: 'From', to: 'To', name: 'Your name', email: 'Email',
    purpose: 'What is it for?', confirm: 'Book it',
    floor5: 'Fifth floor', floor4: 'Fourth floor', floor3: 'Third floor', floor2: 'Second floor', floor1: 'Ground floor', floorL: 'Floor', floorN: 'Floor {n}',
    room: 'Classroom', yours: 'Yours',
    kind_class: 'classroom', kind_meeting: 'meeting room', kind_lab: 'computer lab', kind_hall: 'hall',
    busyClass: '{what} · until {until}', busyBook: 'Booked: {what} · until {until}', soon: '{what} at {at}', freeUntil: 'Free until {at}', freeRest: 'Free for the rest of the day', closed: 'Building closed',
    bookGap: 'Free {a}–{b} · book', yourBooking: 'Your booking', bookedBy: 'Booked by {who}', now: 'Now', nothing: 'No classes', sunday: 'Closed on Sundays', items: 'items',
    weekHint: 'Red blocks are classes, blue are bookings. Pick a day to book.',
    noBookings: 'No bookings yet. Pick a free room in the building above.', open: 'Open room', cancel: 'Cancel', sure: 'Yes, cancel', cancelled: 'Booking cancelled',
    booked: 'Booked {room}, {when}', saveFailed: 'Could not save. Check your connection and try again.', notReady: 'Bookings are still connecting. Try again in a moment.',
    raceLost: 'Someone booked {room} at the same moment, just before you, so your booking was withdrawn.',
    dbError: 'Lost the connection to shared bookings.', connecting: 'Connecting to shared bookings…',
    localNote: '<b>Preview mode.</b> Bookings are saved in this browser only. Open AISET on claude.ai to share them with everyone.',
    synced: 'Schedule synced {when}', sample: 'sample data', stale: 'may be out of date', loadFailed: 'Could not load the schedule',
    sessions: 'class sessions loaded', calendars: 'ISET calendars',
    viewGuided: 'Guided', viewSimple: 'Simplified', viewL: 'View',
    nextExam: '{c} next exam', moreN: '{n} more',
    awayH: '{c}, outside these rooms:', noRoom: 'room not given yet',
    cohortNone: '{c} has no classes in these rooms on {d}.', nFree: '{n} free', more: 'More', moreClasses: 'More classes', exams: 'Exams', openOn: 'Open on {site}', filters: 'Time and filters', nowL: 'now',
    pLibrary: 'Library', pAdmin: 'Administration', pSecurity: 'Security', pStud: 'Stud room', pLift: 'Lift',
    sFree: 'Free', sFreeTill: 'Free till {at}', sBusy: 'In use till {until}', sSoon: 'Class at {at}', sClosed: 'Closed',
    signIn: 'Sign in', signOut: 'Sign out', signInBtn: 'Sign in to book', signInToBook: 'Sign in with your @iset.ge Google account to book. Anyone can look.',
    bookingAs: 'Booking as {name} ({email})', wrongAccount: 'Use your @iset.ge Google account to book.', signInFailed: 'Could not sign in. Try again.', signInWrongSite: 'Sign-in only works on aiset.tech.',
    taken: 'Someone has just booked part of that time. Pick another slot.',
    tabTimetable: 'Timetable', prevDay: 'Previous day', nextDay: 'Next day', confHall: 'Conf. hall', meetingRoom: 'Meeting 5.8', computerLab: 'Lab 2.2', bookingL: 'Booking', bookNamed: 'Book {room}', myClassL: 'Your class', ttHint: 'Tap an empty spot to book it.',
    tabMatrix: 'Matrix', mxH: 'Teaching matrix', mxPlan: 'My plan', mxFind: 'Find a subject', mxAll: 'Whole matrix',
    mxNote: 'BA Economics, 2026–27. An estimate from compulsory subjects only: check with the administration before you decide.',
    mxSem: 'Semester {n}', mxYear: 'Year {n}', mxKindO: 'Compulsory', mxKindE: 'Elective', mxKindF: 'Free credit', mxWas: 'was semester {n}',
    mxQsem: 'Which semester are you in?', mxQfail: 'What did you fail?', mxFailPh: 'Type a subject', mxFindPh: 'Search a subject', mxTry: 'Or start with one of these', mxNone: 'No subject with that name', mxRemove: 'Remove {x}',
    mxYears: 'years', mxOnTrack: 'You finish in 4 years.', mxAddFailed: 'Nothing failed. Add a subject to see what changes.', mxRetakeX: '{x}: retake in semester {s}.',
    clashMark: 'Room clash', clashRoom: 'Two classes here at {a}', clashTold: 'Report opened', clashH: 'Two classes, one room',
    clashP: 'ISET’s calendar has both of these in the same room. One of them probably has to move.', clashGo: 'Tell the administration', clashCopy: 'Copy the message', close: 'Close',
    clashNote: 'Opens a ready email. Nothing goes out until you press send.', clashCopied: 'Message copied', clashNoCopy: 'Could not copy. Use the email button.',
    clashSubject: 'Two classes in {room}, {day}, {a}',
    clashBody: 'Hello,\n\nThe class schedule has two classes in {room} at the same time on {day}:\n\n1. {one}\n2. {two}\n\nCould you please check which one should move?\n\nThank you.',
    mxNeeds: 'to pass first', mxBlocks: 'blocked without it', mxWhat: 'What if I fail it?', mxBack: 'Back to normal',
    mxRetake: 'You retake it in semester {s}.', mxMoves0: 'Nothing else moves.', mxMoves1: '1 more subject moves.', mxMoves: '{n} more subjects move.',
    mxFine: 'You can still finish in 4 years.', mxTight: 'But it gets heavy: {s}. Normal is 30.', mxHeavy: '{n} ECTS in semester {s}', mxYear5: 'You finish in year {n}.', mxLimit: 'The subjects no longer fit: we count at most {n} ECTS in a semester.',
    mxA_need: 'needed first', mxA_block: 'waits for it', mxA_failed: 'to retake', mxL_need: 'Pass these first', mxL_block: 'Blocked without it',
    tabSchedule: 'Schedule', tabHome: 'Home', tabRooms: 'Rooms', tabChat: 'Chats', menu: 'Menu',
    schedH: 'Schedule', schedHint: 'Tap your class. AISET remembers it.', allDay: 'All day', thisWeek: 'This week', earlier: 'Show earlier days this week',
    unofficial: 'Unofficial. Made by an ISETer, not by the administration.',
    heroA: 'Know your class.', heroB: 'Find your', heroWords: 'room.|people.|free hour.|next exam.', shiny: 'Made by an ISETer, for ISETers', boardH: 'Next for {c}', boardPick: 'Next for your class', boardHint: 'Choose your class above and the board fills in.', statRooms: 'rooms you can book', statToday: 'classes at ISET today', statExam: 'days to your next exam', statFloors: 'floors, all in one view',
    cardTt: 'Every room, hour by hour, on one page.', cardRooms: 'Look inside the building and see what is free.', cardChat: 'Talk to your class or to everyone.', cardCom: 'The student pages worth following.', cardSched: 'One tap on your class, the whole week.', heroP: 'Your class schedule, free rooms and student chats at ISET, in one place.',
    heroGo: 'See my schedule', heroRooms: 'Find a free room', yourClass: 'Your class', pickClass: 'Choose', grpBa: 'Bachelor', grpMa: 'Master', roomsFree: 'Rooms free now',
    yourDay: 'Your next classes', pickFirst: 'Choose your class above to see what is next.', noneSoon: 'Nothing in the next three weeks.', freeNowH: 'Free right now', noneFreeNow: 'Every room is in use.', closedNow: 'The building is closed now. It opens at 09:00, Monday to Saturday.', fullSchedule: 'Full schedule', seeBuilding: 'See the building',
    comH: 'Communities', comFailed: 'Could not load this. Check your connection.',
    chatH: 'Chats', chatAll: 'Everyone', chatSignInBtn: 'Sign in with @iset.ge', chatSignIn: 'Chats are for ISET people only. Sign in with your @iset.ge Google account to read and write.',
    chatSoon: 'Chats open as soon as @iset.ge sign-in is switched on.', chatLoading: 'Loading messages…', chatEmpty: 'No messages yet. Say hello.', chatFailed: 'Could not load the chat. Try again later.',
    chatPh: 'Write a message', chatSend: 'Send', chatDelete: 'Delete', chatReport: 'Report', chatSure: 'Sure?', chatReported: 'Reported to the admin', chatFlagged: 'Reported', chatSlow: 'Not sent. Wait a couple of seconds and try again.',
    chatNote: 'Your name is shown with each message, and everyone at ISET can read every chat.',
    install: 'Install app', installShort: 'Install', widgetLink: 'Add the widget too', widgetPage: 'AISET widget for iPhone and iPad →', iosInstall: 'Install AISET: tap Share, then “Add to Home Screen”.', dismiss: 'Dismiss',
    srcText:'Class times are read from ISET’s eight public class calendars (BA classes of 2027–2030, MA Economics and MA Finance) on iset.ge, from {from} to {to}, and combined with bookings made here. Pick your class to also see its exams at TSU and online sessions. If a class moves, the schedule updates at the next sync.',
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
