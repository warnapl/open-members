# Open Members product brief

The product brief: the single source of truth for what the MVP is. Claims carry a source tag:

- **[PB]** the original product brief. It was written in Polish; its content now lives only in this file.
- **[INT]** the product interview, [research/interviews/wywiad-produktowy.md](research/interviews/wywiad-produktowy.md). Its references give the interview's section heading.
- **Decided (date)** a product decision by the product owner, recorded in Open decisions.

When this brief and the interview disagree, the product owner decides and this file is updated.

## Terms

| Term                  | Meaning                                                                                                                              | Polish term             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------- |
| **Member**            | A regular member of the club. Uses the Member panel only.                                                                            | członek                 |
| **Operator**          | A board member (for example the treasurer). Is also a Member, keeps their own Member panel, and also has the Operator panel.         | zarząd, osoba z zarządu |
| **Organization**      | One club or association. All data belongs to exactly one Organization.                                                               | organizacja             |
| **Dues year**         | The dues period: one calendar year.                                                                                                  | okres składkowy, rok    |
| **Rate**              | The full dues amount for one dues year. It can differ between years.                                                                 | stawka                  |
| **Transfer**          | One incoming bank transfer, entered by hand or imported as one CSV row. Has a date, an amount and a title.                           | przelew                 |
| **Allocation**        | A part of one Transfer's amount assigned to one Member for one dues year. It may cover only part of that year's Rate.                | przypisanie             |
| **Settlement**        | Saving the complete set of Allocations for one Transfer. A Transfer is **unsettled** until then.                                     | rozliczenie             |
| **Paid-through date** | The last day of the latest dues year that is fully paid with no unpaid year before it. Shown to the Member as „Składka opłacona do”. | „Składka opłacona do”   |

Use these terms as written. Do not use "payment", "assignment" or "paid until" for these concepts. The engineering standards and code use `operator` for the Operator role (aligned by the sign-in story, #11). They still use "paid until" for the paid-through date; aligning that is separate work.

## Product

Open Members helps clubs and associations keep a member register and settle dues. A Member checks their own paid-through date. An Operator records Transfers and allocates them to the right Members and dues years. [PB]

- **MVP:** a working open-source application for one Organization that anyone can self-host. It uses a core package with the shared membership and dues logic. The core is licensed **AGPLv3**. [PB]
- **North Star:** a maintained SaaS where many Organizations use the same core, each with separate data and permissions. SaaS comes after the MVP. [PB]
- **Time budget:** about 40 hours for specification, implementation, work with agents, verification and the demo. [INT, "Ile czasu przewidziano na projekt?"]

## Problem and audiences

**Audience.** Polish clubs and associations where the board or treasurer handles members and dues with limited administrative capacity. The market hypothesis is Organizations of 20–500 members. [PB]

**Problem today.** A member has no self-service view of their dues. They search their bank history for transfers or ask a board member. The board member then searches a large Excel sheet holding all members and recorded dues. With about 10 people this is fine; with 200–300 people the questions take real board time, especially during renewals. [INT, "Jak działa to dziś"; PB]

**Users in the MVP.**

- **Member:** sees only their own data: own card, own paid-through date, own Transfer history. A Member cannot see other Members or the members list.
- **Operator:** everything a Member can do for themselves, plus the Operator panel: the members list, Transfers and Settlement.

[PB; INT, "Jakie uprawnienia ma osoba z zarządu?"]

## MVP scope

Two browser panels. [PB]

**Member panel**

- After sign-in the Member sees their own virtual card and their own Transfer history.
- The card shows first name, last name, membership number and the paid-through date („Składka opłacona do”). [PB] The interview also lists email and gives the membership number format `#0000`. [INT, "Co członek ma widzieć po zalogowaniu?"]
- The Member panel has three parts [Decided 2026-11-23, decisions 8 and 9]:
  - **Home:** a summary in the form of the card: membership number `#0000`, first name, last name and the paid-through date.
  - **Details:** read-only fields: email, first name, last name. Email is not shown on the card.
  - **Transfer history:** the Member's own Transfers.
- The profile is read-only.
- For a Transfer shared with others, the Member sees only the amount allocated to their own dues.

**Operator panel**

- A simple members list showing each Member's paid dues years. Only Operators can view it.
- Add a Transfer by hand, or import a simple CSV with date, amount and title, one row per Transfer. An imported Transfer is unsettled until an Operator settles it.
- Browse the Transfer register, correct and delete entries, and settle Transfers.
- A Member's history updates when the Settlement is saved.

**Roles and access**

- Two roles: Member and Operator. An Operator keeps their own Member panel and gains administrative permissions.
- Permissions are checked on the server for every operation, including when an operation is called directly rather than through the UI.

**Self-hosting**

- The release includes setup instructions, the register of one fictional Organization, and demo accounts.

## Confirmed dues rules

From the original brief [PB], with the interview's worked examples. [INT, "Jak organizacja rozlicza składki"]

1. **Dues year.** The dues period is a calendar year. The Rate can change between years.
2. **Split Transfers.** An Operator can split one Transfer across several Members and several dues years, as agreed with the payer (for example the payer and their partner). The Transfer title is only a hint; the member register decides.
3. **Whole-amount Settlement.** A Settlement allocates the Transfer's entire amount. No part of a Transfer can be left for later. A single Allocation may still cover only part of a dues year's Rate. [INT, "Czy można zostawić część przelewu do wyjaśnienia?"]
4. **Oldest unpaid year first.** For someone who is still a Member, money first covers the oldest unpaid dues year. Example: paid through the end of 2025, skips 2026, pays one year in January 2027: that payment covers 2026.
5. **Paying ahead.** Advance payments cover the following years, starting after the paid-through date.
6. **No partial extension.** Several Transfers can cover one dues year, including a top-up of an earlier partial payment. The paid-through date moves to the end of a year only when that year's full Rate is allocated. There is no half-year extension, because physical membership cards are issued for a full year and cannot be taken back.
7. **Rate increases.** A dues year fully paid before a Rate increase stays paid. A partly paid year is settled at the new Rate, counting earlier Allocations. Example: 60 zł paid at a Rate of 100 zł, Rate rises to 120 zł, 60 zł remains due.
8. **Atomic Settlement.** All Allocations of a Settlement are saved together or not at all, so an error never leaves a Transfer partly settled. [PB]

**Baseline Rate** for the demo: 10 zł per month, so 120 zł per year. [INT, "Czy można zostawić część przelewu do wyjaśnienia?"]

## Core and the future SaaS

From the original brief [PB].

- **Domain logic in the core package.** Dues and Settlement rules are shared by the self-hosted release and the SaaS. UI, sign-in, database and deployment use that logic through explicit module boundaries.
- **Organization context from the start.** Every read and write of member data, Rates, Transfers and Allocations happens in an Organization context. The application sets that context and checks permissions. The MVP uses one configured Organization; the SaaS can resolve many behind the same boundary.
- **Account separate from membership.** An account is for sign-in. A member profile is participation in one Organization. Roles apply per Organization. Later, one account may have different roles in several Organizations.
- **Explicit period and Settlement.** The model stores the dues year and Rate, and separately records each Transfer and its Allocations to Members and dues years. This keeps history and allows other periods and payment sources later.

**Acceptance check for the core:** the Settlement rules run without the panels, the sign-in provider or a SaaS deployment. When the model holds more than one Organization, saving a Settlement rejects an Allocation to a Member of another Organization.

The tech stack, database and isolation mechanism, sign-in method and self-hosting distribution are decided in the technical specification, not here. [PB] (Since decided: see [docs/adr](../../docs/adr).)

## Out of scope for the MVP

From the original brief [PB]. Do not build these.

- SaaS hosting and multi-Organization operation, central sign-in, managed backups, terms of service and documents for Organizations.
- A real member register and real accounts, editing contact details, search, filters and register export. Bank details for paying and an arrears balance view are candidates for later Member panel versions.
- Dues periods other than a calendar year, a pro-rated first payment, and handling resignations and removals. (The interview describes today's pro-rated first dues, for example an application on 18 September pays for September–December. [INT, "Jaki okres obejmuje składka?"] This is excluded from the MVP.)
- Payment gateways, automatic bank statement processing, voting and general meetings, events and tickets, physical cards and a native app.

## Demo scenario

From [INT, "Jaki przykład pasuje do prezentacji?"] and [PB].

- **Organization:** the fictional Klub Gumowej Kaczki (Rubber Duck Club), chosen to be easy to picture and to raise a smile. Demo data and a ready list of demo Members are enough.
- **Main scene:** one Transfer of 240 zł is split into two Allocations of 120 zł, one for Ewa and one for Kuba. Both get a full year's dues, so the demo needs no explanation of top-ups.
- After Settlement, Ewa and Kuba each see only their own 120 zł in their Transfer history.

## Open decisions

Listed as in the sources. Do not resolve them in code; they need a spec or a product decision. Decisions 1–3, 8 and 9 were answered by the product owner on 2026-11-23; the answers below are product decisions, not research findings.

**To settle in the MVP specification** [PB]

1. How are Rates set for future years, and how is a Transfer handled for a dues year whose Rate is not set yet?
   - **Decided (2026-11-23):** for the MVP the Rate is hard-coded in the Organization's configuration and applies to every dues year, so no year is without a Rate. There is no Rate management screen. Setting the Rate in the app, for example in an onboarding wizard on first run, is later work.
2. How is re-importing a CSV file handled, and how is a duplicate told apart from two real Transfers with the same date, amount and title?
   - **Decided (2026-11-23):** no automatic duplicate detection in the MVP. Every imported row becomes a new unsettled Transfer; the Operator finds duplicates and deletes them by hand.
3. Which Rate applies after a Transfer is corrected or deleted and a previously paid dues year needs a top-up again (the sum of Allocations falls below the amount at which the year was closed)? [PB]
   - **Decided (2026-11-23):** the Rate of the dues year in which it was due. The MVP assumes constant Rates and covers the happy path only.
   - **Decided (2026-11-23):** a settled Transfer cannot be corrected, only deleted; the Operator then enters it again and settles it anew. An unsettled Transfer can be corrected or deleted.

**Product decisions** [PB]

4. Whether, and on what terms, to introduce a contributor licence agreement (CLA) and dual licensing.
5. Which extra fields a real member register needs, and whether Organizations can set their own membership number format.
6. When, and with how many Organizations, to run a pilot, and whether to pilot the self-hosted release first or go straight to SaaS.
7. Which services and features will set the SaaS apart beyond managed hosting.

**Differences between the sources**

8. Whether the Member panel shows the Member's email. [INT] lists it; [PB] does not.
   - **Decided (2026-11-23):** yes, on the read-only Details page of the Member panel, not on the card.
9. Whether the `#0000` membership number format from [INT] is fixed for the MVP. Related to decision 5.
   - **Decided (2026-11-23):** fixed as `#0000` for the MVP. Decision 5 (a configurable format) stays open for later.

**Process**

10. **Decided (2026-11-23):** backlog epics and stories are refined through `om-auto-fix-issue`'s feature route, which writes the approved story spec required by engineering standard 7 before implementation.
