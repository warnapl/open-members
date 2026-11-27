# ADR-0002: What the core package is

- **Status:** Accepted
- **Date:** 2026-11-23

## Context

The product brief says the MVP "uses a core package containing the shared membership and dues logic" under AGPLv3. It also says the self-hosted app and the future SaaS use that logic "through explicit module boundaries". Its acceptance check is that the settlement rules run without the UI, the login provider or the SaaS deployment, and that a model holding several organisations rejects assigning a transfer to a member of another organisation.

"Core" could mean contracts only, a domain library, a framework, or a standalone service. We need one meaning before writing code.

## Decision

**We are building a ready-to-run web app, not a framework.** The core is a domain library inside it.

> **`@open-members/core`** is a TypeScript library with no dependencies (AGPL-3.0-only). It contains the membership and dues domain: the model, the business rules and the settlement decisions. It does no I/O: no database, HTTP, authentication, files, environment, clock or randomness. The host app loads data, calls the core, and saves the result in one transaction.

The pattern is **functional core, imperative shell**: the core decides, and the app performs I/O.

**In the core:**

- Branded identifiers that carry the organisation: `OrganizationId`, `MemberId`, `TransferId`.
- `Money`: integer minor units of a currency that travels beside it (`CurrencyCode`), never floating point ([ADR-0004](0004-money-minor-units-and-currency.md); originally "integer grosze").
- `Member` (a profile within one organisation) and the membership number.
- `DuesYear`, `DuesRate` and `RateSchedule` (rates change between years, and the year is stored explicitly).
- `Transfer` with its `Allocation`s, replaced as a whole. Settling checks that:
  - the allocations add up to the transfer amount;
  - every member belongs to the transfer's organisation;
  - amounts and years are valid.
- `DuesLedger`: due, paid and status per member and year, and the "paid until" date. It applies the brief's rules 3–5.
- `AllocationSuggester`: proposes how one member's share is spread across years, oldest unpaid year first. An Operator can edit the proposal.
- `RateCorrectionPolicy`: the only planned extension point, because the brief leaves the rate-after-correction rule open.
- The duplicate-transfer rule, and domain events such as `TransferSettled`, which settlement returns.

**In the app, not the core:** accounts, sign-in, roles and authorization; resolving the organisation for each request; persistence, migrations and transactions; CSV parsing; UI, text and email; demo data; deployment.

**Placement test.** Code belongs in the core only if all three answers are yes:

1. Would the SaaS need exactly the same behaviour?
2. Can it be written without I/O?
3. Is it about membership and dues, rather than about how the app is delivered?

**Packaging.**

- `packages/core` is an npm workspace package. It exports TypeScript source, which Next.js compiles through `transpilePackages`.
- It is `private` in the MVP. CI runs `npm pack --dry-run` to prove it is packable.
- It is published to npm only when a second consumer exists, such as the SaaS repo or an external integrator.

## Enforcement

- `packages/core/tsconfig.json` sets `"types": []` and a lib without the DOM, so Node.js and browser APIs do not type-check.
- ESLint in `packages/core/src` forbids non-relative imports, `fetch`, `process`, `console`, `new Date()` without arguments, `Date.now()` and `Math.random()`.
- Core tests run without a database, web server or containers. Dues rules 1–5 are table-driven tests.
- One test models **two organisations** and asserts that a cross-organisation allocation is rejected. This is the brief's acceptance criterion.

## Consequences

- About 10–12 of the 40 hours go into the core and its tests, where the hard rules live.
- The database also enforces organisation consistency through composite foreign keys, so the core and the database each guard the rule independently.
- Framework-style generality (other periods, payment sources, plugins) waits for a real second case. The seams in [architecture](../architecture.md) are designed now and built later.
