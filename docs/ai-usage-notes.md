# AI usage notes

Running log of what AI did per step, used to write the README "My AI Usage" section.

| Step | What AI did | What the developer did / changed |
|---|---|---|
| Phase 0 setup | Proposed repo skeleton (`.editorconfig`, `prompts/`, `docs/`, `.gitignore` entries) | |
| Backend setup | Scaffolded TypeScript, Jest, Prisma and Docker Postgres. Found `ts-jest` needs TypeScript 5 (7 broke it). | Approved the stack, pinned the version |
| Test environment | Wrote the env loader. First version leaked three rows into the Neon dev database; switched to `dotenv` with `override` and deleted the rows. | Spotted the cloud database needed protecting, chose the hybrid Neon + Docker setup |
| Auth | Proposed each failing test, then minimal code: register, login, JWT, admin guard, admin seed | Reviewed every test first; decided admin comes only from the seed script |
| Events | Create, list, search, update, delete, add-seats, test first. Added `%`/`_` escaping after probing search. | Decided deletes with bookings are refused (409) and seats change only via add-seats |
| Booking and cancel | First wrote an interactive transaction; it failed under simulated flash-sale load. Replaced it with a single-statement CTE and a CHECK constraint. Wrote integration, chaos (mixed concurrent operations) and load tests. | Questioned whether the availability logic was the best option and asked for the flash-sale tests, which drove the redesign |
| Edge-case sweep | Probed malformed JSON, oversized bodies, unknown routes, overflow values; fixed each with a test | Asked for all edge cases to be thought through before moving on |
| Frontend foundation | API client, auth provider, route guards, login and register pages | Set the rule: no filler text in the UI, ask first |
| Events dashboard | Cards, debounced search and filters, loading, empty and error states | Approved scope and copy |
| Booking dialog | Accessible `Modal`, quantity validation, live total, race handling. Browser check found native number spinners next to the custom buttons. | Chose to verify in a real browser |
| My bookings and cancel | List, status badges, cancel confirmation dialog. Verified end to end, with the database checked afterwards. | Approved the confirmation step |
| Admin UI | Event form (create and edit), add seats, delete confirmation, admin-only route | Approved scope |
| Delivery | README, coverage reports, screenshots, CI workflow; a code review pass fixed the README setup steps, the build output path and CI permissions | Rewrites the README "My AI Usage" section in their own words |
| Deployment support | CORS (`CORS_ORIGINS`) and a configurable API address (`VITE_API_URL`), test first; Vercel rewrite; "Deploying" README section. A fresh-clone test found the Prisma client was never generated after install, fixed with `postinstall`. | Asked for CORS so deployment stays possible; decides whether to deploy |
| Scale test | Seeded 1M users, 5k events and 2M bookings in a throwaway database and load-tested reads, login and a 500-user flash sale. Reported two problems: an unpaged events list and no index on `Booking.eventId`. | Asked for the test at that size and approved both fixes |
| Paging and index | Index migration and paging for list and search (header `X-Total-Count`), with a pager in the UI; tests first on both sides | Approved the paging design |
| UI redesign | First pass used gradients, icons and illustrations; the developer said it looked AI-made. Replaced it with a plain system: one typeface and accent, flat surfaces, thin borders, one radius scale, a small coloured dot per category. Checked in a real browser at desktop and phone width, light and dark. | Said the UI looked bland, then that it looked AI-made, and asked for a smooth, consistent, human design |
| Demo data | Filled the Neon database through the public API (33 events, 8 users, bookings and cancellations), so every rule applied as in real use | Asked for demo data |
| Product redesign | Audited the app and found the one backend gap (no way to fetch a single event), added `GET /api/events/:id` test first. Built a home and landing page, event pages with an inline booking panel, toasts, password toggle, a mobile menu and footer, and photographs per category. Ported the old booking dialog's tests to the new panel. QA'd the whole journey in a real browser, including a throwaway event that started mid-test, and direct API calls to confirm the server enforces every rule. | Supplied the product brief and references; decided to keep the backend contracts and the login requirement for events |
| Admin overview and favicon | Added an admin-only summary endpoint (test first) because paged lists cannot give accurate totals, then an overview strip and search on the admin list. Found the site was still using the default Vite favicon and replaced it with the ticket mark (SVG, ICO and Apple touch icon). | Asked for the overview and the favicon |
