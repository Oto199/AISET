# AISET — ISET rooms, live

A room finder and booking app for the ISET building. The building is the interface: floors 5 → 1, each room a window that shows
whether it is **free**, **in use**, or has something **starting within the hour**. Open a room to see its day or week timeline and book a free slot.

Live: https://claude.ai/artifact/Bb67cnd1YkG79jMvZ6G462 (share it from its page on claude.ai).

## Views and class chips

- **Guided** (default on wide screens): the building drawn from the inside — pale green corridors, the library, lobby, stud room, and a lift
  that follows your cursor (or your tap) to the floor you point at. Bookable rooms are the white cards.
- **On phones** the guided view shows one floor at a time: tap a lift stop (5–1, each with its count of free rooms) to ride there.
  Date, time and filters sit behind one button so the screen stays calm.
- **Simplified**: the compact card view with every floor at once.
- **Class chips** (All classes, BA30, BA29, BA28, and More for BA27 and the MA classes): pick your class and each room card lists that
  class's lectures there today, shortened ("Math 1 lecture 9:00–10:45"; past ones crossed out, the current one marked). On a phone the
  lift rides to the floor of your next lecture, and floors with your lectures get a blue dot. Room status (free / in use) still counts
  every class, so it stays right for booking.

The choice of view and class is remembered in the browser.

## Where the data comes from

ISET publishes class schedules as eight public Google Calendars embedded on iset.ge:

| Page | Calendars |
|---|---|
| iset.ge/bachelor-in-economics-class-schedule | BA classes of 2030, 2029, 2028, 2027 |
| iset.ge/master-in-economics-class-schedule | MA Economics 2028, 2027 |
| iset.ge/master-in-finance-schedule | MA Finance 2028, 2027 |

`scripts/sync.mjs` downloads each calendar's public `.ics` feed from calendar.google.com, expands recurring events (weekly rules,
skipped dates, moved and cancelled single sessions), maps the free-text location to a room, and writes `data/schedule.json`
(3 weeks back to 6 months ahead). TSU exam-centre and online sessions are dropped. Locations it cannot place are listed in the
file's `unmatched` field and printed (currently just "TBA" and "English Department 3.12").

Room mapping assumptions: "Conference room" / "Coference room" is treated as the **Meeting Room (5.8)**, not the Conference Hall.
Every spelling of Mzia Mikeladze/Mikheladze maps to the auditorium.

## Bookings

Stored in the artifact's own shared database, one record per person at `bookings/<userId>`. Everyone who can open the page sees all
bookings; each person can add or cancel only their own (the page owner can tidy any). Names and emails entered in the form are visible
to other users of the page. If two people book the same slot at the same instant, the earlier booking wins and the other is withdrawn
automatically with a message. Opened outside claude.ai (e.g. local preview) the page keeps bookings in that browser only and says so.

Rules enforced (see `src/logic.js`, `validateBooking`): 09:00–22:30, 30-minute steps, not on Sundays, not in the past, no overlap with a class
or another booking (back-to-back is fine).

## Run locally

```bash
npm install
npm run sync      # fetch live calendars from calendar.google.com (Windows, macOS, Linux); add -- --offline to reparse data/raw
npm test          # unit tests: parser, room mapping, booking rules, search
npm run serve     # build dist/ and serve on http://localhost:8765
node test/e2e.cjs # end-to-end booking flow against the local server (Playwright)
```

## Refresh the schedule

The page cannot reach Google from inside claude.ai, so the schedule is baked into `schedule.json`. To refresh:

1. `npm run sync && npm run build`
2. Republish `dist/` to the same artifact (in Claude: "republish AISET from dist/"). The page shows "Schedule synced …" with the time,
   and flags it as possibly out of date after 3 days.

## Deploy elsewhere

`dist/` is a static site (index.html, app.js, i18n.js, logic.js, schedule.json). Any static host works for viewing; shared bookings need the
claude.ai artifact database, otherwise bookings stay per-browser. Replace the store in `web/app.js` (`dbStore`) to use another backend.

## Georgian

All UI strings live in `web/i18n.js`. Add a `ka` block with the same keys and set `LANG`.

## Files

- `src/logic.js` — rooms, mapping, status, validation, free-slot search, query parser (shared by page, sync and tests)
- `scripts/sync.mjs` — calendar download and parsing; `scripts/build.mjs` — assembles `dist/`
- `web/` — page, app script, strings
- `test/` — unit tests and e2e

## Sign-in, bookings and going live

Booking needs a verified @iset.ge Google account; anyone can look without signing in. Bookings are stored in Firestore, and
`firestore.rules` enforces the account check, building hours, a 4-hour limit, and no double booking. The site is an installable web
app, and a GitHub Action refreshes the schedule every 30 minutes, 09:00–23:00 Tbilisi time. Until `web/firebase-config.js` has a
config, the page works as before, with bookings kept in the browser. To go live, follow [docs/setup.md](docs/setup.md).

## iPhone widget

`widget.html` explains how to add a Home Screen or Lock Screen widget with the free Scriptable app. The page copies
`web/widget/aiset-widget.js` with the site's address filled in. The widget reads `widget.json`, which the build writes:
four days of classes with short titles, about 6 KB. It shows the chosen class's next lectures and the rooms with no class now.
It doesn't show bookings. Tests: `test/widget.test.mjs` runs the script against a fake Scriptable.

## Communities and Chats tabs

- **Communities:** a hand-kept list in `data/communities.json`. Add a line with `name`, `about` and `url`.
- **Chats:** one channel for everyone and one per class, in Firestore. Only signed-in @iset.ge accounts can read or write, and any of
  them can read every channel. `firestore.rules` enforces real names, 500 characters, and one message every 2 seconds. People can
  delete their own messages and report others; the admin sees reported messages outlined in red and can delete any message.
  Without a Firebase config the tab says chats aren't open yet. The code for both tabs is `web/social.js`.
