# AISET — progress checklist

## Data
- [x] Locate live schedules on iset.ge (8 public Google Calendars: BA 2027–2030, MA Econ 2027–28, MA Finance 2027–28)
- [x] Network access: iset.ge, www.iset.ge, calendar.google.com allowed
- [x] Sync script: fetch ICS feeds, expand recurrences (RRULE/EXDATE/overrides), output schedule.json
- [x] Room mapping for all 12 rooms + unmatched-location log
- [x] "Last synced" timestamp in data and UI

## Logic + tests
- [x] Shared logic module (mapping, overlap, validation, free-slot search)
- [x] Tests: parser, room mapping, overlap/booking rules

## App
- [x] Building cross-section (floors 5→1, 12 rooms) with live status
- [x] Floor elevator selector, now indicator
- [x] Room panel: day/week timeline
- [x] Booking form (name, email, purpose, date, 30-min steps, building hours) + validation
- [x] Shared persistent bookings (artifact db), my bookings + cancel
- [x] Filters (BA/MA/free now) + free-room search
- [x] Light/dark, responsive mobile cards, keyboard/a11y, i18n-ready strings

## Ship
- [x] Screenshots desktop + mobile, fix visual issues
- [x] Publish artifact, declare db, verify booking end to end
- [x] README (run, refresh, deploy)

## Verified
- 16 unit tests pass (`npm test`); e2e booking flow passes (`node test/e2e.cjs`)
- Screenshots: desktop, 760px, phone, dark mode, room panel day/week, search
- Real artifact viewer: shared-database booking saved and reflected live, no console errors
- Published: https://claude.ai/artifact/Bb67cnd1YkG79jMvZ6G462 (database: bookings/{user} rules declared)
