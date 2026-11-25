# Notes for packages/core

`@open-members/core` holds the dues and membership rules ([ADR-0002](../../docs/adr/0002-core-boundary.md)). The root [AGENTS.md](../../AGENTS.md) still applies.

- Put code here only if all three hold: the SaaS would need exactly the same behaviour, it needs no I/O, and it is about membership and dues rather than delivery. Auth, persistence, CSV parsing, UI and text stay in `apps/web`.
- Write pure functions over readonly data. Everything comes in as a parameter, including `today`. ESLint forbids non-relative imports, `fetch`, `process`, `console`, `new Date()`, `Date.now()` and `Math.random()`.
- Return expected business failures as `Result` (`src/result.ts`), with `area.reason` error codes. Throw only for programming errors. Never import Zod.
- Use the branded IDs in `src/ids.ts`, `Money` in `src/money.ts`, `CurrencyCode` in `src/currency.ts` and `CalendarDate` in `src/calendar-date.ts`. Money is an integer count of minor units, with its currency beside it, never floating point ([ADR-0004](../../docs/adr/0004-money-minor-units-and-currency.md)).
- One concept per file, `src/<concept>.ts`, exported from `src/index.ts`. Relative imports carry a `.ts` suffix (`./money.ts`): the web app bundles the core with Turbopack, which does not map a `.js` suffix to a `.ts` file.
- Test each rule in `src/<concept>.test.ts` next to it, table-driven and named by behaviour. Keep branch coverage of settlement and ledger code at 90% or more.
