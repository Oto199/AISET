<div align="center">

<a href="https://aiset.tech"><img src="web/icons/share.jpg" alt="AISET: class schedule, free rooms and student chats, with a drawing of the ISET building" width="820"></a>

<h3>The ISET building, live in your browser.</h3>

<p>Class schedule, free rooms, booking and student chats for ISET in Tbilisi.<br>No framework, no bundler, no server to look after.</p>

<p>
<a href="https://aiset.tech"><img src="https://img.shields.io/badge/open-aiset.tech-DA291C?style=for-the-badge" alt="Open aiset.tech"></a>
</p>

<p>
<a href="https://github.com/Oto199/aiset/actions/workflows/refresh.yml"><img src="https://github.com/Oto199/aiset/actions/workflows/refresh.yml/badge.svg" alt="Refresh and deploy status"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-2b2b2b" alt="MIT licence"></a>
<img src="https://img.shields.io/badge/JavaScript-no%20framework-F7DF1E?logo=javascript&logoColor=black" alt="JavaScript, no framework">
<img src="https://img.shields.io/badge/Firebase-Hosting%20%C2%B7%20Auth%20%C2%B7%20Firestore-DD2C00?logo=firebase&logoColor=white" alt="Firebase Hosting, Auth and Firestore">
<img src="https://img.shields.io/badge/PWA-installable-5A0FC8?logo=pwa&logoColor=white" alt="Installable web app">
</p>

<p>
<a href="#what-it-does">What it does</a> ·
<a href="#screenshots">Screenshots</a> ·
<a href="#how-it-works">How it works</a> ·
<a href="#interesting-problems">Interesting problems</a> ·
<a href="#run-it-locally">Run it</a> ·
<a href="#licence">Licence</a>
</p>

</div>

## Why

ISET publishes its timetable as eight separate Google Calendars. To find an empty room, you had to open all of them and compare.

AISET puts them in one place and draws the answer: a cutaway of the real building, where each room shows whether it is **free**,
**in use**, or has something **starting within the hour**.

<table>
<tr>
<td width="46%"><img src="docs/images/lift.gif" alt="The lift moving between the five floors of the building on a phone"></td>
<td>

### The building is the interface

Tap a floor and the lift rides there. Tap a white card to see that room's day and book a free slot.

Pick your class and its lectures appear on the rooms they are in, while free and busy still counts everyone's classes.

Every scene is hand-written SVG: the library, the administration, the lobby, the stud room, and a New Year tree.

</td>
</tr>
</table>

## What it does

| | |
|---|---|
| 📅 **Schedule** | Your class's week, with exams marked, including sessions outside the building |
| 🗓️ **Timetable** | Every room against every hour of the day |
| 🏛️ **Rooms** | The guided building, or a simplified card view, for any day and time |
| ✅ **Booking** | Up to 4 hours, 09:00–22:30, with no double booking. Needs a verified `@iset.ge` Google account; looking around does not |
| 💬 **Chats** | One channel for everyone and one per class, with reports and moderation |
| 📱 **Installable** | Opens from the home screen and works offline with the last schedule it saw |
| 🧩 **iPhone widget** | Your next classes and the free rooms on the Home or Lock Screen, through [Scriptable](https://scriptable.app) |
| 🌗 **Light and dark** | Light by default, one button to switch. Animations respect *reduce motion* |

## Screenshots

<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/images/pc-rooms-dark.webp">
<img src="docs/images/pc-rooms.webp" alt="The Rooms page on a computer: the building with five floors, the lift, and room cards">
</picture>

<table>
<tr>
<td width="50%"><img src="docs/images/pc-home.webp" alt="Home page on a computer"></td>
<td width="50%"><img src="docs/images/pc-timetable.webp" alt="Timetable page on a computer: rooms by hour"></td>
</tr>
<tr>
<td align="center"><b>Home</b></td>
<td align="center"><b>Timetable</b></td>
</tr>
</table>

<table>
<tr>
<td width="25%"><img src="docs/images/m-schedule.webp" alt="Schedule on a phone"></td>
<td width="25%"><img src="docs/images/m-rooms.webp" alt="Rooms on a phone"></td>
<td width="25%"><img src="docs/images/m-home.webp" alt="Home on a phone"></td>
<td width="25%"><img src="docs/images/m-communities.webp" alt="Communities on a phone"></td>
</tr>
<tr>
<td align="center"><b>Schedule</b></td>
<td align="center"><b>Rooms</b></td>
<td align="center"><b>Home</b></td>
<td align="center"><b>Communities</b></td>
</tr>
</table>

## How it works

```mermaid
flowchart TB
  A["8 public ISET Google Calendars"] -->|.ics files| B
  T["Timer: every 30 min, 09:00–23:30"] -->|starts| B
  subgraph C["GitHub Actions"]
    B["sync.mjs<br/>expand, clean,<br/>map to rooms"] --> D["schedule.json"] --> E["build.mjs<br/>static site<br/>and widget data"]
  end
  E -->|"when needed"| F["Firebase Hosting: aiset.tech"]
  F --> G["Browser, installed app, iPhone widget"]
  G <-->|"bookings and chats"| H[("Firestore,<br/>guarded by rules")]
```

- **The site is static.** Plain ES modules and one HTML page. The schedule is baked into a JSON file, so pages open fast and still work offline.
- **There is no backend code.** The browser talks to Firestore directly, and [`firestore.rules`](firestore.rules) decides what is allowed.
- **It keeps itself fresh.** The site is redeployed only when a class changes, or when the live copy is over two hours old.

## Interesting problems

**No double booking, without a server.** A booking is written in one batch with a small "lock" document for each half hour it covers, named
`room_date_start`. The rules let a lock be created but never overwritten, so if two people press *Book* at the same instant, the database
accepts one and refuses the other.

**Calendars written by people.** Room names arrive as free text, with several spellings of the same hall. The sync expands weekly rules,
skipped dates, and moved or cancelled sessions, then maps each location to a real room. Anything it can't place is listed, not guessed.

**One clock.** Free and busy always follow Tbilisi time, whatever time zone the visitor's device is in.

**Updates that don't break the app.** The build stamps the service worker with a hash of the whole site. Page, scripts and schedule are
fetched network-first, so an installed copy never mixes a new page with old scripts.

**A widget you can test.** The iPhone widget runs in Scriptable, so its tests run the real script against a fake Scriptable, at different hours and sizes.

## Run it locally

You need [Node.js](https://nodejs.org) 22 or newer, and Python 3 for the small local web server.

```bash
git clone https://github.com/Oto199/aiset.git
cd aiset
npm install
npm run sync     # download the current calendars
npm run serve    # build, then open http://localhost:8765
```

> [!WARNING]
> A local copy uses the live database. To try booking or chat, run `npm run emulators` (needs Java 21 or newer) and open
> `http://localhost:8765/?emulator`. For your own version, put your Firebase project in `web/firebase-config.js`.

### Tests

```bash
npm test             # 29 tests: calendar parsing, room mapping, booking rules, widget
npm run test:rules   # 12 tests: who can read, book, cancel and chat (Firestore emulator, needs Java 21 or newer)
```

`npm test` also runs before every deploy.

<details>
<summary><b>Project structure</b></summary>

```text
src/logic.js            rooms, room mapping, free or busy, booking checks (shared by the page, the sync and the tests)
scripts/sync.mjs        downloads and parses the calendars
scripts/build.mjs       puts the site together in dist/
scripts/changed.mjs     decides whether a new deploy is needed
scripts/refresh-timer.gs  the 30-minute timer, a Google Apps Script
web/index.html          the page and its styles
web/app.js              rooms, booking, lift
web/scenes.js           the drawings inside the building
web/pages.js            Schedule and Home
web/timetable.js        Timetable
web/social.js           Chats and Communities
web/fx.js, wow.js, tunnel.js   visual effects
web/i18n.js             all the words in the interface, ready for a Georgian version
web/widget/             the iPhone widget and its install page
firestore.rules         who can read and write what
test/                   tests
```

</details>

<details>
<summary><b>Where the schedule comes from</b></summary>

| Page on iset.ge | Calendars |
|---|---|
| [Bachelor in Economics](https://iset.ge/bachelor-in-economics-class-schedule) | BA classes of 2030, 2029, 2028, 2027 |
| [Master in Economics](https://iset.ge/master-in-economics-class-schedule) | MA Economics 2028, 2027 |
| [Master in Finance](https://iset.ge/master-in-finance-schedule) | MA Finance 2028, 2027 |

The synced window runs from three weeks back to about six months ahead. "Conference room" is read as the Meeting Room (5.8), not the Conference Hall.

</details>

Setting up hosting, sign-in, the domain and the timer is described in [docs/setup.md](docs/setup.md).

## Licence

The code is under the [MIT licence](LICENSE), except for these parts:

- **Visual effects** in `web/tunnel.js`, `web/wow.js` and `web/fx.js` are ported from or styled after [React Bits](https://reactbits.dev)
  by David Haz and stay under its own terms, [MIT + Commons Clause](web/react-bits-license.txt). You can use them inside an app, but not
  sell or share them as components.
- **Names, logos and pictures** of ISET and the student communities belong to their owners. So does the class data in `data/`, which comes
  from ISET's public calendars.

---

<div align="center">

**Unofficial.** Made by an [ISETer](https://github.com/Oto199), not by the administration.

</div>
