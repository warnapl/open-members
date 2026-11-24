# ADR-0004: Money as integer minor units with a currency on every row

- **Status:** Accepted
- **Date:** 2026-11-24
- **Supersedes:** the "integer grosze" lines of [ADR-0001](0001-tech-stack.md) and [ADR-0002](0002-core-boundary.md)

## Context

ADR-0001 and ADR-0002 said money is integer grosze everywhere. The engineering standards followed with `amountGrosze` and `amount_grosze` field names. No money column existed yet, so this is the cheapest moment to change the rule. The first one would have come with the add-transfer story (#15).

Naming columns after one currency, and storing no currency at all, ties every stored amount to PLN. If an Organization ever used another currency, or the SaaS served clubs outside Poland, every money column would need a rename and every row a backfill. Currencies also differ in precision: PLN and EUR have 2 decimal places, JPY has 0 and KWD has 3.

Two ways to store amounts were considered:

- **`NUMERIC` decimals.** PostgreSQL stores them exactly, but JavaScript has no decimal type. Prisma would return `Decimal` objects, so the pure, dependency-free core would need a decimal library or arithmetic on strings. Decimals also don't remove the need to round to the currency's precision when an amount is split.
- **Integer minor units with the currency stored beside them.** This is how payment processors such as Stripe and Adyen store amounts. Integer arithmetic is exact in JavaScript within `Number.MAX_SAFE_INTEGER`.

## Decision

1. **Money is an integer count of the currency's minor units.** Never floating point, never `NUMERIC`.
2. **Every row that holds money also stores its currency** as an ISO 4217 code in `currency CHAR(3)`, checked with `currency ~ '^[A-Z]{3}$'`.
   - A record copies the currency at entry. An Organization that later changes currency keeps its old rows as they were, without rewriting or reinterpreting them.
   - `organizations.currency` (default `PLN`) is the currency new records take.
3. **Names say "minor", never a currency:** `amountMinor` in code, `amount_minor` in SQL.
4. **Amount columns are `BIGINT`**, with a `CHECK` that keeps them within `Number.MAX_SAFE_INTEGER` (9 007 199 254 740 991). The app converts the `bigint` Prisma returns to a JavaScript number at the query boundary, and the `CHECK` guarantees the conversion is exact.
5. **In the core,** `Money` stays a branded safe integer, now documented as minor units of a currency that travels beside it, not inside it.
   - A `CurrencyCode` brand and a table of supported currencies give each currency its minor-unit digits. The first entry is `PLN`: 2.
   - The table is code, not the runtime's ICU data, so a Node.js upgrade cannot change what a stored amount means.
   - Rules that combine amounts from different records compare their currencies first. For example, a Settlement refuses a Rate in a different currency from its Transfer.
6. **Formatting** builds the exact decimal string from the integer and the currency's digits, and hands that string to `Intl.NumberFormat("pl-PL", { style: "currency", currency })`. It never divides as a float.

## Consequences

- Adding a currency later means one table entry in the core and its test, with no migration. A screen to choose an Organization's currency, and exchange between currencies, are separate features outside the MVP.
- Changing the digits of a currency already in the table would reinterpret stored rows. It is a breaking change under [BACKWARD_COMPATIBILITY.md §4](../../BACKWARD_COMPATIBILITY.md), and it needs a data migration.
- Each money row costs 3 more bytes, plus one `CHECK`.
- Amounts above `Number.MAX_SAFE_INTEGER` minor units are refused. That is about 90 trillion zł, far beyond any club. Lifting the limit would mean making `Money` a `bigint`.
- The core's `moneyFromGrosze` becomes `moneyFromMinorUnits`, and the error code `money.not_integer_grosze` becomes `money.not_integer_minor_units`. The package is unpublished and only the core's own tests call them, so the rename lands in one PR (in #15's implementation).
