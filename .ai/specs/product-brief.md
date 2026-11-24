# Open Members product brief

- Date: 2026-11-24 (refresh; first written 2026-11-23)
- Mode: own (no users yet; the existing code and approved specs constrain the work but do not show demand); Owner: Damian Tarnacki (product owner); Pass: full
- Evidence basis: the original product brief [PB], one product interview with the project initiator [INT], and the product owner's account of the treasurer's spreadsheet given on 2026-11-24 [INT-2]. Whether the initiator and the product owner are the same person, and whether the 2026-11-24 account is first hand, is not recorded, so the two accounts may not be independent. Scope rests mainly on the product owner's decisions. The most consequential untested belief for Key flows is A01.
- Coverage: 61 claims — 60 sourced (interview 17, data 0, document 43, product 0, benchmark 0), 0 synthetic, 1 assumed; 0 entries on the collection plan
- Synthetic hypotheses outside Coverage: 0
- Definition of Ready signed by: Damian Tarnacki (product owner), for the MVP scope filed as the backlog on 2026-11-23, and for F1's readiness for spec writing by approving this refresh on 2026-11-24; ready for: writing the revised #15 story spec for F1. F1 is not ready for implementation until that spec is approved.
- Sources: [research/interviews/wywiad-produktowy.md](research/interviews/wywiad-produktowy.md), [research/interviews/2026-11-24-treasurer-spreadsheet.md](research/interviews/2026-11-24-treasurer-spreadsheet.md), [research/decisions/](research/decisions/), [backlog.md](backlog.md), issues #15–#17, #19, #20, #22–#24 and the #15 story spec on PR #37

## Decision summary

On 2026-11-24 the product owner decided to add Key flows to this brief one flow at a time, operator flows first, starting with F1: an Operator adds a Transfer by hand (decision 11). All choices below are agreed by the product owner (decisions 11–20).

According to the product owner, the treasurer today types each payment as an amount into a spreadsheet cell for one Member and one dues year, with the transfer date in a cell comment. According to one account, the treasurer usually knows from the title and the sender whom a transfer is for (see [Key flows](#key-flows)).

F1 now lets the Operator settle the Transfer in the same flow, picking the Members by hand from a list of all Members, or save it unsettled and settle it later (decisions 12 and 15). A Transfer gains a required Sender (decision 14). A suggested best match and search in the Member picker come after the MVP (decisions 15 and 17). The product owner reopened the approved #15 story spec because, in their words, the add-only flow "is not great" (decision 13). The product owner's reason for the change is that today there is no clear list of transfers still to be settled, and cell comments make it hard to see what was already recorded (see [Key flows](#key-flows)). That supports a register of unsettled Transfers; that settling inside the add form saves effort is the product owner's judgement, not an observation. The build order is #15, #17, then #24, and #15 ships first without the settle step (decision 18).

The belief most likely to change this design is A01: that an Operator usually knows whom a Transfer is for while entering it. It rests on one account. If it is false, the settle step is mostly skipped. The Operator loses little, because the step is optional, but the project still pays for the delay to #15 and the settle work F1 pulls forward, out of a budget of about 40 hours. How the treasurer receives transfers today, one at a time or in a batch, is still unknown; the product owner chose to design for single Transfers first (decision 20). The CSV import keeps at most the Sender's name from „Dane kontrahenta”, never the address (decision 19).

Next: revise the #15 story spec for F1 (owner: product owner), using decisions 11–18 and 20. Issue #15 and [backlog.md](backlog.md) still describe the add-only spec; the product owner is the only developer for now, so nobody else will pick it up before the revision. Flows F2–F5 come in later passes of this brief.

## Sources and tags

The product brief: the single source of truth for what the MVP is. Claims carry a source tag:

- **[PB]** the original product brief. It was written in Polish; its content now lives only in this file.
- **[INT]** the product interview, [research/interviews/wywiad-produktowy.md](research/interviews/wywiad-produktowy.md). Its references give the interview's section heading.
- **[INT-2]** the product owner's account of how the treasurer records dues and of bank CSV exports, given on 2026-11-24: [research/interviews/2026-11-24-treasurer-spreadsheet.md](research/interviews/2026-11-24-treasurer-spreadsheet.md).
- **Decided (date)** a product decision by the product owner, recorded in Open decisions. Decisions from 11 on also have a record in [research/decisions/](research/decisions/).
- **[ASSUMPTION]** an unverified belief, listed in Riskiest assumptions.

When this brief and the interview disagree, the product owner decides and this file is updated.

## Terms

| Term                  | Meaning                                                                                                                                                | Polish term                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| **Member**            | A regular member of the club. Uses the Member panel only.                                                                                              | członek                     |
| **Operator**          | A board member (for example the treasurer). Is also a Member, keeps their own Member panel, and also has the Operator panel.                           | zarząd, osoba z zarządu     |
| **Organization**      | One club or association. All data belongs to exactly one Organization.                                                                                 | organizacja                 |
| **Dues year**         | The dues period: one calendar year.                                                                                                                    | okres składkowy, rok        |
| **Rate**              | The full dues amount for one dues year. It can differ between years.                                                                                   | stawka                      |
| **Transfer**          | One incoming bank transfer, entered by hand or imported as one CSV row. Has a date, an amount, a title and a Sender [Decided 2026-11-24, decision 14]. | przelew                     |
| **Sender**            | Who sent a Transfer, as the bank shows it. Required. Visible to Operators only, never logged [Decided 2026-11-24, decision 14].                        | nadawca, „Dane kontrahenta” |
| **Allocation**        | A part of one Transfer's amount assigned to one Member for one dues year. It may cover only part of that year's Rate.                                  | przypisanie                 |
| **Settlement**        | Saving the complete set of Allocations for one Transfer. A Transfer is **unsettled** until then.                                                       | rozliczenie                 |
| **Paid-through date** | The last day of the latest dues year that is fully paid with no unpaid year before it. Shown to the Member as „Składka opłacona do”.                   | „Składka opłacona do”       |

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
- Add a Transfer by hand, or import a bank CSV export, one row per Transfer. An imported Transfer is unsettled until an Operator settles it. The columns read are in decision 19. [Decided 2026-11-24, decision 19]
- When adding a Transfer by hand, the Operator can settle it in the same flow, or save it unsettled and settle it later. [Decided 2026-11-24, decision 12; see Key flows, F1]
- Browse the Transfer register, correct and delete entries, and settle Transfers.
- A Member's history updates when the Settlement is saved.

**Roles and access**

- Two roles: Member and Operator. An Operator keeps their own Member panel and gains administrative permissions.
- Permissions are checked on the server for every operation, including when an operation is called directly rather than through the UI.

**Self-hosting**

- The release includes setup instructions, the register of one fictional Organization, and demo accounts.

## Key flows

Flows are added one at a time, operator flows first (decision 11). Steps refer to the rules in [Confirmed dues rules](#confirmed-dues-rules) and the decisions in [Open decisions](#open-decisions).

### Today: how the treasurer records dues

- Each Member has a row in the treasurer's spreadsheet, with a column for each dues year. For a given year the treasurer types the amount into that Member's cell and writes the transfer date in a comment on the cell. The product owner called this "not the best". [INT-2]
- The product owner does not want the product to copy this layout. [INT-2]
- The board assigns amounts according to arrangements with the payer; the title is a hint and the register decides. [INT, "Czy jeden przelew może obejmować kilka lat albo kilku członków?"]
- With the spreadsheet there is no clear list of transfers still to be settled, and cell comments are hard to maintain and to use for seeing what was already recorded or imported. [INT-2]
- The treasurer usually can tell from the transfer title and the sender whom a transfer is for. This rests on one account; how often they cannot is not known (A01). [INT-2]
- Answering a Member's question about their dues is described under [Problem today](#problem-and-audiences).

### F1. An Operator adds a Transfer by hand and can settle it in the same flow

The product owner reopened the approved #15 story spec to design this flow (decision 13). These steps are the agreed outline; screens and wording belong to the revised spec. #15 ships steps 1–3 first; steps 4–6 follow with #17 and #24 (decision 18).

1. In the Operator panel, the Operator opens the form to add a Transfer. [PB]
2. They enter the date, the amount, the title and the Sender. [Decided 2026-11-24, decision 14]
3. They either save the Transfer unsettled, to settle it later, or go on to settle it. [Decided 2026-11-24, decision 12]
4. To settle it, they pick one or more Members by hand from a list of all Members. For each Member the form proposes an Allocation for the oldest unpaid dues year (rule 4), which the Operator can change (planned in #24); they can split the amount across Members and dues years (rule 2). [Decided 2026-11-24, decision 15]
5. The Settlement can be saved only when its Allocations add up to the whole amount (rule 3), and they are saved together or not at all (rule 8). The Transfer is then settled, and the Members' histories and paid-through dates follow. [PB]
6. A Transfer saved unsettled is settled later in the separate settle flow (#17), which is not yet written here. [Decided 2026-11-24, decision 12]

If a Settlement started here is refused, the Transfer is still saved, unsettled (decision 16). The Member list has no search in the MVP (decision 17).

### Later flow ideas

Decided as work after the MVP:

- The app suggests the best match from the title and the Sender (decision 15).
- Search in the Member picker (decision 17).

A proposal by the product owner, not scheduled and not decided:

- The Operator selects several unsettled Transfers and settles them to one Member at once. A Settlement is currently defined for one Transfer (see [Terms](#terms)), so this needs its own decision.
- Flows F2–F5 (settle a Transfer, import a CSV, correct or delete a Transfer, the members list) are written in later passes (decision 11).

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

Listed as in the sources. Do not resolve them in code; they need a spec or a product decision. Decisions 1–3, 8 and 9 were answered by the product owner on 2026-11-23, and decisions 11–20 on 2026-11-24; the answers below are product decisions, not research findings.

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

**Key flows** (product owner, 2026-11-24; decisions 11–15 here, 16–20 below; records in [research/decisions/](research/decisions/))

11. **Decided (2026-11-24):** Key flows are added one at a time, operator flows first, starting with F1, adding a Transfer by hand. F1 was the agent's recommendation as the simplest flow. [d11](research/decisions/d11-key-flows-one-at-a-time.md)
12. **Decided (2026-11-24):** when adding a Transfer by hand, the Operator can settle it in the same flow. The step is optional: the Transfer can be saved unsettled and settled later. The idea is the product owner's, to need fewer clicks. Making the step optional was the agent's recommendation, because amounts follow arrangements with the payer and CSV-imported Transfers need a separate settle flow anyway. [d12](research/decisions/d12-match-while-adding-optional.md)
13. **Decided (2026-11-24):** the approved #15 story spec (PR #37, add-only) is reopened to design F1 with the settle step. The product owner's reason: "I realised that the flow is not great afterwards". The alternative, recommended by the agent, was to build #15 as approved and add the step with #17. [d13](research/decisions/d13-reopen-issue-15-spec.md)
14. **Decided (2026-11-24):** a Transfer has a required Sender, because the treasurer matches by title and sender. The agent first proposed it as optional; the product owner made it required when reviewing the draft, before this brief was written. A counterparty account number is not part of a Transfer. [d14](research/decisions/d14-transfer-sender.md)
15. **Decided (2026-11-24):** in the first version of F1 the Operator picks the Members by hand from a list of all Members. Suggesting the best match is later work, given the MVP's time budget. Agent's recommendation, narrowed by the product owner. [d15](research/decisions/d15-manual-member-selection.md)

**Settled for the revised #15 spec** (product owner, 2026-11-24)

16. When the Operator settles while adding and the Settlement is refused, is the Transfer saved unsettled, or is nothing saved? Rule 8 covers the Allocations, not the Transfer itself.
    - **Decided (2026-11-24):** the Transfer is still saved, unsettled. [d16](research/decisions/d16-transfer-saved-when-settlement-refused.md)
17. How does the Operator find a Member in a list of all Members, when the market hypothesis is up to 500 Members and search and filters are out of scope for the MVP? An answer that adds search or filtering also needs a product owner decision superseding that exclusion in [Out of scope for the MVP](#out-of-scope-for-the-mvp).
    - **Decided (2026-11-24):** the MVP picker has no search; the exclusion in [Out of scope for the MVP](#out-of-scope-for-the-mvp) stands. Search in the Member picker comes after the MVP. [d17](research/decisions/d17-no-search-in-member-picker.md)
18. In which order are #15, #17 and #24 built? F1 with the settle step needs the dues rules (#20) and the Settlement save (#23), and its offer of the oldest unpaid year is #24's story.
    - **Decided (2026-11-24):** #15, then #17, then #24. [d18](research/decisions/d18-build-order.md)
    - **Decided (2026-11-24):** #15 ships first without the settle step: F1 steps 1–3 come with #15, where the Transfer is saved unsettled; steps 4–6 come with #17 and #24. [d21](research/decisions/d21-issue-15-ships-without-settling.md)

**To settle in the #16 story spec** (does not block F1)

19. Which columns of a bank CSV export does the import read, including the Sender (decision 14)? The product owner gave one export's header as an example: `Data księgowania, Data operacji, Rodzaj operacji, Kwota, Waluta, Dane kontrahenta, Numer rachunku kontrahenta, Tytuł operacji`. The bank was not named. [INT-2]
    - **Decided (2026-11-24):** the import reads `Data księgowania` as the date, `Kwota` as the amount, `Waluta` as the currency, `Dane kontrahenta` as the Sender and `Tytuł operacji` as the title. [d19](research/decisions/d19-csv-columns.md)
    - `Dane kontrahenta` holds the name and sometimes an address. **Decided (2026-11-24):** the import keeps at most the name, never the address; how the name is separated from the address is for the #16 spec. [d22](research/decisions/d22-sender-name-only.md)

**About the current process** (does not block the #15 spec; informs A01)

20. How does the treasurer get transfers today: one at a time as they arrive, or in a batch from a bank statement? The 2026-11-24 account does not say. A treasurer of a real club can answer.
    - **Decided (2026-11-24):** design for Transfers entered one at a time first. This is a design choice; the fact itself stays unknown and is part of A01's test. [d20](research/decisions/d20-single-transfers-first.md)

## Riskiest assumptions

| Id  | Assumption                                                                                                         | Importance | Evidence today                                                                                                                                                                                                                                                                                          | If false                                                                                                                                                                                                                                                           | Smallest test                                                                                                                                                                                                                                                                                | Owner   | By when | Result                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------- | ------------------------------------------------------------------ |
| A01 | When entering a Transfer, an Operator usually knows which Members it is for. [ASSUMPTION] Product owner's account. | medium     | One account that the treasurer usually can tell from the title and the sender whom a transfer is for [INT-2]; it covers the Members, not the dues years or amounts. Dues years follow rule 4, and amounts follow arrangements with the payer [INT]; how often that needs a question first is not known. | The settle step in F1 is mostly skipped, and decision 12's fewer clicks do not happen. The Operator loses little because the step is optional, but the delay to #15 and the settle work pulled forward into F1 (decision 13) are spent from the MVP's time budget. | Ask a treasurer of a real club to go through one month of bank transfers and mark which they could assign to Members without checking anything, and how those transfers reached them (question 20). Observable result: which transfers they could assign, and why the others needed a check. | unknown | unknown | untested; the product owner chose to proceed (decisions 12 and 13) |

## Definition of Ready addendum (own)

Problems and Target group rest on the original brief and one interview with the project initiator; the 2026-11-24 account adds how the treasurer records dues today. No real users have been observed. For F1, decisions 11–20 are confirmed, including the answers to questions 16–18. #15 ships first without the settle step (decision 18). The brief is ready for writing that spec, not for implementing F1. A01 is untested. The other MVP stories keep the readiness they were filed with on 2026-11-23.
