# F5 discovery prototype: the members list (revision 001)

- **Brief:** [.ai/specs/product-brief.md](../../../../specs/product-brief.md), Key flow **F5. An Operator checks the members list (outline)**, story #22
- **Story:** issue #22's acceptance criteria. The list shows every Member with their fully paid dues years, and a partly paid year is not shown as paid. A Member is refused. There is no search, filter or export.
- **Also kept:** the [member-panel-details spec](../../../../specs/implemented/2026-11-23-member-panel-details.md) (the members list shows no contact details), and the [sign-in spec](../../../../specs/implemented/2026-11-23-access-sign-in.md) (Members without an account are listed too).
- **Revision date:** 2026-11-25. **Previous revision:** none. **Related prototypes:** [F1](../../f1-add-transfer-and-settle/revision-001/README.md), [F3](../../f3-csv-import/revision-001/README.md).
- **Panel report:** none. The brief records that no synthetic walkthrough has been run, so this revision contains no `[SYNTHETIC]` suggestions.
- **Simulation boundary:** confirmed by the product owner in chat on 2026-11-25 with assumptions M01–M04 and the small/large club toggle. In the same exchange the product owner chose the partial-year display (M05), the layout (M06) and paging (M07). Confirmation approves the simulation only; every assumption below is still unverified.

This is a neutral, clickable simulation with fictitious data. It is not research evidence, it does not meet the Definition of Ready, and it is not a production design. In the agent's earlier advice, F5 did not need a prototype; the product owner asked for one.

## Actor, start and outcome

- **Actor:** an Operator, the treasurer Halina Kwak of the fictional Klub Gumowej Kaczki.
- **Start:** „Panel zarządu” → „Członkowie”.
- **Success:** the Operator sees every Member with the dues years they have fully paid, and can tell whether a given Member has paid for 2026. A partly paid year appears on its own line with the amount still due. It is never shown as paid (R06).

## Screens and states

| Screen (fragment)                                  | Content                                                                                                                                                                                                                     | Relevant states                                                                                              |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Panel zarządu (`#panel`)                           | Link „Członkowie”; Transfers listed as outside this prototype                                                                                                                                                               | —                                                                                                            |
| Członkowie (`#czlonkowie`, `#czlonkowie/strona-N`) | Table: „Nr”, „Nazwisko i imię”, „Lata składkowe” („Opłacone: 2021–2025”, and when relevant „Częściowo: 2026 (brakuje 60,00 zł)”); the pager „Poprzednia strona”, „Strona N z M”, „Następna strona”; the total „Członków: N” | small club (one page, total only); large club (240 Members, 5 pages); no Members; a page number out of range |
| Mój panel (`#moj-panel`)                           | Member panel placeholder                                                                                                                                                                                                    | Member redirected from an Operator page                                                                      |
| Nie znaleziono strony (any other fragment)         | Recovery links                                                                                                                                                                                                              | —                                                                                                            |

**Outside this prototype:** Transfers (F1–F4, in the other prototypes), any Member detail page (none is in scope, so names are not links), and contact details (not on this list).

## Rules and decisions kept

All rows are owned by Damian Tarnacki (product owner), status active. A change needs a superseding row approved by the product owner.

| Id                  | What the prototype keeps                                                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| R01                 | Dues years are calendar years.                                                                                                          |
| R04                 | Paid years are contiguous from the join year, because money covers the oldest unpaid year first.                                        |
| R06                 | A year counts as paid only when its full Rate is allocated. A partly paid year is listed apart, as „Częściowo”, never under „Opłacone”. |
| D01                 | One Rate, 120 zł, for every year. The amount still due is 120 zł minus what was allocated.                                              |
| N02                 | No search, filter, sorting options or export.                                                                                           |
| #22                 | Every Member of the Organization is listed, and a Member is refused (redirected).                                                       |
| Member-details spec | No email or other contact details.                                                                                                      |
| Sign-in spec (#11)  | Members without an account are listed like everyone else. The list does not tell them apart.                                            |

No rule, non-goal or decision was changed.

## Assumptions

Each one stays an `[ASSUMPTION]` until the #22 spec or a test settles it.

| Id  | Assumption                                                                                                                                                                                                                                                                                                                             | Why the simulation needs it                                                                                                          | How it could be checked                                                                                      |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| M01 | [ASSUMPTION] The list is sorted by last name, then first name, then number. Its columns are „Nr” (`#0000`, D09), „Nazwisko i imię” and „Lata składkowe”.                                                                                                                                                                               | The brief gives the content, not the order or the columns.                                                                           | #22 spec. Ask a treasurer how they look people up: by name or by number.                                     |
| M02 | [ASSUMPTION] Paid years appear as one range from the join year, for example „Opłacone: 2021–2025”. „Opłacone: brak” means no fully paid year.                                                                                                                                                                                          | R04 makes paid years contiguous. A range is shorter than a list of years.                                                            | #22 spec. Check that „2021–2025” is read correctly as "not 2026".                                            |
| M03 | [ASSUMPTION] There is no separate „Składka opłacona do” column and no highlighting of arrears. Unpaid years show only by their absence.                                                                                                                                                                                                | The brief asks for paid years only. Anything more would be a new concept.                                                            | #22 spec. Watch whether the Operator can answer "has X paid for 2026?" quickly.                              |
| M04 | [ASSUMPTION] The small club is the same 12 Members as the F1 prototype, now with join years. Marta Lewandowska has 60 of 120 zł for 2026, and Krzysztof Pawlak joined in 2026 and has not paid. The large club adds 228 generated, fictitious Members with varied join years, arrears and partial years. Today is fixed at 25.11.2026. | A simulation needs data. The large club tests a list without search at the brief's scale (20–500 Members).                           | Not applicable. Replace with the #25 demo seed later.                                                        |
| M05 | [ASSUMPTION] A partly paid year appears on its own line, „Częściowo: 2026 (brakuje 60,00 zł)”, below the paid years.                                                                                                                                                                                                                   | The product owner's choice in chat on 2026-11-25, answering the brief's open point for #22. It is not yet a brief decision.          | Record it as a brief decision or in the #22 spec.                                                            |
| M06 | [ASSUMPTION] Each Member is one row, with the years as text. There is no grid with a column per year.                                                                                                                                                                                                                                  | The product owner's choice in chat on 2026-11-25. The grid resembled the spreadsheet the product owner moved away from (INT-2).      | #22 spec.                                                                                                    |
| M07 | [ASSUMPTION] The list is paged. **The page size is not decided:** the prototype uses 50 only as a placeholder, and the limit is to be set during implementation. Page links go in the address (`#czlonkowie/strona-2`), so back and forward work.                                                                                      | The product owner's answer in chat on 2026-11-25: "allow for pagination, don't define hard limit now but during the implementation". | Set it in the #22 spec or the implementation. Note that the browser's own find covers only the current page. |
| M08 | [ASSUMPTION] A page number that is too high shows the last page. Page 0 or a missing number shows page 1. Anything else is „Nie znaleziono strony”. With one page, only the total is shown, as in the Transfer register (#15 spec, section 5).                                                                                         | It mirrors the Transfer register's paging rules.                                                                                     | #22 spec.                                                                                                    |
| M09 | [ASSUMPTION] A Member who opens the list lands in „Mój panel” with „Strona panelu zarządu jest dostępna tylko dla zarządu. Przekierowano do Twojego panelu.”                                                                                                                                                                           | #22 requires a refusal. The redirect to `/me` follows the #13/#15 role matrix. The notice wording is the prototype's own.            | Member panel spec.                                                                                           |
| M10 | [ASSUMPTION] The empty state reads „W organizacji nie ma jeszcze członków.”                                                                                                                                                                                                                                                            | The brief has no wording for it. Members come from the register or the demo seed, not from this screen.                              | #22 spec.                                                                                                    |

## Screen and state map

| From          | Action                                    | Expected next state                                                                                        | Rule / assumption |
| ------------- | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ----------------- |
| Panel zarządu | „Członkowie”                              | List with the focus on the heading. The small club shows 12 rows and only the total                        | M01, M08          |
| List (small)  | Read Marta and Krzysztof                  | „Opłacone: 2021–2025” / „Częściowo: 2026 (brakuje 60,00 zł)”, and „Opłacone: brak”                         | R06, M02, M05     |
| Test state    | „Duży klub”                               | Page 1 of 5: 50 rows, „Następna strona” only, „Członków: 240”                                              | M04, M07          |
| List          | „Następna strona”                         | Page 2 has both links. The heading is focused, „Strona 2 z 5.” is announced, and the title says „strona 2” | M07               |
| List          | Page 5                                    | 40 rows, „Poprzednia strona” only                                                                          | M07               |
| Any           | Browser back/forward                      | The previous and next page                                                                                 | M07               |
| Any           | `strona-99`, `strona-0`, `czlonkowie/abc` | Last page, page 1, not found                                                                               | M08               |
| Test state    | „Brak członków”                           | „W organizacji nie ma jeszcze członków.”                                                                   | M10               |
| Test state    | Member role                               | Redirect to „Mój panel” with a notice. The „Panel zarządu” link is hidden and the list cannot be reached   | #22, M09          |
| Test state    | „Resetuj symulację”                       | Back to the panel with the small club and the Operator role. „Symulacja została zresetowana.” is announced | —                 |

## Verification

**Static review: passed.** The script parses (`node --check`). The page has no external URLs, CDN, fonts, images, `fetch`, storage, cookies or `innerHTML`. Text is built from text nodes. The page has headings, a hidden table caption that includes the page number, a labelled pager `nav`, a status region, a focus outline and `lang="pl"`. All records are fictitious, and only this revision's files were written.

**Browser walk: passed.** It used `agent-browser` 0.41.1 (the cached binary, nothing installed) with Chrome on the local `file://` URL, in the isolated session `proto-f5-20261125`. The session was closed afterwards. Prettier then reformatted `index.html` and this file (whitespace only). A smoke run on the formatted page, in `proto-f5-20261125b`, repeated the partial-year line, large-club paging, the Member redirect, Reset and the 360 px check, all as expected. That session was also closed.

| Check                                             | Expected                                                                                                       | Observed    | Evidence                                                                                  |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------- |
| Entry                                             | Link „Członkowie”, focus on the heading                                                                        | As expected | [01](evidence/01-panel-zarzadu.png)                                                       |
| Small club                                        | 12 rows by last name; Marta partial; Krzysztof „brak”; total only                                              | As expected | [02](evidence/02-maly-klub.png)                                                           |
| Large club and paging                             | 5 pages of 50/50/50/50/40; correct links per page; announcement; title                                         | As expected | [03](evidence/03-duzy-klub-strona-1.png), [04](evidence/04-duzy-klub-ostatnia-strona.png) |
| Back/forward, out-of-range page, unknown fragment | Correct page; clamped; not found with recovery links                                                           | As expected | [05](evidence/05-nieznany-adres.png)                                                      |
| Empty                                             | Empty message, no table                                                                                        | As expected | [06](evidence/06-brak-czlonkow.png)                                                       |
| Member role                                       | Redirect notice; operator link hidden; a direct link to a page is refused                                      | As expected | [07](evidence/07-czlonek-przekierowany.png)                                               |
| Reset                                             | Panel, small club, Operator, announced                                                                         | As expected | —                                                                                         |
| Keyboard                                          | Tab to „Członkowie”, then Enter; Tab through the pager links, then Enter; 3 px outline on each focused control | As expected | — (focus and outline read from the DOM)                                                   |
| 360 px viewport                                   | No horizontal page scroll; the table scrolls inside its container                                              | As expected | [08](evidence/08-waska-lista.png)                                                         |

**Not checked:** a real screen reader. Announcements were read from the DOM.

**Walk observations (not findings about users):**

- In the large club, the only way to answer "has X paid for 2026?" is to page through and read where the range ends. Without search (N02, D17), finding a name on 5 pages relies on the alphabetical order.
- A range such as „2014–2026” and one such as „2014–2025” differ only in the last digit, which is what the 2026 question hinges on (M02, M03).
- The generated data includes a Member with „Opłacone: brak” and a partial 2014. That is twelve years of arrears, and it comes from the generator, not from a real case.

## Opening and resetting

Open `index.html` directly in a browser (no server, no network). Use „Resetuj symulację” in the „Stan testowy” box, or reload the page. All state lives in memory. Nothing is stored, sent or logged.
