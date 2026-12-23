# Going live: your steps

**Steps 1 and 2 are done.** What's left: the domain, auto-refresh, and retiring the old page.

The code is ready. These steps need your accounts, so only you can do them. Each takes a few minutes, and everything stays on free plans.
When a step says "send me", paste it into the chat and I'll do the rest.

## 1 and 2. Firebase project and first deploy: done (23 Dec 2026)

- Live at <https://aiset-app.web.app>. Project `aiset-app`, free Spark plan, owned by the @iset.ge account that created it.
- Google sign-in is on, the database is in eur3, and the admin address is in `firestore.rules`.
- Worth doing: Firebase console → ⚙ → **Users and permissions → Add member** → your personal Gmail as **Owner**, so the project
  survives if the university account is ever closed.
- The rules tests and local emulators need Java 21 or newer (Java 25 is in `C:\Program Files\Microsoft\jdk-25.0.5.103-hotspot`).

## 3. Your .tech domain (≈10 min, plus DNS wait)

1. Firebase console → **Hosting → Add custom domain** → `aiset.tech` (and `www.aiset.tech`, redirected to it).
2. Firebase shows DNS records (A and TXT). Add them at the place where you got the domain (get.tech / your registrar's DNS page).
3. Wait until Firebase says **Connected** (minutes to a few hours). It issues the HTTPS certificate itself.
4. **Authentication → Settings → Authorized domains → Add** `aiset.tech`, so Google sign-in works there.

## 4. Auto-refresh every 30 minutes (≈10 min)

1. Put this folder in a GitHub repository (private is fine) and push to `main`.
2. Google Cloud console → <https://console.cloud.google.com/iam-admin/serviceaccounts?project=aiset-app> →
   **Create service account** `aiset-deploy` → roles **Firebase Hosting Admin** and **API Keys Viewer** → Done →
   open it → **Keys → Add key → JSON**. A file downloads.
3. GitHub repository → **Settings → Secrets and variables → Actions**:
   - **Secrets** → New: `FIREBASE_SERVICE_ACCOUNT` = the whole JSON file's contents. Then delete the downloaded file.
   - **Variables** → New: `SITE_URL` = `https://aiset.tech` (or the `.web.app` address until the domain works).
4. **Actions → Refresh schedule → Run workflow** once to check it. After that it runs by itself (`.github/workflows/refresh.yml`).
5. Firebase console → **Hosting → ⋮ → Release storage settings** → keep **10** versions, so old releases don't pile up.

Once the site is live, open `https://aiset.tech/widget.html` on an iPhone and follow it once yourself: the widget needs the live address.

## 5. Retire the claude.ai page

When the new site works, tell me and I'll replace the old claude.ai artifact with a one-line page that points to the new address.

## Day to day

| Task | Command |
| --- | --- |
| Refresh schedule now | GitHub → Actions → Refresh schedule → Run workflow (or `npm run sync` then `npm run deploy`) |
| Deploy a code change | push to `main` (the workflow deploys), or `npm run deploy` |
| Change who can book / the admin | edit `firestore.rules`, then `npm run deploy:rules` |
| Unit tests | `npm test` |
| Rules tests (local emulator) | `npm run test:rules` |
| Try sign-in locally | `npm run emulators`, then open `http://localhost:8765/?emulator` |
| Cancel anyone's booking | sign in as the admin; Firebase console → Firestore also works |

## Looking after the chats

You are the only moderator. Sign in with the admin account and open Chats: reported messages have a red outline, and you can delete any
message. Each person can send one message every 2 seconds, and names come from their ISET Google account.

## What it costs

Nothing, at 10–200 users. Firestore free tier: 50,000 reads and 20,000 writes a day; each page visit reads about a week of bookings
(a few dozen documents). Hosting: 10 GB storage, 360 MB a day transfer. GitHub Actions: about 900 of the 2,000 free minutes a month
(private repository). The free plan can't be charged: if a limit were hit, it would stop for the day rather than bill.
Chats read the latest 30 messages each time someone opens a channel, so about 1,600 channel openings a day fit in the free reads.
