# Movie Discovery Website 🎬

Responsive movie discovery website covering films **from the start of cinema
to upcoming releases** — trending, now in theatres, new on OTT, a searchable
library, upcoming calendar with countdowns, where-to-watch (India by
default), watchlists, ratings, alerts, and an admin panel.

**Stack:** Next.js 14 (App Router) · Tailwind CSS · PostgreSQL (optional,
via `DATABASE_URL`) · local search index · scheduled refresh jobs.
**Hosting target:** Railway. **GitHub repo:** `movie-discovery-website`.

## Data modes — read this first

| Mode | When | What you see |
|---|---|---|
| **Sample** (default) | No TMDB key configured | A clearly labelled **sample catalogue**: fictional titles, sample dates/providers/trivia/news, "Sample data" badges everywhere. Fully working site for demo/review. |
| **Live (TMDB)** | `TMDB_API_KEY` or `TMDB_READ_ACCESS_TOKEN` set on the server | Real movies, posters, official YouTube trailers and watch providers from TMDB, with TMDB + JustWatch attribution. |

Data-integrity rules are enforced in code, not just documented:

- API keys are **server-side only** (`lib/tmdb.js` is never imported by
  client components) and are never committed — see `.env.example`.
- Trivia is only published **with a source** (admin API rejects unsourced trivia).
- News comes only from official studio / distributor / verified sources,
  each with link + timestamp. In live mode the feed stays empty until an
  official source is connected — items are never invented.
- Release dates and availability are never invented; sample values are
  always badged "Sample data".
- No showtimes are published by this site, and none are invented. Every
  movie shows the **Chennai theatre list** (real, well-known Chennai
  cinema names/areas from `lib/chennai-theatres.js`) plus **"Check live
  showtimes" buttons to BookMyShow (Chennai) and District** on the movie
  page and Where to Watch. *Irandu Vaanam* links to its exact verified
  Chennai pages on both services; other films link to each service's
  Chennai movies listing (no unverified search patterns or invented
  event codes).
- **Pinned trending title:** in live TMDB mode, *Irandu Vaanam* (TMDB id
  1318314, `PINNED_TMDB_ID` in `lib/tmdb.js`) is always fetched into the
  catalogue, flagged `pinned`, and sorted first in Home → Trending (hero
  "Trending #1"), ahead of trending-score ranking. Sample mode has no pin
  (no fake sample version of a real film).
- **YouTube trailer link on every film:** the movie page embeds the best
  YouTube video TMDB lists (official Trailer → Trailer → official
  Teaser → Teaser → Clip) with a "Watch trailer/teaser on YouTube"
  button. Films with no TMDB video — and catalogue cards, which don't
  make a videos call per film — link to an honestly labelled YouTube
  search ("Find trailer on YouTube", `"<title> <year> official
  trailer"`). Video ids are never invented; sample titles only ever get
  the search link. `/api/movies` carries `trailerUrl`, `trailerType`
  (`official`|`search`), `youtubeKey` and `trailerVideoType` per film.
- **2027 Release Slate:** in live mode, announced films with 2027
  release dates are fetched from TMDB discover (popularity order, two
  pages ≈ 40 films, failure-tolerant) and merged into the catalogue
  flagged `slate2027`. They appear month-by-month at
  `/upcoming#slate-2027` (count, countdown, Remind me, trailer link),
  linked from the nav and a Home banner, and in the Library year filter
  (2027). In sample mode the slate derives from sample titles dated
  2027, clearly labelled — no 2027 titles/dates are fabricated.

## Run locally

Requires Node.js 18.17+.

```bash
npm install
npm run build
npm start          # http://localhost:3000 (binds 0.0.0.0, respects $PORT)
# or for development with hot reload:
npm run dev
```

**Accounts:** create your own account at `/login` (Sign in / Create
account — nothing is pre-filled, and there is no demo account).
**Forgot password:** "Forgot password?" on both auth tabs leads to
`/forgot-password`; a single-use reset link (1-hour expiry, only its
SHA-256 hash is stored) is emailed via Resend (`RESEND_API_KEY`,
optional `EMAIL_FROM`) or SMTP (`SMTP_HOST`/`SMTP_USER`/`SMTP_PASS`,
optional `SMTP_PORT`/`SMTP_SECURE`) — whichever is configured. The
response is identical whether or not the account exists. With no email
provider configured, no mail is sent (server-side warning only).
**Continue with Google:** set `GOOGLE_CLIENT_ID` +
`GOOGLE_CLIENT_SECRET` (OAuth 2.0 Web client in Google Cloud Console)
and register the exact redirect URI
`https://<your-domain>/api/auth/google/callback` (plus
`http://localhost:3000/api/auth/google/callback` for local dev). The
button appears on both auth tabs only when both vars are set; verified
Google emails create a normal account or link to the existing account
with that email (role preserved).

**Admin (visible only to the site owner):** the only admin is configured
server-side with env vars — `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`
(generate with `node scripts/hash-password.mjs`) and optional
`ADMIN_NAME`. On startup that account is created/updated as admin;
every other account is a normal user, signup can never create an admin,
and the old seeded demo admin is deleted (with its sessions) from any
persisted state on load. Without the env vars there is no admin at all:
the Admin link only appears in the account menu for the admin, and
`/admin` + the admin API refuse everyone else. The admin password is
managed only via `ADMIN_PASSWORD_HASH` in the hosting env:
forgot-password never issues a reset token for the admin email (same
generic response as any other address), so change the admin password
by regenerating the hash and updating the env var.

**Tests** (boots the production server, exercises pages + APIs):

```bash
npm run build && npm run smoke
```

## Deploy on Railway

1. Push this project to the GitHub repo **`movie-discovery-website`**.
2. In [Railway](https://railway.app): **New Project → Deploy from GitHub
   repo** → select `movie-discovery-website`. Railway reads `railway.toml`
   (Nixpacks build `npm run build`, start `npm start`, healthcheck
   `/api/health`, restart on failure). The start script binds `0.0.0.0` and
   respects Railway's `$PORT`.
3. **Add PostgreSQL:** in the project, **New → Database → PostgreSQL**.
   Railway provides `DATABASE_URL`; reference it in the web service's
   variables (`DATABASE_URL = ${{Postgres.DATABASE_URL}}`) so user/admin
   state persists. Optionally apply the full schema:
   `psql "$DATABASE_URL" -f db/schema.sql`.
4. **Set variables** on the web service (Variables tab):
   - `TMDB_API_KEY` **or** `TMDB_READ_ACCESS_TOKEN` — switches the site
     from sample catalogue to real TMDB data. Get a free key at
     <https://www.themoviedb.org/settings/api>.
   - `CRON_SECRET` — a long random string protecting the refresh jobs.
   - `ADMIN_EMAIL` + `ADMIN_PASSWORD_HASH` (+ optional `ADMIN_NAME`) —
     your admin account (see above). Generate the hash locally with
     `node scripts/hash-password.mjs`; never commit it.
   - `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` (optional) — enables
     "Continue with Google"; register redirect URI
     `https://<your-domain>/api/auth/google/callback` in Google Cloud.
   - `RESEND_API_KEY` (+ optional `EMAIL_FROM`) **or** `SMTP_HOST` /
     `SMTP_USER` / `SMTP_PASS` (optional) — sends password-reset email.
5. **Generate a public domain:** service → Settings → Networking →
   **Generate Domain**. That URL is the live site.
6. **Scheduled jobs:** add a second Railway service from the same repo (or
   any cron runner) that calls the protected endpoints, e.g. a cron service
   running:
   ```bash
   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<your-domain>/api/jobs/refresh-news
   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<your-domain>/api/jobs/refresh-availability
   ```
   Suggested cadence: news every few minutes, availability daily. Railway
   cron schedules use cron syntax in the service settings. Open pages poll
   `/api/updates` every 30s and refresh in place (no reload) when the
   server version changes, with a visible **"Last updated"** timestamp in
   the header.

## Environment variables

See `.env.example`. Summary: `TMDB_API_KEY` / `TMDB_READ_ACCESS_TOKEN`
(server-side), `DATABASE_URL` (optional PostgreSQL), `CRON_SECRET`
(job endpoints), `ADMIN_EMAIL` / `ADMIN_PASSWORD_HASH` / `ADMIN_NAME`
(admin bootstrap), `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
(Continue with Google; redirect URI
`<origin>/api/auth/google/callback`), `RESEND_API_KEY` / `EMAIL_FROM`
or `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` /
`SMTP_PASS` (password-reset email), `SHOWTIMES_API_KEY` (unused placeholder; live showtimes link out to BookMyShow/District).

## Features (spec checklist)

- [x] **Home** — trending, now in theatres, new on OTT, coming soon,
      latest official updates, search
- [x] **Upcoming** — release calendar, posters, YouTube trailer links,
      cast/crew, live countdown, "Remind me", plus the **2027 Release
      Slate** (announced 2027 films from TMDB, grouped by month)
- [x] **Library** — search + filters: decade, year (incl. 2027 slate),
      genre, language, country, rating (local inverted search index;
      live mode also queries TMDB title search **and actor-name search**
      via `/search/person` + movie credits — TMDB list items carry no
      cast — grouped under "Movies with <actor>", with actor/title
      autocomplete in the home and library search bars)
- [x] **Movie page** — synopsis, cast & crew, YouTube trailer embed +
      "Watch/Find trailer on YouTube" button on every film (official
      TMDB video when listed, honest YouTube search otherwise; sample
      mode search-only, no fake embeds), sourced trivia, related films,
      news timeline
- [x] **Where to Watch** — stream / rent / buy split for every film, plus
      Chennai theatre list + live showtime links (BookMyShow / District)
      for all movies, default
      country **India**, country selector, TMDB/JustWatch attribution
- [x] **Accounts** — professional sign-in / create-account page at
      `/login` (tabs, show/hide password, confirm password, inline
      validation, loading/error/success states; scrypt-hashed passwords,
      httpOnly session cookie), **Continue with Google** (when
      `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` set), **forgot/reset
      password** via emailed single-use link (Resend or SMTP),
      header account menu, watchlist, star
      ratings, trailer + OTT alerts, release reminders. No demo account.
      **Sign out** invalidates the session token server-side and clears
      the cookie with matching attributes; the header, movie actions and
      reviews update immediately (auth-change event + navigation
      re-check), and `/api/auth/me` returns 401 once signed out.
- [x] **Reviews** — under every film: star rating + limitless-word
      review, caption add-ons (preset chips incl. "Spoiler ahead" plus
      your own captions), spoiler reviews hidden behind tap-to-reveal,
      average rating + count, one editable review per user per film,
      delete your own (admin can delete any)
- [x] **Review translation** — translate any review to English,
      தமிழ் (Tamil), తెలుగు (Telugu) or हिन्दी (Hindi) with
      show-original toggle; server-side via MyMemory's free no-key API
      (chunked for long reviews, cached per review+language; free-tier
      limits apply and failures show an honest "unavailable" message —
      translations are never faked)
- [x] **Profiles + follows** — public profile per member at
      `/profile/[id]` (avatar/picture, member since, followers/following
      counts + lists, reviews with spoiler blur, watchlist/ratings
      counts — contents and email stay private), follow/unfollow
      (sign-in required, no self-follow, persisted), `/people`
      directory with name search, review author names link to profiles,
      "My profile" in the account menu. Public APIs never expose email,
      password hash or googleId
- [x] **Profile optimization** — editable own profile
      (`PATCH /api/users/me`: display name, bio ≤280 chars with counter,
      city, favourite language/genre chips, avatar-colour + banner
      presets — whitelisted, sanitised, email/role immutable), profile
      completeness meter with checklist nudges, hero header with banner/
      bio/favourites/share-profile (Web Share + copy link), stats incl.
      average rating given, tabs (Reviews / Ratings with posters /
      Followers / Following / Activity / About), top-rated films,
      suggested people (shared favourites, then most-followed; excludes
      self + already-following) on own profile and `/people`, bio/
      favourite chips on people cards, empty states with CTAs and
      skeleton loading. Performance: one-pass follower/review counts
      (no per-user scans), trimmed people-card payloads, paginated
      reviews/ratings/followers/following (`?limit=&offset=`, default
      20, max 50) with Load-more, lazy poster/avatar images,
      server-rendered profile header, short public cache for anonymous
      profile/people APIs (`private, no-store` when signed in), and
      OpenGraph/Twitter/canonical metadata per profile
- [x] **Films by language** — `/languages` separate lists for Tamil,
      Telugu, Hindi, Malayalam, Kannada, English (plus Bengali/Marathi/
      Punjabi/others when present) with counts, poster cards + trailer
      links and "View all" into the Library language filter; live mode
      enriches the catalogue with TMDB discover pages for ta/te/hi/ml/kn
      originals. Nav + Home entry points
- [x] **Admin panel (owner only)** — bootstrapped from
      `ADMIN_EMAIL`/`ADMIN_PASSWORD_HASH` env vars, invisible to
      everyone else; edit trivia (source required), verify news, fix
      wrong data; edits persist via API and reflect on movie pages
- [x] **Updates** — protected refresh jobs (news / availability), live
      in-place refresh of open pages, "Last updated" indicator
- [x] **Design** — cinematic dark theme + light toggle (persisted),
      mobile-first responsive, accessible labels/focus/keyboard,
      loading/empty/error states, generated poster art for sample titles,
      `next/image` for TMDB posters

## Architecture

```text
app/                  Next.js App Router pages + API route handlers
  page.js             Home
  upcoming/ library/ languages/ people/ profile/[id]/
  where-to-watch/ watchlist/ admin/ login/
  movie/[id]/         Movie detail
  api/                auth, watchlist, ratings, alerts, reminders, admin,
                      search, movies, updates, health, jobs/*
components/           ui.js (server-safe), client.js / auth.js /
                      reviews.js / people.js / where-watch.js / admin.js
lib/
  catalog.js          single data entry point: TMDB live vs sample, admin
                      overrides applied
  tmdb.js             server-only TMDB client (keys from env), pinned
                      trending title (Irandu Vaanam)
  chennai-theatres.js Chennai theatre list attached to every movie +
                      live showtime links (BookMyShow / District)
  trailers.js         YouTube trailer links for every film (official
                      TMDB video or honest search fallback) + 2027 flag
  sample-data.js      labelled fictional catalogue (sample mode)
  search.js           inverted-index search + filters
  store.js            repository: PostgreSQL (DATABASE_URL) or in-memory;
                      admin env bootstrap + legacy demo removal
  translate.js        MyMemory translation (detect/chunk), server-side
  profiles.js         public profile/people payloads (privacy-safe,
                      paginated, one-pass counts, suggestions)
  profile-options.js  favourite languages/genres + avatar/banner presets
  languages.js        language sections + shared Library pool
  session.js          session cookie options (set/clear always match)
  google.js / email.js  Google OAuth helpers / reset email (Resend/SMTP)
db/schema.sql         PostgreSQL schema (users, watchlist, ratings, alerts,
                      trivia, news, corrections, movie cache + FTS index)
scripts/smoke-test.mjs
railway.toml          Railway build/deploy/healthcheck config
```

Search-index note: the built-in index scores title/cast/crew/genre matches
over the catalogue. At larger scale swap `lib/search.js` for Meilisearch,
Typesense, or the PostgreSQL full-text index defined in `db/schema.sql`.

## Honest limitations

- **Sample mode until a TMDB key is added** — fictional catalogue, clearly
  labelled. Adding the key in Railway variables is the only step to go live.
- **Showtimes** are not embedded: BookMyShow/District offer no public
  showtimes API, so live Chennai timings/booking are linked out per
  movie instead of publishing placeholder times.
- **News feed**: no official-source integration yet — sample placeholders in
  sample mode, empty (never invented) in live mode until a source connects.
- **Persistence**: with `DATABASE_URL` (Railway PostgreSQL) user/admin
  state persists in the `app_state` JSONB store; the relational schema in
  `db/schema.sql` is the production model to migrate onto. Without a
  database, state is in-memory per instance and resets on restart/redeploy.
  The PostgreSQL path is implemented but was **not executed** in the build
  environment (no PostgreSQL available there); sample-mode behaviour is
  fully smoke-tested.
- **Alerts/reminders** are stored and shown in-app; email/push delivery is
  not wired yet.
- **Review translation** uses MyMemory's free tier (~5,000 chars/day
  anonymous, chunked at ~450 chars/query) with per-review caching; when
  the quota is exhausted the UI says translation is unavailable instead
  of guessing.
- Trailers embed only YouTube videos returned by TMDB for that film
  (official Trailer preferred). Every other film links to a labelled
  YouTube search instead of a guessed video; sample mode is search-only.
- The 2027 slate shows the ~40 most popular dated-2027 films TMDB lists
  (two discover pages); it is not every announced 2027 film, and dates
  can move as studios reschedule.
