// AISET widget for iPhone and iPad, run by the free Scriptable app (https://scriptable.app).
// Widget parameter: your class, e.g. BA29 (shows your next classes and the rooms with no class now).
// Leave the parameter empty to show only the rooms with no class now.
// Times are Tbilisi time. Rooms booked in AISET aren't shown here: open the app to book.

const SITE = '__SITE__';
const CLASS = String(args.widgetParameter || '').trim().toUpperCase().replace(/\s+/g, '');
const FAMILY = config.widgetFamily || 'medium';

const C = {
  bg: Color.dynamic(new Color('#ffffff'), new Color('#16161a')),
  ink: Color.dynamic(new Color('#121214'), new Color('#f2f2f0')),
  mute: Color.dynamic(new Color('#6b6b72'), new Color('#a5a5ad')),
  red: new Color('#da291c'),
  green: Color.dynamic(new Color('#0b8a57'), new Color('#2fc487')),
  amber: Color.dynamic(new Color('#b97800'), new Color('#ffb703')),
};

// ---------- data ----------
async function load() {
  const fm = FileManager.local();
  const path = fm.joinPath(fm.cacheDirectory(), 'aiset-widget.json');
  try {
    const req = new Request(SITE + '/widget.json');
    req.timeoutInterval = 12;
    const data = await req.loadJSON();
    if (!data || !Array.isArray(data.events)) throw new Error('bad data');
    fm.writeString(path, JSON.stringify(data));
    return data;
  } catch (e) {
    // Offline: the last copy, so the widget still shows something sensible.
    return fm.fileExists(path) ? JSON.parse(fm.readString(path)) : null;
  }
}

// Tbilisi is UTC+4 all year (no daylight saving).
function tbilisiNow() {
  const t = new Date(Date.now() + 4 * 3600e3);
  return { date: t.toISOString().slice(0, 10), min: t.getUTCHours() * 60 + t.getUTCMinutes() };
}
const hm = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const dayName = (d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(d + 'T12:00:00Z').getUTCDay()];

// The class's sessions from now on: those going on now first, then later today, then the coming days.
function upcoming(data, now, cls) {
  return data.events.filter((e) => e.c === cls && (e.d > now.date || (e.d === now.date && e.e > now.min)));
}

// Rooms with no class now, longest-free first: [{ room, label, until }] (until = minute the next class starts, or null).
function freeRooms(data, now) {
  if (now.min < data.open || now.min >= data.close) return [];
  const today = data.events.filter((e) => e.d === now.date);
  const out = [];
  for (const [id, label] of data.rooms) {
    if (today.some((e) => e.r === id && e.s <= now.min && e.e > now.min)) continue;
    const next = today.filter((e) => e.r === id && e.s > now.min).sort((a, b) => a.s - b.s)[0];
    const until = next && next.s < data.close ? next.s : null;
    if (until !== null && until - now.min < 30) continue;  // a class starts within half an hour: not really free
    out.push({ room: id, label, until });
  }
  return out.sort((a, b) => (b.until ?? 9999) - (a.until ?? 9999));
}

// When the widget's content next changes: a class starting or ending, or in 15 minutes at the latest.
function nextChange(data, now) {
  const times = data.events.filter((e) => e.d === now.date).flatMap((e) => [e.s, e.e - 1]).filter((m) => m > now.min);
  const m = Math.min(now.min + 15, ...times);
  return new Date(Date.now() + (m - now.min) * 60e3 + 5e3);
}

// ---------- drawing ----------
function text(stack, s, size, color, { bold = false, lines = 1 } = {}) {
  const t = stack.addText(s);
  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = color;
  t.lineLimit = lines;
  t.minimumScaleFactor = 0.75;
  return t;
}
function header(w, title, right) {
  const row = w.addStack();
  row.centerAlignContent();
  text(row, 'AISET', 13, C.red, { bold: true });
  row.addSpacer(6);
  text(row, title, 13, C.ink, { bold: true });
  row.addSpacer();
  if (right) text(row, right, 11, C.mute);
  w.addSpacer(6);
}
function classLine(w, e, now, size) {
  const row = w.addStack();
  row.layoutVertically();
  const live = e.d === now.date && e.s <= now.min;
  const when = live ? `now · till ${hm(e.e)}` : `${e.d === now.date ? '' : dayName(e.d) + ' '}${hm(e.s)}–${hm(e.e)}`;
  const top = row.addStack();
  text(top, when, size - 2, live ? C.red : C.mute, { bold: live });
  top.addSpacer(6);
  text(top, roomLabel(e.r), size - 2, C.ink, { bold: true });
  text(row, e.t, size, C.ink, { bold: true });
  w.addSpacer(5);
}
let ROOM_LABELS = {};
const roomLabel = (id) => ROOM_LABELS[id] || id;
function freeList(w, free, max, size) {
  if (!free.length) { text(w, 'Every room has a class', size, C.mute); return; }
  for (const f of free.slice(0, max)) {
    const row = w.addStack();
    row.centerAlignContent();
    const dot = row.addText('●'); dot.font = Font.systemFont(size - 4); dot.textColor = C.green;
    row.addSpacer(5);
    text(row, f.label, size, C.ink, { bold: true });
    row.addSpacer(6);
    text(row, f.until === null ? 'rest of day' : `till ${hm(f.until)}`, size - 2, C.mute);
    w.addSpacer(3);
  }
  if (free.length > max) text(w, `+${free.length - max} more`, size - 3, C.mute);
}

function build(data) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  w.setPadding(12, 14, 12, 14);
  w.url = SITE + '/' + (CLASS ? '?class=' + encodeURIComponent(CLASS) : '');
  if (!data) { text(w, 'AISET', 14, C.red, { bold: true }); text(w, 'No connection yet. It will try again soon.', 12, C.mute, { lines: 3 }); w.refreshAfterDate = new Date(Date.now() + 10 * 60e3); return w; }

  ROOM_LABELS = Object.fromEntries(data.rooms);
  const now = tbilisiNow();
  w.refreshAfterDate = nextChange(data, now);
  const free = freeRooms(data, now);
  const closed = now.min < data.open || now.min >= data.close;
  const known = !CLASS || data.classes.includes(CLASS);
  const mine = CLASS && known ? upcoming(data, now, CLASS) : [];

  // Lock Screen
  if (FAMILY === 'accessoryInline') {
    const e = mine[0];
    text(w, e ? `${CLASS} ${e.d === now.date && e.s <= now.min ? 'now' : hm(e.s)} · ${roomLabel(e.r)}` : closed ? 'ISET closed' : `${free.length} rooms free`, 12, C.ink);
    return w;
  }
  if (FAMILY === 'accessoryCircular') {
    const s = w.addStack(); s.layoutVertically(); s.centerAlignContent();
    text(s, String(closed ? 0 : free.length), 20, C.ink, { bold: true }); text(s, 'free', 10, C.ink);
    return w;
  }
  if (FAMILY === 'accessoryRectangular') {
    const e = mine[0];
    if (e) { text(w, `${CLASS} · ${e.d === now.date && e.s <= now.min ? 'now' : (e.d === now.date ? '' : dayName(e.d) + ' ') + hm(e.s)}`, 12, C.ink, { bold: true }); text(w, e.t, 12, C.ink); text(w, roomLabel(e.r), 12, C.ink); }
    else { text(w, closed ? 'ISET closed' : 'No class now', 12, C.ink, { bold: true }); text(w, free.slice(0, 4).map((f) => f.label).join(' · '), 12, C.ink, { lines: 2 }); }
    return w;
  }

  // Home Screen
  const big = FAMILY === 'large', small = FAMILY === 'small';
  if (CLASS && !known) {
    header(w, CLASS);
    text(w, `No class called ${CLASS}. Edit the widget and use one of: ${data.classes.join(', ')}.`, 12, C.mute, { lines: 5 });
    return w;
  }
  if (CLASS) {
    header(w, CLASS, small ? null : (mine[0] && mine[0].d === now.date ? 'today' : ''));
    if (!mine.length) text(w, 'No classes in the next days', 13, C.mute, { lines: 2 });
    else {
      const todayLeft = mine.filter((e) => e.d === now.date).length;
      if (!todayLeft && !small) { text(w, 'No more classes today', 12, C.mute); w.addSpacer(4); }
      for (const e of mine.slice(0, small ? 1 : big ? 5 : 2)) classLine(w, e, now, small ? 14 : 13);
    }
    if (!small) {
      w.addSpacer();
      text(w, closed ? 'Building closed now' : 'No class now', 11, C.mute, { bold: true });
      if (!closed) {
        if (big) freeList(w, free, 5, 13);
        else text(w, free.length ? free.slice(0, 4).map((f) => f.label).join(' · ') : 'every room is in use', 12, C.green, { bold: true, lines: 1 });
      }
    }
  } else {
    header(w, 'Free now', small ? null : 'no class');
    if (closed) text(w, `Building closed. Opens ${hm(data.open)}.`, 13, C.mute, { lines: 2 });
    else freeList(w, free, small ? 3 : big ? 9 : 4, small ? 13 : 14);
  }
  if (!small) {
    w.addSpacer();
    const age = (Date.now() - new Date(data.syncedAt)) / 36e5;
    if (age > 13) text(w, `Schedule from ${Math.floor(age / 24) ? Math.floor(age / 24) + ' days' : Math.round(age) + ' h'} ago`, 10, C.amber);
  }
  return w;
}

const widget = build(await load());
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
