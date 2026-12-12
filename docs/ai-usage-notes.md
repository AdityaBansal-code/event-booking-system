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
