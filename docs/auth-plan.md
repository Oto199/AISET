# Plan: booking only with an @iset.ge account (Firebase, free)

Goal: anyone can look at the building and the schedule, but **booking and cancelling need a signed-in @iset.ge Google account**.
iset.ge mail runs on Google Workspace (its MX records point to Google), so "Sign in with Google" works for every student and staff member.

## Why Firebase

| Need | Firebase piece | Free (Spark) limit | AISET at 200 users |
|---|---|---|---|
| Sign in with Google | Authentication | unlimited Google sign-ins | fine |
| Shared bookings | Firestore | 50k reads, 20k writes a day, 1 GiB | a few hundred reads/writes a day |
| Host the page | Hosting | 10 GB stored, 360 MB a day transfer | the page is ~0.5 MB |

No credit card, no server to run. The page moves from the claude.ai artifact to `https://<project>.web.app` (or a custom domain later).

## How "only @iset.ge" is enforced

1. **On the page** (convenience only): the Google sign-in screen is asked to show iset.ge accounts (`hd: 'iset.ge'`). Someone who signs in with
   another account is told to use their ISET address and signed out.
2. **In the database** (the real lock): Firestore security rules accept a write only when the sign-in token says
   `email` ends with `@iset.ge` **and** `email_verified` is true. A modified page or a direct API call can't get around this.

## Data model

- `bookings/{id}`: `room, date, start, end, purpose, name, uid, created`.
  `name` comes from the Google account, not from a form field, so nobody can book in someone else's name. The email is checked by the
  rules at booking time but not stored, because bookings are public.
- `slots/{room}_{date}_{start}`: one small "lock" document per 30-minute slot a booking covers, written in the same batch as the booking.
  The rules only allow *creating* a slot that doesn't exist yet. Two people can no longer double-book the same time, even at the same instant.
  This replaces today's "earlier booking wins, the other is withdrawn" check.

## Security rules (sketch)

```
function iset() { return request.auth != null && request.auth.token.email_verified == true
                  && request.auth.token.email.matches('.*@iset[.]ge$'); }
function admin() { return iset() && request.auth.token.email in ['<owner>@iset.ge']; }

match /bookings/{id} {
  allow read: if true;                                     // everyone can see bookings; only booking needs sign-in
  allow create: if iset() && request.resource.data.uid == request.auth.uid
                && request.resource.data.name == request.auth.token.name
                && !('email' in request.resource.data)
                && validTimes(request.resource.data);      // 09:00–22:30, 30-min steps, start < end
  allow delete: if iset() && (resource.data.uid == request.auth.uid || admin());
}
match /slots/{slot} {
  allow read: if true;
  allow create: if iset() && existsAfter(/databases/$(database)/documents/bookings/$(request.resource.data.booking));
  allow delete: if iset() && (get(/databases/$(database)/documents/bookings/$(resource.data.booking)).data.uid == request.auth.uid || admin());
}
```

Class clashes are still checked on the page against `schedule.json`, as now. The database doesn't know the class timetable.

## Who does what

**You (about 15 minutes, once):**
1. Go to console.firebase.google.com and create a project (e.g. `aiset-iset`) on the free Spark plan.
2. Under **Authentication → Sign-in method**, turn on **Google**.
3. Under **Firestore → Create database**, choose a European region (e.g. `europe-central2`) and production mode.
4. Under **Project settings → Your apps**, add a **Web app** and copy the `firebaseConfig` block. These values are public identifiers, not secrets, and are fine to paste here.
5. Install the Firebase CLI (`npm i -g firebase-tools`) and run `firebase login` yourself (it opens your browser).

**Me (about a day):**
1. Add `web/firebase.js`: start Firebase from your config, plus sign-in and sign-out.
2. Add a header button: "Sign in with ISET Google". When signed in, show your name and a sign-out link.
3. Booking form: drop the name and email fields (taken from the account). Booking buttons ask you to sign in first.
4. Write `firestoreStore` beside the current stores. The page uses it when a Firebase config is present, otherwise it falls back as today.
5. Write `firestore.rules` and `firebase.json` (hosting serves `dist/`), with a `npm run deploy` script.
6. Tests: unit tests for the new time checks. Rules tests run in the Firebase emulator (needs Java), or I check them by hand against the live project.
7. Deploy, then try it with your account: book, try to double-book from a second tab, cancel, and try a non-ISET Google account.

**After that:**
- **The schedule refreshes itself every 30 minutes, 09:00–23:00 Tbilisi time**, through a free scheduled GitHub Action that runs
  `npm run sync` and deploys **only when the schedule actually changed**. This is part of the work, not optional: ISET moves classes
  often (on 15 Dec, BA30's Computer Literacy moved into the computer lab within a day). A manual `npm run sync && npm run deploy` still works any time.
  - Cost: about 30 runs a day of about a minute each, roughly 900 minutes a month. That fits GitHub's free 2,000 minutes a month for a
    private repository; a public repository has no limit. Every 15 minutes is possible too (about 1,800 minutes a month in private).
  - GitHub may start scheduled runs a few minutes late when it's busy, so "every 30 minutes" means roughly every 30–40.
  - The page's "may be out of date" warning moves from 3 days to 3 hours to match.
  - If it ever has to be near-live (a few minutes), a free Cloudflare Worker can fetch the calendars when the page opens, with a 5-minute
    cache. That's more moving parts, and not worth it unless 30 minutes proves too slow.

## Decisions (agreed)

1. **Admin:** only the owner's address can cancel other people's bookings.
2. **Visibility:** everyone sees everything (who booked which room, when, and what for) without signing in. Signing in is needed only to book
   or cancel. The rules above change to `allow read: if true` for `bookings` and `slots`.
   The booker's **email is not stored in the public booking**; only their name and a user id are. The email is still checked at booking
   time from the sign-in token, but it doesn't end up on a page anyone on the internet can scrape.
3. **The claude.ai page:** retired once the new site is live. Its page is replaced by a short note linking to the new address.
   The few bookings made there get re-entered by hand.
4. **Address:** a domain such as `aiset.tech`, connected to Firebase Hosting. That's free on the Firebase side (HTTPS certificate included).
   You pay only the domain registrar; check the renewal price, which for `.tech` is often higher than the first year.
   Setup: add the domain in Firebase Hosting, copy the two DNS records it shows into the registrar, and add the domain to
   Authentication's authorised domains so Google sign-in works there.

## Phone app

**Decided: installable web app only, no Play Store or App Store.** Built: `web/manifest.webmanifest`, icons in `web/icons/`, and
`web/sw.js` (opens instantly and shows the last schedule offline). Android and desktop Chrome/Edge get an "Install app" button in the
header; iPhone shows a one-line "Share → Add to Home Screen" hint until dismissed.

**Status:** everything in this plan is built and tested locally (unit tests, rules tests on the emulator, and sign-in/book/cancel
in the page against the emulators). What's left needs your accounts: see `docs/setup.md`.

## Risk to check early

ISET's Google Workspace admin can block third-party apps from using "Sign in with Google". AISET asks only for name and email, the basic
scopes that need no Google review, but if sign-in shows "blocked by your administrator", ISET IT has to allow the app once.
Worth testing with your account right after step 2 above.
