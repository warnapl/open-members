# Open Members product brief

- Date: 2026-11-24 (refresh; first written 2026-11-23)
- Mode: own (no users yet; the existing code and approved specs constrain the work but do not show demand); Owner: Damian Tarnacki (product owner); Pass: full
- Evidence basis: the original product brief [PB], one product interview with the project initiator [INT], and the product owner's account of the treasurer's spreadsheet given on 2026-11-24, with answers from a second pass the same day [INT-2]. Whether the initiator and the product owner are the same person, and whether the 2026-11-24 account is first hand, is not recorded, so the two accounts may not be independent. Scope and the flows rest mainly on the product owner's decisions; no unmatched-transfer case and no real bank export have been examined. The most consequential untested belief for Key flows is A01.
- Coverage: 113 claims — 112 sourced (interview 24, data 0, document 86, product 2, benchmark 0), 0 synthetic, 1 assumed; 0 entries on the collection plan
- Synthetic hypotheses outside Coverage: 0
- Definition of Ready signed by: Damian Tarnacki (product owner), for the MVP scope filed as the backlog on 2026-11-23, for F1's readiness for spec writing on 2026-11-24 (the #15 spec has since been approved), and for F2–F5 by approving the writing of this second pass, including the move to the standard layout, on 2026-11-24; ready for: writing the #17 story spec for F2. The F3–F5 outlines inform the #16, #19 and #22 specs; issue #16's text must first be updated to D19, D22, D27 and D28.
- Sources: [research/interviews/wywiad-produktowy.md](research/interviews/wywiad-produktowy.md), [research/interviews/2026-11-24-treasurer-spreadsheet.md](research/interviews/2026-11-24-treasurer-spreadsheet.md), [research/decisions/](research/decisions/), [backlog.md](backlog.md), issues #15–#17, #19, #20, #22–#24 and the approved #15 story spec ([2026-11-24-operator-panel-add-transfer.md](2026-11-24-operator-panel-add-transfer.md))

## Decision summary

On 2026-11-24 the product owner added Key flows to this brief, operator flows first. F1, adding a Transfer by hand, came first (D11). A second pass the same day adds F2, settling a Transfer, in full, and short outlines of F3 (CSV import), F4 (correct or delete) and F5 (the members list) (D23). In the same pass the brief moved to the standard layout, with ids D, R, N, Q and A; decision N in older specs and issues is D{N} here. All choices below are the product owner's.

According to the product owner, the treasurer today types each payment as an amount into a spreadsheet cell for one Member and one dues year, with the transfer date in a cell comment. There is no clear list of transfers still to be settled, and cell comments make it hard to see what was already imported (see [Key flows](#key-flows)). The register of unsettled Transfers answers the first difficulty; the import's hint (D28) addresses the second, for Transfers still in the register. Both rest on one account, given by the product owner.

F1 lets the Operator settle a Transfer while adding it, picking the Members by hand, or save it unsettled (D12–D15). A Transfer has a required Sender (D14). #15 ships first without the settle step; the build order is #15, #17, then #24 (D18, D21). The #15 story spec is approved (revision 4) and already leaves room for F2's entry points.

F2 is how every unsettled Transfer is settled: from the register, one Transfer at a time, picking Members by hand from a list of all Members, with the oldest unpaid year offered (D15, D17, D24). A Transfer nobody can match stays unsettled until it is resolved outside the app; the app has no notes or reminders for it (D25). A Transfer that is not dues is deleted, so the register holds dues Transfers only (D26). Settling several Transfers at once and a suggested best match come after the MVP (D15, D24).

F3 changes #16: according to the product owner, a bank export holds all kinds of transfers, so the Operator selects the rows to import (D27). Rows matching an existing Transfer are marked as a hint; nothing is skipped automatically (D28). F4 and F5 follow decisions already made.

The belief most likely to change this design is still A01: that an Operator usually knows whom a Transfer is for. It rests on one account, and no case of an unmatched transfer was described. If it is false, F1's settle step is mostly skipped and more Transfers wait in the register, to be resolved outside the app (D25). How the treasurer receives transfers today, one at a time or in a batch, is still unknown (D20).

Next: write the #17 story spec for F2 (owner: product owner). Issue #16 still says every CSV row becomes a Transfer; its text needs updating to D19, D22, D27 and D28 before its spec. Issues #19 and #22 keep their acceptance criteria; their specs take the F4 and F5 outlines and the open points listed there.

## Sources and tags

The product brief: the single source of truth for what the MVP is. Claims carry a source tag:

- **[PB]** the original product brief. It was written in Polish; its content now lives only in this file.
- **[INT]** the product interview, [research/interviews/wywiad-produktowy.md](research/interviews/wywiad-produktowy.md). Its references give the interview's section heading.
- **[INT-2]** the product owner's account of how the treasurer records dues and of bank CSV exports, given on 2026-11-24: [research/interviews/2026-11-24-treasurer-spreadsheet.md](research/interviews/2026-11-24-treasurer-spreadsheet.md).
- **Decided (date), D{nn}** a product decision by the product owner, in [Decisions](#decisions). D11 onwards also have a record in [research/decisions/](research/decisions/).
- **[#n]** a GitHub issue: the acceptance criteria of a filed story.
- **[#15 spec]** the approved #15 story spec: what was specified, not what users need.
- **[ASSUMPTION]** an unverified belief, listed in [Riskiest assumptions](#riskiest-assumptions).

When this brief and the interview disagree, the product owner decides and this file is updated. Rules from the original brief keep their numbers: rule N is R0N.

The Coverage count in the header was redone on 2026-11-24 after the move to the standard layout, one claim per tagged line. It is not comparable with the earlier count of 61, and it counts tagged lines, not independent evidence.

## Vision

Polish clubs and associations keep their member register and settle dues in one place, and a Member checks their own paid-through date without asking the board. This is the intended direction, not a demonstrated benefit. [PB]

<a id="problem-and-audiences"></a>

## Target group and stakeholders

- Customer (pays): nobody in the MVP. It is an open-source application that anyone can self-host. Who pays for the later SaaS is not decided. [PB]
- User (uses): the **Operator**, a board member such as the treasurer, who records and settles Transfers; and the **Member**, who checks their own dues. [PB]
- Stakeholders: the board of an Organization, which today answers Members' questions about dues. [INT, "Jak działa to dziś"]
- Decider for scope decisions: Damian Tarnacki, product owner.

**Audience.** Polish clubs and associations where the board or treasurer handles members and dues with limited administrative capacity. The market hypothesis is Organizations of 20–500 members. [PB]

**Users in the MVP.**

- **Member:** sees only their own data: own card, own paid-through date, own Transfer history. A Member cannot see other Members or the members list. [PB]
- **Operator:** everything a Member can do for themselves, plus the Operator panel: the members list, Transfers and Settlement. [INT, "Jakie uprawnienia ma osoba z zarządu?"]

## Problems, with evidence

- A Member has no self-service view of their dues. They search their bank history for transfers or ask a board member. [INT, "Jak działa to dziś"]
- The board member then searches a large Excel sheet holding all Members and recorded dues. With about 10 people this is fine; with 200–300 people the questions take real board time, especially during renewals. [INT, "Jak działa to dziś"]
- In the treasurer's spreadsheet there is no clear list of transfers still to be settled, and cell comments make it hard to see what was already imported. [INT-2]
- These accounts come from the project's initiator and product owner. No Member or treasurer of another club has been interviewed.

## Product and how it stands out

- What it is: two browser panels, one for Members and one for Operators, on a core package with the shared membership and dues rules (see [Scope](#scope)). [PB]
- **MVP:** a working open-source application for one Organization that anyone can self-host. The core is licensed **AGPLv3**. [PB]
- **North Star:** a maintained SaaS where many Organizations use the same core, each with separate data and permissions. SaaS comes after the MVP. [PB]
- What makes it different: no comparison has been made. Benchmarks are deferred; they do not affect the next decision, which is writing the #17 spec.

| reference | what it does well | where it falls short for our users | checked on | link |
| --------- | ----------------- | ---------------------------------- | ---------- | ---- |

## Goals and success criteria

- Business goal: a working, self-hostable MVP for one Organization, with the Klub Gumowej Kaczki demo (see [Demo scenario](#demo-scenario)). [PB]
- Time budget: about 40 hours for specification, implementation, work with agents, verification and the demo. [INT, "Ile czasu przewidziano na projekt?"]
- User outcome: a Member sees their own paid-through date and Transfer history without asking the board, and an Operator records Transfers and allocates them to the right Members and dues years. [PB]
- Primary metric, baseline today, threshold, date: none set. No baseline has been measured; a metric does not change the next decision.
- What must not get worse: permissions are checked on the server for every operation, and no Organization's data reaches another Organization (see [Core and the future SaaS](#core-and-the-future-saas)). [PB]

## Scope

<a id="mvp-scope"></a>

### Now: two browser panels [PB]

**Member panel**

- After sign-in the Member sees their own virtual card and their own Transfer history. [PB]
- The card shows first name, last name, membership number and the paid-through date („Składka opłacona do”). [PB]
- The interview also lists email and gives the membership number format `#0000`. [INT, "Co członek ma widzieć po zalogowaniu?"]
- The Member panel has three parts. [Decided 2026-11-23, D08 and D09]
  - **Home:** a summary in the form of the card: membership number `#0000`, first name, last name and the paid-through date.
  - **Details:** read-only fields: email, first name, last name. Email is not shown on the card.
  - **Transfer history:** the Member's own Transfers.
- The profile is read-only. [PB]
- For a Transfer shared with others, the Member sees only the amount allocated to their own dues. [PB]

**Operator panel**

- A simple members list showing each Member's paid dues years. Only Operators can view it. [PB]
- Add a Transfer by hand, or import a bank CSV export. An imported Transfer is unsettled until an Operator settles it. The columns read are in D19. [Decided 2026-11-24, D19]
- On import, the Operator selects which rows of the export become Transfers; rows not selected are not saved. Rows matching an existing Transfer are marked as a hint. [Decided 2026-11-24, D27 and D28; see Key flows, F3]
- When adding a Transfer by hand, the Operator can settle it in the same flow, or save it unsettled and settle it later. [Decided 2026-11-24, D12; see Key flows, F1]
- Browse the Transfer register, correct and delete entries, and settle Transfers. [PB]
- A Settlement covers one Transfer. [Decided 2026-11-24, D24]
- A Member's history updates when the Settlement is saved. [PB]

**Roles and access**

- Two roles: Member and Operator. An Operator keeps their own Member panel and gains administrative permissions. [PB]
- Permissions are checked on the server for every operation, including when an operation is called directly rather than through the UI. [PB]

**Self-hosting**

- The release includes setup instructions, the register of one fictional Organization, and demo accounts. [PB]

### Later

- SaaS for many Organizations (the North Star). [PB]
- Bank details for paying and an arrears balance view, as candidates for later Member panel versions. [PB]
- Setting the Rate in the app, for example in an onboarding wizard on first run (D01).
- A configurable membership number format (Q05).
- The app suggests the best match from the title and the Sender (D15).
- Search in the Member picker (D17).
- Settling several unsettled Transfers to one Member at once. This needs its own definition of a Settlement (D24).

### Not doing

See [Non-goals](#non-goals).

## Domain glossary

<a id="terms"></a>

| Term                  | Meaning                                                                                                                              | Polish term                 | Owned by                                   | Visible to                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- | ------------------------------------------ | ------------------------------------------------------------------- |
| **Member**            | A regular member of the club. Uses the Member panel only.                                                                            | członek                     | the Organization's register                | the Member themselves; Operators                                    |
| **Operator**          | A board member (for example the treasurer). Is also a Member, keeps their own Member panel, and also has the Operator panel.         | zarząd, osoba z zarządu     | the Organization (a role per Organization) | —                                                                   |
| **Organization**      | One club or association. All data belongs to exactly one Organization.                                                               | organizacja                 | the deployment's configuration (MVP: one)  | —                                                                   |
| **Dues year**         | The dues period: one calendar year.                                                                                                  | okres składkowy, rok        | the core (R01)                             | Members (own); Operators                                            |
| **Rate**              | The full dues amount for one dues year. It can differ between years.                                                                 | stawka                      | the Organization's configuration (D01)     | not specified                                                       |
| **Transfer**          | One incoming bank transfer, entered by hand or imported as one CSV row. Has a date, an amount, a title and a Sender (D14).           | przelew                     | Operators                                  | Operators; a Member sees only their own share                       |
| **Sender**            | Who sent a Transfer, as the bank shows it. Required. An import keeps only the name, never an address (D14, D22).                     | nadawca, „Dane kontrahenta” | Operators                                  | Operators only; never logged (D14)                                  |
| **Allocation**        | A part of one Transfer's amount assigned to one Member for one dues year. It may cover only part of that year's Rate.                | przypisanie                 | Operators, through a Settlement            | Operators; the Member it is for                                     |
| **Settlement**        | Saving the complete set of Allocations for one Transfer (D24). A Transfer is **unsettled** until then.                               | rozliczenie                 | Operators                                  | Operators                                                           |
| **Paid-through date** | The last day of the latest dues year that is fully paid with no unpaid year before it. Shown to the Member as „Składka opłacona do”. | „Składka opłacona do”       | the core, derived from Allocations (R06)   | the Member (own); Operators see paid dues years in the members list |

Use these terms as written. Do not use "payment", "assignment" or "paid until" for these concepts. The engineering standards and code use `operator` for the Operator role (aligned by the sign-in story, #11). They still use "paid until" for the paid-through date; aligning that is separate work.

## Key flows

Operator flows come first (D11). F1 was written on its own; F2 is written in full and F3–F5 as outlines in one later pass (D23). Outlines list the steps already decided and the points their story specs must settle. Steps refer to [Business rules](#business-rules) and [Decisions](#decisions).

### Today: how the treasurer records dues

- Each Member has a row in the treasurer's spreadsheet, with a column for each dues year. For a given year the treasurer types the amount into that Member's cell and writes the transfer date in a comment on the cell. The product owner called this "not the best". [INT-2]
- The product owner does not want the product to copy this layout. [INT-2]
- The board assigns amounts according to arrangements with the payer; the title is a hint and the register decides. [INT, "Czy jeden przelew może obejmować kilka lat albo kilku członków?"]
- The treasurer usually can tell from the transfer title and the sender whom a transfer is for. This rests on one account; how often they cannot is not known (A01). [INT-2]
- According to the product owner, a bank CSV export holds all kinds of transfers. Whether that includes outgoing payments was not said. [INT-2]
- Answering a Member's question about their dues is described under [Problems, with evidence](#problems-with-evidence).

### F1. An Operator adds a Transfer by hand and can settle it in the same flow

The product owner reopened the approved #15 story spec to design this flow (D13). These steps are the agreed outline; screens and wording are in the #15 spec. #15 ships steps 1–3 first; steps 4–6 follow with #17 and #24 (D18, D21).

1. In the Operator panel, the Operator opens the form to add a Transfer. [PB]
2. They enter the date, the amount, the title and the Sender. [Decided 2026-11-24, D14]
3. They either save the Transfer unsettled, to settle it later, or go on to settle it. [Decided 2026-11-24, D12]
4. To settle it, they pick one or more Members by hand from a list of all Members. For each Member the form proposes an Allocation for the oldest unpaid dues year (R04), which the Operator can change (planned in #24); they can split the amount across Members and dues years (R02). [Decided 2026-11-24, D15]
5. The Settlement can be saved only when its Allocations add up to the whole amount (R03), and they are saved together or not at all (R08). The Transfer is then settled, and the Members' histories and paid-through dates follow. [PB]
6. A Transfer saved unsettled is settled later in F2. [Decided 2026-11-24, D12]

If a Settlement started here is refused, the Transfer is still saved, unsettled (D16). The Member list has no search in the MVP (D17).

### F2. An Operator settles an unsettled Transfer

Story #17, with the oldest unpaid year offered by #24. F1's steps 4–5 are this flow, reached from the add form through „Zapisz i rozlicz” ([#15 spec](2026-11-24-operator-panel-add-transfer.md), Q14 and "Room for #17").

1. The Transfer register shows how many Transfers are unsettled, above the table. The Operator opens „Rozlicz” on an unsettled row, or arrives from the add form through „Zapisz i rozlicz”. [#15 spec, Q14 and Q16]
2. They pick one or more Members by hand from a list of all Members, with no search. [Decided 2026-11-24, D15 and D17]
3. For each Member the form proposes an Allocation for the oldest unpaid dues year (R04), and the following years for an advance payment (R05). The Operator can change the Member or the year. [#24]
4. They can split the amount across Members and dues years (R02). One Allocation may cover only part of a year's Rate, and the year then stays unpaid (R03, R06). [PB]
5. The Settlement can be saved only when its Allocations add up to the whole amount (R03), and they are saved together or not at all (R08). The Transfer is then settled, the unsettled count drops, and the Members' histories and paid-through dates follow. [#17; #15 spec, Q16]
6. If saving is refused, nothing is saved and the Transfer stays unsettled. [#17]

When the flow does not end in a Settlement:

- **Nobody can tell whom it is for:** the Transfer stays unsettled until it is resolved outside the app. The app has no notes, reminders or "waiting" status for it. [Decided 2026-11-24, D25]
- **It is not dues** (a donation, another fee, a payment sent by mistake): the Operator deletes it in F4, so the register and its count hold dues Transfers only. [Decided 2026-11-24, D26]
- **It was settled wrongly:** a settled Transfer cannot be corrected. The Operator deletes it in F4, enters it again and settles it anew. [Decided 2026-11-23, D03]

A Settlement covers one Transfer (D24). For the #17 spec: where the Operator lands after saving, and whether the settle screen shows the Transfer's title and Sender, which the treasurer matches by (D14); the second is the agent's proposal.

### F3. An Operator imports a bank CSV export (outline)

Story #16.

1. The Operator uploads a CSV export from the bank. The import reads the date, amount, currency, Sender and title (D19), and keeps only the Sender's name, never an address (D22).
2. The export holds all kinds of transfers. The Operator selects the rows to import; rows not selected are not saved. [Decided 2026-11-24, D27]
3. A row that matches an existing Transfer on date, amount, title and Sender is marked as a hint. Nothing is skipped or merged automatically; a duplicate that gets through is deleted in F4. [Decided 2026-11-24, D28]
4. Each selected row becomes an unsettled Transfer under the same rules as one added by hand: a positive amount, no date after today, a title and a Sender. [#15 spec, Q8 and Q15]
5. Imported Transfers are settled in F2.

For the #16 spec: how rows that cannot become Transfers (outgoing payments, or rows breaking a rule) are shown; whether a selected row that breaks a rule refuses the import or only that row; what happens to a row whose currency differs from the Organization's; how the match mark compares values, given that only the Sender's name is kept (D22); and that a row whose Transfer was deleted in F4 (a duplicate, or not dues under D26) shows up unmarked when the export is imported again.

### F4. An Operator corrects or deletes a Transfer (outline)

Story #19.

1. From the register, the Operator corrects an unsettled Transfer under the same rules as adding one, or deletes it (D03).
2. A settled Transfer can only be deleted. Its Allocations go with it, and each affected Member's paid-through date is recomputed; a reopened dues year is due at its own year's Rate (D03).
3. Deleting is also how a duplicate import (D28) or a Transfer that is not dues (D26) leaves the register.
4. A correction or deletion is saved in full or not at all. [#19]

For the #19 spec: what the Operator is told before deleting a settled Transfer, which changes Members' paid-through dates.

### F5. An Operator checks the members list (outline)

Story #22.

1. The Operator opens the members list: every Member of the Organization with their fully paid dues years. A partly paid year is not shown as paid (R06). [#22]
2. The list has no search, filter or export (N02).

For the #22 spec: whether a partly paid year is shown at all, and how.

## Business rules

<a id="confirmed-dues-rules"></a>

From the original brief [PB], with the interview's worked examples [INT, "Jak organizacja rozlicza składki"]. Every rule is owned by the product owner; a change needs a superseding row approved by them. No review date is set for any rule.

| Id  | Rule                                                                                                                                                                                                                                                                                                                                          | Applies to               | Source                                                     | Status | Review by | Required path to change                       | Owner           | Supersedes |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ---------------------------------------------------------- | ------ | --------- | --------------------------------------------- | --------------- | ---------- |
| R01 | **Dues year.** The dues period is a calendar year. The Rate can change between years.                                                                                                                                                                                                                                                         | dues years, Rates        | [PB]                                                       | active | unknown   | superseding row approved by the product owner | Damian Tarnacki | none       |
| R02 | **Split Transfers.** An Operator can split one Transfer across several Members and several dues years, as agreed with the payer (for example the payer and their partner). The Transfer title is only a hint; the member register decides.                                                                                                    | Settlement               | [PB]                                                       | active | unknown   | superseding row approved by the product owner | Damian Tarnacki | none       |
| R03 | **Whole-amount Settlement.** A Settlement allocates the Transfer's entire amount. No part of a Transfer can be left for later. A single Allocation may still cover only part of a dues year's Rate.                                                                                                                                           | Settlement               | [INT, "Czy można zostawić część przelewu do wyjaśnienia?"] | active | unknown   | superseding row approved by the product owner | Damian Tarnacki | none       |
| R04 | **Oldest unpaid year first.** For someone who is still a Member, money first covers the oldest unpaid dues year. Example: paid through the end of 2025, skips 2026, pays one year in January 2027: that payment covers 2026.                                                                                                                  | Settlement, #24          | [PB]                                                       | active | unknown   | superseding row approved by the product owner | Damian Tarnacki | none       |
| R05 | **Paying ahead.** Advance payments cover the following years, starting after the paid-through date.                                                                                                                                                                                                                                           | Settlement, #24          | [PB]                                                       | active | unknown   | superseding row approved by the product owner | Damian Tarnacki | none       |
| R06 | **No partial extension.** Several Transfers can cover one dues year, including a top-up of an earlier partial payment. The paid-through date moves to the end of a year only when that year's full Rate is allocated. There is no half-year extension, because physical membership cards are issued for a full year and cannot be taken back. | paid-through date        | [PB]                                                       | active | unknown   | superseding row approved by the product owner | Damian Tarnacki | none       |
| R07 | **Rate increases.** A dues year fully paid before a Rate increase stays paid. A partly paid year is settled at the new Rate, counting earlier Allocations. Example: 60 zł paid at a Rate of 100 zł, Rate rises to 120 zł, 60 zł remains due.                                                                                                  | Rates, paid-through date | [PB]                                                       | active | unknown   | superseding row approved by the product owner | Damian Tarnacki | none       |
| R08 | **Atomic Settlement.** All Allocations of a Settlement are saved together or not at all, so an error never leaves a Transfer partly settled.                                                                                                                                                                                                  | Settlement               | [PB]                                                       | active | unknown   | superseding row approved by the product owner | Damian Tarnacki | none       |

**Baseline Rate** for the demo: 10 zł per month, so 120 zł per year. [INT, "Czy można zostawić część przelewu do wyjaśnienia?"]

## Core and the future SaaS

From the original brief [PB].

- **Domain logic in the core package.** Dues and Settlement rules are shared by the self-hosted release and the SaaS. UI, sign-in, database and deployment use that logic through explicit module boundaries. [PB]
- **Organization context from the start.** Every read and write of member data, Rates, Transfers and Allocations happens in an Organization context. The application sets that context and checks permissions. The MVP uses one configured Organization; the SaaS can resolve many behind the same boundary. [PB]
- **Account separate from membership.** An account is for sign-in. A member profile is participation in one Organization. Roles apply per Organization. Later, one account may have different roles in several Organizations. [PB]
- **Explicit period and Settlement.** The model stores the dues year and Rate, and separately records each Transfer and its Allocations to Members and dues years. This keeps history and allows other periods and payment sources later. [PB]

**Acceptance check for the core:** the Settlement rules run without the panels, the sign-in provider or a SaaS deployment. When the model holds more than one Organization, saving a Settlement rejects an Allocation to a Member of another Organization. [PB]

The tech stack, database and isolation mechanism, sign-in method and self-hosting distribution are decided in the technical specification, not here. [PB] (Since decided: see [docs/adr](../../docs/adr).)

## Non-goals

<a id="out-of-scope-for-the-mvp"></a>

From the original brief [PB]. Do not build these in the MVP.

| Id  | We are not building                                                                                                                                                                                                                       | Why                                                                                | Owner           | Status | Review by     | Required path to change                       | Source                                      | Supersedes |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------- | ------ | ------------- | --------------------------------------------- | ------------------------------------------- | ---------- |
| N01 | SaaS hosting and multi-Organization operation, central sign-in, managed backups, terms of service and documents for Organizations.                                                                                                        | SaaS comes after the MVP.                                                          | Damian Tarnacki | active | after the MVP | superseding row approved by the product owner | [PB]                                        | none       |
| N02 | A real member register and real accounts, editing contact details, search, filters and register export.                                                                                                                                   | Kept out of the MVP. D17 confirmed that the Member picker has no search either.    | Damian Tarnacki | active | after the MVP | superseding row approved by the product owner | [PB]                                        | none       |
| N03 | Dues periods other than a calendar year, a pro-rated first payment, and handling resignations and removals. The interview describes today's pro-rated first dues, for example an application on 18 September pays for September–December. | Kept out of the MVP.                                                               | Damian Tarnacki | active | after the MVP | superseding row approved by the product owner | [PB]; [INT, "Jaki okres obejmuje składka?"] | none       |
| N04 | Payment gateways, automatic bank statement processing, voting and general meetings, events and tickets, physical cards and a native app.                                                                                                  | Kept out of the MVP. The CSV import (F3) is manual: the Operator selects the rows. | Damian Tarnacki | active | after the MVP | superseding row approved by the product owner | [PB]                                        | none       |

## Decisions

<a id="open-decisions"></a>

Product decisions, not research findings. Ids 4–7 are open questions (Q04–Q07). D01–D10 were made on 2026-11-23; D11 onwards on 2026-11-24 and have records in [research/decisions/](research/decisions/). Every decision is owned by Damian Tarnacki (product owner); a change needs a superseding row approved by the product owner.

| Id  | Date       | Decision                                                                                                                                                                                                                                                                                                                                           | Why                                                                                                                                                                                                                                     | Owner           | Status                    | Review by                                                  | Required path to change                       | Source                                                                  | Supersedes    |
| --- | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------------------------- | ---------------------------------------------------------- | --------------------------------------------- | ----------------------------------------------------------------------- | ------------- |
| D01 | 2026-11-23 | For the MVP the Rate is hard-coded in the Organization's configuration and applies to every dues year, so no year is without a Rate. There is no Rate management screen. Setting the Rate in the app is later work.                                                                                                                                | Answers Q01: how Rates are set for future years, and a Transfer for a year without a Rate.                                                                                                                                              | Damian Tarnacki | active                    | when Rate management is planned                            | superseding row approved by the product owner | Decided 2026-11-23; question from [PB]                                  | none          |
| D02 | 2026-11-23 | No automatic duplicate detection in the MVP. Every imported row becomes a new unsettled Transfer; the Operator finds duplicates and deletes them by hand.                                                                                                                                                                                          | Answers Q02: how a duplicate is told apart from two real Transfers with the same date, amount and title.                                                                                                                                | Damian Tarnacki | superseded by D27 and D28 | —                                                          | superseding row approved by the product owner | Decided 2026-11-23; question from [PB]                                  | none          |
| D03 | 2026-11-23 | A reopened dues year (after a Transfer is corrected or deleted) is due at the Rate of the year in which it was due; the MVP assumes constant Rates and covers the happy path only. A settled Transfer cannot be corrected, only deleted; the Operator then enters it again and settles it anew. An unsettled Transfer can be corrected or deleted. | Answers Q03: which Rate applies when a paid year needs a top-up again.                                                                                                                                                                  | Damian Tarnacki | active                    | unknown                                                    | superseding row approved by the product owner | Decided 2026-11-23; question from [PB]                                  | none          |
| D08 | 2026-11-23 | The Member panel shows the Member's email, on the read-only Details page, not on the card.                                                                                                                                                                                                                                                         | Answers Q08: [INT] lists email; [PB] does not.                                                                                                                                                                                          | Damian Tarnacki | active                    | unknown                                                    | superseding row approved by the product owner | Decided 2026-11-23                                                      | none          |
| D09 | 2026-11-23 | The membership number format is fixed as `#0000` for the MVP.                                                                                                                                                                                                                                                                                      | Answers Q09. A configurable format stays open (Q05).                                                                                                                                                                                    | Damian Tarnacki | active                    | when Q05 is decided                                        | superseding row approved by the product owner | Decided 2026-11-23                                                      | none          |
| D10 | 2026-11-23 | Backlog epics and stories are refined through `om-auto-fix-issue`'s feature route, which writes the approved story spec required by engineering standard 7 before implementation.                                                                                                                                                                  | Process.                                                                                                                                                                                                                                | Damian Tarnacki | active                    | unknown                                                    | superseding row approved by the product owner | Decided 2026-11-23                                                      | none          |
| D11 | 2026-11-24 | Key flows are added one at a time, operator flows first, starting with F1, adding a Transfer by hand.                                                                                                                                                                                                                                              | F1 was the agent's recommendation as the simplest flow.                                                                                                                                                                                 | Damian Tarnacki | superseded by D23         | —                                                          | superseding row approved by the product owner | [d11](research/decisions/d11-key-flows-one-at-a-time.md)                | none          |
| D12 | 2026-11-24 | When adding a Transfer by hand, the Operator can settle it in the same flow. The step is optional: the Transfer can be saved unsettled and settled later.                                                                                                                                                                                          | The idea is the product owner's, to need fewer clicks. Making the step optional was the agent's recommendation, because amounts follow arrangements with the payer and CSV-imported Transfers need a separate settle flow anyway.       | Damian Tarnacki | active                    | when A01 is tested                                         | superseding row approved by the product owner | [d12](research/decisions/d12-match-while-adding-optional.md)            | none          |
| D13 | 2026-11-24 | The approved #15 story spec (PR #37, add-only) is reopened to design F1 with the settle step.                                                                                                                                                                                                                                                      | The product owner's words: "I realised that the flow is not great afterwards". The alternative, recommended by the agent, was to build #15 as approved and add the step with #17.                                                       | Damian Tarnacki | active                    | done: #15 spec revision 4 approved                         | superseding row approved by the product owner | [d13](research/decisions/d13-reopen-issue-15-spec.md)                   | none          |
| D14 | 2026-11-24 | A Transfer has a required Sender. A counterparty account number is not part of a Transfer.                                                                                                                                                                                                                                                         | The treasurer matches by title and sender. The agent first proposed it as optional; the product owner made it required.                                                                                                                 | Damian Tarnacki | active                    | unknown                                                    | superseding row approved by the product owner | [d14](research/decisions/d14-transfer-sender.md)                        | none          |
| D15 | 2026-11-24 | In the first version of F1 the Operator picks the Members by hand from a list of all Members. Suggesting the best match is later work.                                                                                                                                                                                                             | The MVP's time budget. Agent's recommendation, narrowed by the product owner.                                                                                                                                                           | Damian Tarnacki | active                    | after the MVP                                              | superseding row approved by the product owner | [d15](research/decisions/d15-manual-member-selection.md)                | none          |
| D16 | 2026-11-24 | When the Operator settles while adding and the Settlement is refused, the Transfer is still saved, unsettled.                                                                                                                                                                                                                                      | Answers Q16. R08 covers the Allocations, not the Transfer itself.                                                                                                                                                                       | Damian Tarnacki | active                    | unknown                                                    | superseding row approved by the product owner | [d16](research/decisions/d16-transfer-saved-when-settlement-refused.md) | none          |
| D17 | 2026-11-24 | The MVP Member picker has no search; N02 stands. Search in the Member picker comes after the MVP.                                                                                                                                                                                                                                                  | Answers Q17: finding a Member in a list of up to 500, with search out of scope.                                                                                                                                                         | Damian Tarnacki | active                    | after the MVP                                              | superseding row approved by the product owner | [d17](research/decisions/d17-no-search-in-member-picker.md)             | none          |
| D18 | 2026-11-24 | The build order is #15, then #17, then #24.                                                                                                                                                                                                                                                                                                        | Answers Q18. F1's settle step needs the dues rules (#20) and the Settlement save (#23), and its offer of the oldest unpaid year is #24's story.                                                                                         | Damian Tarnacki | active                    | unknown                                                    | superseding row approved by the product owner | [d18](research/decisions/d18-build-order.md)                            | none          |
| D19 | 2026-11-24 | The CSV import reads `Data księgowania` as the date, `Kwota` as the amount, `Waluta` as the currency, `Dane kontrahenta` as the Sender and `Tytuł operacji` as the title.                                                                                                                                                                          | Answers Q19. The product owner gave one export's header as an example: `Data księgowania, Data operacji, Rodzaj operacji, Kwota, Waluta, Dane kontrahenta, Numer rachunku kontrahenta, Tytuł operacji`. The bank was not named. [INT-2] | Damian Tarnacki | active                    | when an export from another bank is used                   | superseding row approved by the product owner | [d19](research/decisions/d19-csv-columns.md)                            | none          |
| D20 | 2026-11-24 | Design for Transfers entered one at a time first.                                                                                                                                                                                                                                                                                                  | Answers Q20 as a design choice; how the treasurer gets transfers today stays unknown and is part of A01's test.                                                                                                                         | Damian Tarnacki | active                    | when A01 is tested                                         | superseding row approved by the product owner | [d20](research/decisions/d20-single-transfers-first.md)                 | none          |
| D21 | 2026-11-24 | #15 ships first without the settle step: F1 steps 1–3 come with #15, where the Transfer is saved unsettled; steps 4–6 come with #17 and #24.                                                                                                                                                                                                       | Follows the build order (D18).                                                                                                                                                                                                          | Damian Tarnacki | active                    | unknown                                                    | superseding row approved by the product owner | [d21](research/decisions/d21-issue-15-ships-without-settling.md)        | none          |
| D22 | 2026-11-24 | The import keeps at most the Sender's name from `Dane kontrahenta`, never the address. How the name is separated from the address is for the #16 spec.                                                                                                                                                                                             | `Dane kontrahenta` holds the name and sometimes an address.                                                                                                                                                                             | Damian Tarnacki | active                    | unknown                                                    | superseding row approved by the product owner | [d22](research/decisions/d22-sender-name-only.md)                       | none          |
| D23 | 2026-11-24 | F2 is written in full and F3–F5 as short outlines in one pass. Operator flows still come first.                                                                                                                                                                                                                                                    | Agent's recommendation: most F3–F5 steps were already decided, and their story specs close the remaining gaps. The alternative was F2 only.                                                                                             | Damian Tarnacki | active                    | unknown                                                    | superseding row approved by the product owner | [d23](research/decisions/d23-remaining-operator-flows-in-one-pass.md)   | D11           |
| D24 | 2026-11-24 | In the MVP a Settlement covers one Transfer. Settling several Transfers to one Member at once, the product owner's earlier idea, comes after the MVP.                                                                                                                                                                                              | Agent's recommendation: nothing yet shows how often several transfers come from one payer, and the change would add work to #17 within the budget.                                                                                      | Damian Tarnacki | active                    | after the MVP                                              | superseding row approved by the product owner | [d24](research/decisions/d24-one-transfer-per-settlement-in-mvp.md)     | none          |
| D25 | 2026-11-24 | A Transfer nobody can match stays unsettled in the register until it is resolved outside the app; the app has no notes, reminders or "waiting" status for it.                                                                                                                                                                                      | The product owner's answer when asked about the last unmatched transfer. It describes the intended handling, not an observed case.                                                                                                      | Damian Tarnacki | active                    | if unsettled Transfers pile up, or Operators ask for notes | superseding row approved by the product owner | [d25](research/decisions/d25-unmatched-transfer-stays-unsettled.md)     | none          |
| D26 | 2026-11-24 | A Transfer that is not dues is deleted (F4), so the register holds dues Transfers only.                                                                                                                                                                                                                                                            | Agent's recommendation; the alternatives were leaving it unsettled for good or a new "not dues" status. The app keeps no trace of it; the bank does.                                                                                    | Damian Tarnacki | active                    | if Organizations need non-dues income in the app           | superseding row approved by the product owner | [d26](research/decisions/d26-non-dues-transfer-is-deleted.md)           | none          |
| D27 | 2026-11-24 | On CSV import the Operator selects which rows are imported; rows not selected are not saved.                                                                                                                                                                                                                                                       | A bank export holds all kinds of transfers [INT-2]. The product owner's decision; the reading "select which to import" was confirmed by them.                                                                                           | Damian Tarnacki | active                    | unknown                                                    | superseding row approved by the product owner | [d27](research/decisions/d27-operator-selects-rows-to-import.md)        | D02 (in part) |
| D28 | 2026-11-24 | The import marks rows that match an existing Transfer on date, amount, title and Sender, as a hint only. Nothing is skipped or merged automatically; the Operator selects rows and deletes any duplicate by hand.                                                                                                                                  | Answers Q28. The product owner gave seeing what was already imported as a reason the spreadsheet falls short [INT-2]; a hint keeps two real matching Transfers. Agent's recommendation; the cost is more #16 work.                      | Damian Tarnacki | active                    | if marks are often wrong in real exports                   | superseding row approved by the product owner | [d28](research/decisions/d28-import-marks-matching-rows.md)             | D02           |

## Riskiest assumptions

| Id  | Assumption                                                                                                         | Importance | Evidence today                                                                                                                                                                                                                                                                                                                                                                                                   | If false                                                                                                                                                                                                                                                                                                                                                                   | Smallest test                                                                                                                                                                                                                                                                                                                               | Owner   | By when | Result                                                  |
| --- | ------------------------------------------------------------------------------------------------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------- | ------------------------------------------------------- |
| A01 | When entering a Transfer, an Operator usually knows which Members it is for. [ASSUMPTION] Product owner's account. | medium     | One account that the treasurer usually can tell from the title and the sender whom a transfer is for [INT-2]; it covers the Members, not the dues years or amounts. Dues years follow R04, and amounts follow arrangements with the payer [INT]; how often that needs a question first is not known. Asked for the last unmatched transfer, the product owner described the intended handling, not a case (D25). | The settle step in F1 is mostly skipped, and D12's fewer clicks do not happen. The Operator loses little because the step is optional, but the delay to #15 and the settle work pulled forward into F1 (D13) are spent from the MVP's time budget. More Transfers wait in the register, to be resolved outside the app (D25), and choosing rows in F3 takes more checking. | Ask a treasurer of a real club to go through one month of bank transfers and mark which they could assign to Members without checking anything, and how those transfers reached them (Q20); if they use a bank export, which of its rows are dues. Observable result: which transfers they could assign, and why the others needed a check. | unknown | unknown | untested; the product owner chose to proceed (D12, D13) |

## Kill criteria

None set. The product owner has not named a result that would stop or revise the MVP. A01's test is the nearest check: it shows whether F1's settle step (D12) earns its cost. This gap does not block writing the #17 spec.

## Hypotheses to test

None. No synthetic walkthrough has been run.

## Demo scenario

From [INT, "Jaki przykład pasuje do prezentacji?"] and [PB].

- **Organization:** the fictional Klub Gumowej Kaczki (Rubber Duck Club), chosen to be easy to picture and to raise a smile. Demo data and a ready list of demo Members are enough. [INT, "Jaki przykład pasuje do prezentacji?"]
- **Main scene:** one Transfer of 240 zł is split into two Allocations of 120 zł, one for Ewa and one for Kuba. Both get a full year's dues, so the demo needs no explanation of top-ups. [INT, "Jaki przykład pasuje do prezentacji?"]
- After Settlement, Ewa and Kuba each see only their own 120 zł in their Transfer history. [PB]

## Open questions

Questions 1–3 and 4–7 come from the original brief [PB]; 8 and 9 from differences between [PB] and [INT]. Closed questions keep their id and point to the decision that answered them.

| Id  | Question                                                                                                                                | Blocking                        | Who can answer             | Status                              |
| --- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | -------------------------- | ----------------------------------- |
| Q01 | How are Rates set for future years, and how is a Transfer handled for a dues year whose Rate is not set yet?                            | —                               | product owner              | closed: D01                         |
| Q02 | How is re-importing a CSV file handled, and how is a duplicate told apart from two real Transfers with the same date, amount and title? | —                               | product owner              | closed: D02, D28                    |
| Q03 | Which Rate applies after a Transfer is corrected or deleted and a previously paid dues year needs a top-up again?                       | —                               | product owner              | closed: D03                         |
| Q04 | Whether, and on what terms, to introduce a contributor licence agreement (CLA) and dual licensing.                                      | no; not needed for the MVP      | product owner              | open                                |
| Q05 | Which extra fields a real member register needs, and whether Organizations can set their own membership number format.                  | no; the MVP fixes `#0000` (D09) | product owner              | open                                |
| Q06 | When, and with how many Organizations, to run a pilot, and whether to pilot the self-hosted release first or go straight to SaaS.       | no; after the MVP               | product owner              | open                                |
| Q07 | Which services and features will set the SaaS apart beyond managed hosting.                                                             | no; after the MVP               | product owner              | open                                |
| Q08 | Does the Member panel show the Member's email?                                                                                          | —                               | product owner              | closed: D08                         |
| Q09 | Is the `#0000` membership number format fixed for the MVP?                                                                              | —                               | product owner              | closed: D09                         |
| Q16 | When a Settlement started while adding is refused, is the Transfer saved unsettled, or is nothing saved?                                | —                               | product owner              | closed: D16                         |
| Q17 | How does the Operator find a Member in a list of all Members, with up to 500 Members and no search?                                     | —                               | product owner              | closed: D17                         |
| Q18 | In which order are #15, #17 and #24 built?                                                                                              | —                               | product owner              | closed: D18, D21                    |
| Q19 | Which columns of a bank CSV export does the import read, including the Sender?                                                          | —                               | product owner              | closed: D19, D22                    |
| Q20 | How does the treasurer get transfers today: one at a time as they arrive, or in a batch from a bank statement?                          | no; informs A01                 | a treasurer of a real club | open as a fact; designed for by D20 |
| Q28 | With row selection, does the import show which rows were imported before, or does D02 stand?                                            | —                               | product owner              | closed: D28                         |

## Definition of Ready addendum (own)

Problems and Target group rest on the original brief and one interview with the project initiator; the 2026-11-24 account adds how the treasurer records dues today. No real users have been observed. For F1, D11–D22 are confirmed and the #15 spec is approved. For F2, D23–D26 are confirmed; the brief is ready for writing the #17 spec, not for implementing F2. For F3, D27 and D28 are confirmed; the #16 spec can be written once issue #16's text is updated to D19, D22, D27 and D28. The F4 and F5 outlines add no new decisions; #19 and #22 keep the readiness they were filed with on 2026-11-23. A01 is untested, and the product owner chose to proceed (D12, D13).

## Collection plan

No material requests. A01's test, a treasurer of a real club going through a month of transfers, is described in Riskiest assumptions; it has no owner or date yet.
