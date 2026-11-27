# Backlogs

The local record of backlogs filed by `om-backlog`. GitHub is the live authority; this file keeps each source's id-to-issue map and retired ids. The Epic column holds the parent issue: the epic for a story, the story for a task.

## .ai/specs/product-brief.md

Backlog source: .ai/specs/product-brief.md
Last filed: 2026-11-27 (#66–#70 filed for D37–D44; #5–#10, #24 and #25 updated to the brief's 2026-11-27 refresh, #6 retitled)

| Id                                             | Type  | Issue | Title                                                                        | Epic | Depends on    | Adopted | Retired aliases |
| ---------------------------------------------- | ----- | ----- | ---------------------------------------------------------------------------- | ---- | ------------- | ------- | --------------- |
| access                                         | epic  | #5    | Members and Operators sign in and see only what their role allows            | —    | —             | no      | —               |
| access/sign-in                                 | story | #11   | A Member signs in and lands in their own panel                               | #5   | —             | no      | —               |
| access/sign-in/org-membership-schema           | task  | #12   | Store Organization, member profile and a role per Organization               | #11  | —             | no      | —               |
| access/operator-only                           | story | #13   | Only Operators can use the Operator panel, enforced on the server            | #5   | #11           | no      | —               |
| access/landing                                 | story | #68   | `/` only redirects, and each person lands on the panel of their highest role | #5   | #66           | no      | —               |
| access/operator-without-membership             | story | #69   | An Operator who is not a Member uses only „Zaplecze”                         | #5   | #68           | no      | —               |
| access/operator-without-membership/role-schema | task  | #70   | Store an Organization role without a member profile                          | #69  | —             | no      | —               |
| member-panel                                   | epic  | #6    | A Member checks their own dues without asking anyone                         | —    | —             | no      | —               |
| member-panel/card                              | story | #21   | A Member's home shows their card                                             | #6   | #11, #20      | no      | —               |
| member-panel/details                           | story | #14   | A Member sees their own details, read only                                   | #6   | #11           | no      | —               |
| member-panel/transfer-history                  | story | #18   | A Member sees only their own share of each Transfer                          | #6   | #17           | no      | —               |
| member-panel/neutral-wording                   | story | #67   | Members read copy that does not assume a board                               | #6   | #66           | no      | —               |
| operator-panel                                 | epic  | #7    | Operators keep the members list and the Transfer register                    | —    | —             | no      | —               |
| operator-panel/members-list                    | story | #22   | An Operator sees each Member's paid dues years                               | #7   | #13, #20      | no      | —               |
| operator-panel/add-transfer                    | story | #15   | An Operator adds a Transfer by hand                                          | #7   | #13           | no      | —               |
| operator-panel/import-csv                      | story | #16   | An Operator imports a bank CSV export and selects the rows to import         | #7   | #15           | no      | —               |
| operator-panel/edit-transfer                   | story | #19   | An Operator corrects or deletes a Transfer                                   | #7   | #17           | no      | —               |
| operator-panel/backoffice                      | story | #66   | Operators find their panel as „Zaplecze” at /backoffice                      | #7   | —             | no      | —               |
| settlement                                     | epic  | #8    | Operators settle Transfers and Members' paid-through dates follow            | —    | —             | no      | —               |
| settlement/settle-transfer                     | story | #17   | An Operator splits a Transfer across Members and dues years                  | #8   | #15           | no      | —               |
| settlement/settle-transfer/dues-ledger         | task  | #20   | Dues rules and paid-through date in the core                                 | #17  | —             | no      | —               |
| settlement/settle-transfer/atomic-save         | task  | #23   | Store Allocations and save a Settlement in one transaction                   | #17  | —             | no      | —               |
| settlement/oldest-year-first                   | story | #24   | While settling, the Operator is offered the oldest unpaid year first         | #8   | #17           | no      | —               |
| demo                                           | epic  | #9    | Anyone can self-host Open Members and run the Klub Gumowej Kaczki demo       | —    | —             | no      | —               |
| demo/self-host                                 | story | #25   | Someone self-hosts the app and runs the demo end to end                      | #9   | #18, #17, #69 | no      | —               |
| later                                          | epic  | #10   | Parked work, not planned for the MVP                                         | —    | —             | no      | —               |
