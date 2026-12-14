# AISET — progress checklist

## Data
- [x] Locate live schedules on iset.ge (8 public Google Calendars: BA 2027–2030, MA Econ 2027–28, MA Finance 2027–28)
- [x] Network access: iset.ge, www.iset.ge, calendar.google.com allowed
- [ ] Sync script: fetch ICS feeds, expand recurrences (RRULE/EXDATE/overrides), output schedule.json
- [ ] Room mapping for all 12 rooms + unmatched-location log
- [ ] "Last synced" timestamp in data and UI

## Logic + tests
- [ ] Shared logic module (mapping, overlap, validation, free-slot search)
- [ ] Tests: parser, room mapping, overlap/booking rules

## App
- [ ] Building cross-section (floors 5→1, 12 rooms) with live status
- [ ] Floor elevator selector, now indicator
- [ ] Room panel: day/week timeline
- [ ] Booking form (name, email, purpose, date, 30-min steps, building hours) + validation
- [ ] Shared persistent bookings (artifact db), my bookings + cancel
- [ ] Filters (BA/MA/free now) + free-room search
- [ ] Light/dark, responsive mobile cards, keyboard/a11y, i18n-ready strings

## Ship
- [ ] Screenshots desktop + mobile, fix visual issues
- [ ] Publish artifact, declare db, verify booking end to end
- [ ] README (run, refresh, deploy)
