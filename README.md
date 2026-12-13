# Event Ticket Booking System

[![CI](https://github.com/AdityaBansal-code/event-booking-system/actions/workflows/ci.yml/badge.svg)](https://github.com/AdityaBansal-code/event-booking-system/actions/workflows/ci.yml)

A full-stack app for browsing events and booking tickets. Users register, search upcoming events, book and cancel tickets. Admins manage events and seats.

- **Backend:** Node.js, TypeScript, Express 5, Prisma, PostgreSQL, JWT, Zod
- **Frontend:** React, Vite, TypeScript, Tailwind CSS
- **Tests:** 320 backend (Jest, Supertest, real Postgres), 319 frontend (Vitest, React Testing Library, axe for accessibility) and 11 end-to-end tests (Playwright: two booking journeys, and every route at desktop, tablet and phone width). Coverage: backend 98.8% statements, frontend 96.1%. Reports are in [`docs/test-report/`](docs/test-report).

**Live demo:** https://openingnight-live.vercel.app (frontend on Vercel, API on Render, database on Neon). Register an account, or use the demo logins below. The API sleeps when idle on the free plan, so the very first request can take up to a minute.

| Role | Email | Password |
|---|---|---|
| User | `aarav.sharma@example.com` | `Demo-1234` |
| Admin | `demo.admin@example.com` | `Admin-Demo-2026` |

These are demo accounts on demo data, so anyone can change what is in them.

Built test-first, one behaviour at a time (red, green, refactor). The commit history shows the rhythm: a `test:` commit, then the `feat:` that makes it pass.

| Home | Events |
|---|---|
| ![Home](docs/screenshots/home.png) | ![Events](docs/screenshots/events.png) |
| **Event page and booking** | **My bookings** |
| ![Event page](docs/screenshots/event.png) | ![My bookings](docs/screenshots/my-bookings.png) |
| **Admin** | **Log in** |
| ![Admin](docs/screenshots/admin.png) | ![Log in](docs/screenshots/login.png) |

## Run it locally

Requirements: Node.js 24, Docker (for Postgres).

### 1. Backend

```bash
cd backend
npm install
docker compose up -d                 # Postgres 17 on localhost:5433
docker compose exec test-db psql -U events -d events_test -c "CREATE DATABASE events_dev"
cp .env.example .env                 # then edit, see below
npx prisma migrate deploy
npx prisma db seed                   # creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                          # http://localhost:3000
```

For a local run, `.env` can point at a separate database in the same Docker container (never `events_test`, which the tests empty). The container keeps data in memory, so a restart wipes it: run `migrate deploy` and `db seed` again.

```
DATABASE_URL=postgresql://events:events@localhost:5433/events_dev
DATABASE_URL_UNPOOLED=postgresql://events:events@localhost:5433/events_dev
JWT_SECRET=any-long-random-string
JWT_EXPIRES_IN=1h
PORT=3000
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=choose-a-password
```

The development database is hosted on Neon (set `DATABASE_URL` to the pooled string and `DATABASE_URL_UNPOOLED` to the direct one). Docker Postgres is used for tests so they are fast and never touch real data.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev                          # http://localhost:5173
```

In development Vite forwards `/api` to the backend on port 3000, so there is no CORS setup. If port 3000 is taken, run the API on another port and start Vite with `API_PROXY_TARGET=http://localhost:3001`.

Register an account in the UI to book tickets. Log in with the seeded admin to see the **Admin** tab.

### 3. Tests

```bash
cd backend
cp .env.test.example .env.test       # points at the Docker database
docker compose up -d
# create the tables in the test database (values already set win over .env)
# bash:
DATABASE_URL=postgresql://events:events@localhost:5433/events_test DATABASE_URL_UNPOOLED=postgresql://events:events@localhost:5433/events_test npx prisma migrate deploy
# PowerShell:
$env:DATABASE_URL="postgresql://events:events@localhost:5433/events_test"; $env:DATABASE_URL_UNPOOLED=$env:DATABASE_URL; npx prisma migrate deploy
npm test                             # npm run test:coverage for coverage

cd ../frontend
npm test                             # npm run test:coverage for coverage

cd ../e2e                            # needs the Docker database from above
npm install && npx playwright install chromium
npx playwright test                  # starts the backend and the built frontend itself
```

The backend and end-to-end tests empty the tables they use, so they must point at a throwaway database (both refuse anything that is not on `localhost`). Run them with `--runInBand` (already set in `npm test`): the test files share one database.

## API

Every error has the same shape: `{ "error": { "code": "...", "message": "..." } }`.

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register (always role `USER`) |
| POST | `/api/auth/login` | Public | Log in, returns a JWT |
| POST | `/api/events` | Admin | Create an event |
| GET | `/api/events` | Logged in | Upcoming events, soonest first |
| GET | `/api/events/summary` | Admin | Upcoming events, seats left, almost full (10 seats or fewer) and sold out, for the admin overview |
| GET | `/api/events/:id` | Logged in | One event, including one that has already started |
| GET | `/api/events/search` | Logged in | Filter by `name`, `venue`, `category`, `from`/`to`, `minPrice`/`maxPrice` (combined with AND) |
| PUT | `/api/events/:id` | Admin | Update details (never seats) |
| DELETE | `/api/events/:id` | Admin | Delete an event |
| POST | `/api/events/:id/book` | Logged in | Book `{ "tickets": 2 }` |
| POST | `/api/events/:id/add-seats` | Admin | Add `{ "seats": 50 }` |
| GET | `/api/bookings/me` | Logged in | Own bookings, newest first |
| POST | `/api/bookings/:id/cancel` | Owner | Cancel a booking |

The events list and search are paged: `page` (default 1) and `pageSize` (default 20, at most 100). The body stays a plain array and the header `X-Total-Count` holds how many events match across all pages. Events with the same start time are ordered by id, so a page never repeats or skips one.

Status codes: 400 validation, 401 not logged in, 403 not allowed, 404 not found, 409 conflict (duplicate event code, already cancelled, event has bookings), 413 body too large, 429 too many failed logins, 503 database busy or unreachable (with `Retry-After`).

## Deploying

The pieces are independent, so they can live on different hosts (for example Neon, Render and Vercel):

1. **Database:** a PostgreSQL database. Run `npx prisma migrate deploy` and `npx prisma db seed` against it once.
2. **API:** on Render, create a Blueprint from this repository; `render.yaml` sets everything (root folder `backend`, build `npm install --include=dev && npm run build && npx prisma migrate deploy`, start `npm start`, health check `/health`). It asks for `DATABASE_URL` and `DATABASE_URL_UNPOOLED` (the pooled and direct database addresses) and `CORS_ORIGINS` (the frontend's address, for example `https://your-app.vercel.app`), and generates `JWT_SECRET` itself. `TRUST_PROXY_HOPS=2` tells the API that two proxies (Cloudflare and Render's load balancer) sit in front of it, so the failed-login limit counts each visitor separately. The admin account comes from `npx prisma db seed`, run once with `ADMIN_EMAIL` and `ADMIN_PASSWORD` set. The free plan sleeps after 15 idle minutes and takes up to a minute to wake: the `Keep API awake` workflow calls `/health` every 10 minutes, and the login and register pages say "The server is waking up" if a request takes longer than 5 seconds.
3. **Frontend:** build command `npm run build`, output folder `dist`. Set `VITE_API_URL` to the API's address. `frontend/vercel.json` makes a page refresh on routes like `/bookings` work.

With `CORS_ORIGINS` unset the API sends no CORS headers, which is right when the frontend is served from the same address or through the Vite dev proxy.

## CI/CD

- **CI** (`.github/workflows/ci.yml`) runs on every push to `main` and every pull request. The backend job starts PostgreSQL 17, applies the migrations, type-checks, builds and runs all backend tests with coverage. The frontend job lints, runs the tests (including the accessibility and colour-contrast checks) and builds. The end-to-end job starts PostgreSQL, the real backend and the built frontend, and drives Chromium through two booking journeys and a check of every route at desktop, tablet and phone width (no console errors, failed requests, broken images or sideways scrolling). The journeys are: an admin creates an event, a user books 2 tickets, sees the seats drop, cancels from My Bookings and sees them return; and a user cannot open the admin page or book a sold-out event. A newer push cancels a run that is still going.
- **Deployment** is automatic. Render redeploys the API, and runs the database migrations, on every push to `main`, and Vercel redeploys the frontend. Neither waits for CI: a broken push shows red in the Actions tab, and the live smoke test checks the deployed site after CI passes.
- **Live smoke test** (`.github/workflows/live-smoke-test.yml`) runs after CI passes on `main`, and on demand. It waits for the hosts to deploy, then checks that the API answers, the pages and a deep link load, events need a login, a demo user can log in and read events, and the browser is allowed to call the API from the frontend. It only reads data.
- **Keep API awake** (`.github/workflows/keep-api-awake.yml`) calls the API every 10 minutes so the free host does not sleep.
- **Not automated:** there is no staging environment, no rollback step, and deploys are not gated on CI. A failing smoke test shows up in the Actions tab; it does not undo a deploy.

## Business rules

- Event codes are unique, creating or updating. Stored upper-case, so `rock-1` and `ROCK-1` collide.
- Tickets must be a whole number from 1 up to the seats left. A rejected booking never changes the seat count.
- A booking snapshots the price at booking time (`unitPrice`, `totalPrice`). Later price changes do not alter it.
- Past events cannot be booked, created, or moved into the past.
- Only the owner can cancel, only before the event starts, and only once. Cancelling returns the seats.
- Seats change only through booking, cancelling and add-seats. `PUT` with `seatsAvailable` is rejected, so there is one place where seat accounting happens.
- An event with confirmed bookings cannot be deleted (409). One with only cancelled bookings can.

## Design decisions and trade-offs

**No overselling, even under load.** Booking is one SQL statement, not application code that reads then writes:

```sql
WITH reserved AS (
  UPDATE "Event" SET "seatsAvailable" = "seatsAvailable" - $n
  WHERE id = $id AND "seatsAvailable" >= $n RETURNING id
)
INSERT INTO "Booking" (...) SELECT ... FROM reserved
```

The conditional `UPDATE` checks and decrements together. A second buyer waits for the row lock, then re-checks against the already reduced value. No seats means the `UPDATE` returns nothing, so no booking row is written; the seat change and the booking succeed or fail together. A `CHECK ("seatsAvailable" >= 0)` constraint in the migration is a last line of defence. Cancelling works the same way (booking status and seat return in one statement). Both lock the booking first, then the event, so they cannot deadlock.

I first built this with an interactive Prisma transaction. Under a simulated flash sale it failed with connection-pool timeouts, so I replaced it with the single statement and mapped pool timeouts to a retryable `503`. The services also check first, so ordinary mistakes get a clear message; the SQL is what makes it safe.

**Layers.** Routes, controllers, services (all business rules), repositories (Prisma). Services depend on repository interfaces, so unit tests use in-memory fakes and integration tests run the real Prisma code against Postgres. This is not an in-memory database: every integration test hits real Postgres.

**Money** is `Decimal(10,2)` in the database and `Prisma.Decimal` in the server, never floats (33.33 x 3 is exactly 99.99). The UI works in whole cents for the live total; the server's number is the one stored and shown after booking.

**Auth.** JWT with the role inside, bcrypt for passwords. Registration can only create `USER`; the one admin is created by the seed script from environment variables, so there is no way to make yourself admin through the API. Wrong passwords are limited to 10 per address every 15 minutes (`429 TOO_MANY_ATTEMPTS`), counting guesses that are still being checked so a burst of simultaneous guesses cannot slip past. Successful logins, malformed requests and requests turned away by the limit are not counted, so people sharing a network are not locked out. Tokens are signed and accepted with HS256 only. `helmet` adds the standard security headers to every response.

**Sessions, a deliberate trade-off.** The token lives in `localStorage` and lasts an hour, with no refresh token. An `httpOnly` cookie would hide it from page scripts, but the frontend and API are on different domains, which would need cross-site cookies and CSRF protection. For this scope I kept the simpler design: React escapes everything it renders, there is no `dangerouslySetInnerHTML`, and an expired token sends the user back to login.

**Time.** Dates are stored in UTC and shown in the visitor's time zone. Services take an injected clock so time rules are tested without waiting.

Search is debounced and ignores stale responses. Each event has its own page with a ticket selector, a live total, and clear sold-out and already-started states; the server still decides whether a booking succeeds, and a failure that shows the event changed reloads it. The cancel and admin dialogs share one accessible `Modal` (focus trap, Escape, focus returns to the opener), and every action reports its result in a toast. Lists are paged 12 at a time and a changed search starts again from page 1. Light and dark themes follow the system setting.

**Pages.** `/` is a landing page for visitors and a home page (search, happening soon, categories) once logged in; `/events` is the full list with filters, `/events/:id` the event page, `/bookings` the user's bookings and `/admin` the event management, with an overview (upcoming events, seats, almost full, sold out), search and filters. The header search and the category tiles open `/events` with the filter already applied.

**Design.** A warm paper background with near-black ink and one vermilion accent, a serif face (Fraunces) for headings and Inter for everything else, thin borders, one radius, and subtle motion that respects reduced-motion settings. The shared pieces (header, footer, page header, event card, tag, empty and error states, buttons, fields, toasts) are used on every screen so they stay alike. The brief has no image field, so each event is shown with a photograph chosen from its category, always the same one for the same event. Photographs are from Unsplash and are served from the app itself.

**Scale.** I loaded a throwaway database with 1,000,000 users, 5,000 events and 2,000,000 bookings. Reads stayed fast (bookings of a user ~1,000 requests/s, search ~550/s) and a 500-user flash sale on 100 seats sold exactly 100 tickets. It also showed two problems that are now fixed: the events list returned every event at once (now paged), and looking up bookings by event scanned the whole table (now indexed).

**Edge cases handled on purpose:** malformed JSON and oversized bodies return JSON errors instead of crashing, unknown routes return a JSON 404, search treats `%` and `_` as plain characters, values beyond database limits are rejected with 400 instead of failing as 500s, an expired session sends the user to login, and a database that cannot be reached answers `503 DATABASE_UNAVAILABLE` instead of a bare 500.

**Accessibility.** Every page is checked by axe in the test suite (names, labels, roles, landmarks, heading order). jsdom cannot see colours, so a separate test reads the colour tokens from `index.css` and checks WCAG AA contrast in both themes. These found and fixed a skipped heading level, invalid list markup in the admin overview and form-field borders that were too faint.

## Known limitations

- Event lists need a login (the brief marks them protected), so the visitor landing page shows categories and how it works, not events.
- Events have no image or description field, so the photograph is stock imagery chosen by category, not the event's own.
- The events list and the admin list show **upcoming** events only. An event that has started disappears from both, as the brief's "upcoming" implies, so the admin cannot edit or delete it afterwards.
- JWTs are stateless: a token stays valid until it expires (1 hour by default) even if the user is deleted. There is no refresh token or logout on the server.
- No email confirmation, password reset, or payment. Booking is not a purchase.
- The login limit is kept in memory, so it resets on restart and would need a shared store (for example Redis) with more than one server. More than 10 logins from one address in the same instant are turned away for a moment, which is the price of stopping simultaneous guesses.
- `npm audit` reports 4 high advisories in the Prisma command-line tooling (build time only, never reached by a request). The fix is a major upgrade to Prisma 7, which I have not made.
- The session token is kept in `localStorage`, which is simple but readable by any script on the page.

## Repository layout

```
backend/    src/{modules/{auth,events,bookings},middleware,domain,errors,config}  prisma/  tests/{unit,integration,helpers}
frontend/   src/{pages,components,api,hooks,context,lib,test}
e2e/        Playwright journeys through the real frontend, backend and database
docs/       ai-usage-notes.md  screenshots/  test-report/
prompts/    raw AI chat exports, unedited
```

## My AI Usage

### Tools

I used **Claude Code** (Anthropic's coding assistant in the terminal) for the whole project. I switched models along the way: **Claude Opus 5.5** to read the brief and plan, **Claude Sonnet 5.5** for most of the building, and both for the final review, hardening and audit. Inside Claude Code I also used the **Playwright** browser tool, to click through the real app and take the screenshots, and the **Neon** database tool, to load demo data and clean test records out of the live database.

Every session is in [`prompts/`](prompts), exactly as exported. I only redacted credentials and my local folder paths. The sessions are long, so [`prompts/KEY-PROMPTS.md`](prompts/KEY-PROMPTS.md) picks out the prompts that changed the direction of the project, quoted as I typed them, typos included.

Commits where the AI wrote code (tests, features, fixes) carry a `Co-authored-by` trailer. Docs and setup commits do not. I left the trailers off at first; when I went back through the brief before submitting, I added them to every code commit by rewriting the commit messages. The code and dates did not change.

### How I worked with it

I did not start with code. I gave it the job description and the kata together and asked how Incubyte would want this approached. The answer was test-first, small commits and being open about AI, and I set those as ground rules before anything was written. Ruby on Rails is in the job description, so I asked what it was and whether the brief required it. It did not, so I went with Node and TypeScript.

Then we paired, with me driving. For each behaviour the AI proposed a failing test and explained it, I checked it matched the rule in the brief, we watched it fail, and then it wrote the smallest code to pass. I reviewed and committed every step myself; it never ran `git commit` or `git push`. Early on I had to ask what "red" actually meant in red-green-refactor.

For decisions I asked for options and chose. Neon for the app but Docker Postgres for tests, so a test can never touch real data. The admin account created only by a seed script. Deleting an event with bookings refused. No filler text anywhere in the UI.

### Where I pushed back

- **The booking logic.** The tests passed, but I asked how it stayed atomic and whether there was a better way. That question led to a flash-sale test, which broke the first design: it ran out of database connections. Booking is now a single SQL statement, and 50 people racing for 20 seats get exactly 20 tickets.
- **Scale.** I asked it to test with 10k users, then 100k, then a million. The million-user run found two real problems, a list that returned every event at once and a missing index, and both were fixed.
- **The design.** The first redesign looked obviously AI-made: gradients, decoration, generic. I asked for something a senior frontend developer would build. It also quietly dropped the required **Book** button. I caught it, and it came back with tests.
- **Its own work.** Before submitting I asked it to rate the project honestly against the brief, then to run a full production-readiness audit. The audit found a bug in a login limit it had added a few hours earlier: a burst of correct logins could lock an address out for 15 minutes. It was reproduced with a failing test, fixed, and checked on the live site. Checking the deployed API the same way showed the limit was reading a Cloudflare server's address instead of the visitor's, which a one-line setting fixed.
- **Things it got wrong in review.** It once claimed the seat count went stale after a booking. We checked, a test already proved it didn't, and nothing changed.

### Reflection

AI made me a lot faster. Scaffolding, test cases and deployment took minutes instead of hours, and it caught things I would not have thought to check, like heading order for screen readers or a rate limit shared by everyone behind a proxy. It was also confidently wrong more than once, and every one of those fixes came from running something and looking at the result, not from trusting the answer. Test-first is what made it safe: when the AI wrote something wrong, a test went red.

The biggest thing I learned is that the useful part of my job was asking "is this actually the best way?" and "prove it". I can explain every line in this repository. Next time I would keep my commits smaller from the start, because a few early ones cover more than one behaviour.

A step-by-step log of what the AI did for each feature is in [`docs/ai-usage-notes.md`](docs/ai-usage-notes.md).
