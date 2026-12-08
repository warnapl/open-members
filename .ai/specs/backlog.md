# Backlogs

The local record of backlogs filed by `om-backlog`. GitHub is the live authority; this file keeps each source's id-to-issue map and retired ids. The Epic and Blocked by columns copy the GitHub links: Epic is the parent issue (the epic for a story, the story for a task), and Blocked by lists the issues it is blocked by.

## .ai/specs/product-brief.md

Backlog source: .ai/specs/product-brief.md
Last filed: 2026-12-07 (#120–#136 filed for D55–D64: club-setup, members-register, member-sign-in; #10 parked list refreshed). Before: 2026-11-27 (#66–#70 filed for D37–D44; #5–#10, #24 and #25 updated to the brief's 2026-11-27 refresh, #6 retitled)

| Id                                             | Type  | Issue | Title                                                                                    | Epic | Blocked by    | Adopted | Retired aliases |
| ---------------------------------------------- | ----- | ----- | ---------------------------------------------------------------------------------------- | ---- | ------------- | ------- | --------------- |
| access                                         | epic  | #5    | Members and Operators sign in and see only what their role allows                        | —    | —             | no      | —               |
| access/sign-in                                 | story | #11   | A Member signs in and lands in their own panel                                           | #5   | —             | no      | —               |
| access/sign-in/org-membership-schema           | task  | #12   | Store Organization, member profile and a role per Organization                           | #11  | —             | no      | —               |
| access/operator-only                           | story | #13   | Only Operators can use the Operator panel, enforced on the server                        | #5   | #11           | no      | —               |
| access/landing                                 | story | #68   | `/` only redirects, and each person lands on the panel of their highest role             | #5   | #66           | no      | —               |
| access/operator-without-membership             | story | #69   | An Operator who is not a Member uses only „Zaplecze”                                     | #5   | #68           | no      | —               |
| access/operator-without-membership/role-schema | task  | #70   | Store an Organization role without a member profile                                      | #69  | —             | no      | —               |
| member-panel                                   | epic  | #6    | A Member checks their own dues without asking anyone                                     | —    | —             | no      | —               |
| member-panel/card                              | story | #21   | A Member's home shows their card                                                         | #6   | #11, #20      | no      | —               |
| member-panel/details                           | story | #14   | A Member sees their own details, read only                                               | #6   | #11           | no      | —               |
| member-panel/transfer-history                  | story | #18   | A Member sees only their own share of each Transfer                                      | #6   | #17           | no      | —               |
| member-panel/neutral-wording                   | story | #67   | Members read copy that does not assume a board                                           | #6   | #66           | no      | —               |
| operator-panel                                 | epic  | #7    | Operators keep the members list and the Transfer register                                | —    | —             | no      | —               |
| operator-panel/members-list                    | story | #22   | An Operator sees each Member's paid dues years                                           | #7   | #13, #20      | no      | —               |
| operator-panel/add-transfer                    | story | #15   | An Operator adds a Transfer by hand                                                      | #7   | #13           | no      | —               |
| operator-panel/import-csv                      | story | #16   | An Operator imports a bank CSV export and selects the rows to import                     | #7   | #15           | no      | —               |
| operator-panel/edit-transfer                   | story | #19   | An Operator corrects or deletes a Transfer                                               | #7   | #17           | no      | —               |
| operator-panel/backoffice                      | story | #66   | Operators find their panel as „Zaplecze” at /backoffice                                  | #7   | —             | no      | —               |
| settlement                                     | epic  | #8    | Operators settle Transfers and Members' paid-through dates follow                        | —    | —             | no      | —               |
| settlement/settle-transfer                     | story | #17   | An Operator splits a Transfer across Members and dues years                              | #8   | #15           | no      | —               |
| settlement/settle-transfer/dues-ledger         | task  | #20   | Dues rules and paid-through date in the core                                             | #17  | —             | no      | —               |
| settlement/settle-transfer/atomic-save         | task  | #23   | Store Allocations and save a Settlement in one transaction                               | #17  | —             | no      | —               |
| settlement/oldest-year-first                   | story | #24   | While settling, the Operator is offered the oldest unpaid year first                     | #8   | #17           | no      | —               |
| demo                                           | epic  | #9    | Anyone can self-host Open Members and run the Klub Gumowej Kaczki demo                   | —    | —             | no      | —               |
| demo/self-host                                 | story | #25   | Someone self-hosts the app and runs the demo end to end                                  | #9   | #18, #17, #69 | no      | —               |
| club-setup                                     | epic  | #120  | A club sets up its own install and keeps its name and Rates                              | —    | —             | no      | —               |
| club-setup/first-install                       | story | #123  | Someone sets up a fresh install from the command line and signs in as its first Operator | #120 | —             | no      | —               |
| club-setup/reset-password                      | story | #124  | Someone resets an account's password from the command line, without email                | #120 | —             | no      | —               |
| club-setup/organization-name                   | story | #125  | An Operator renames the Organization in the Backoffice                                   | #120 | —             | no      | —               |
| club-setup/organization-name/named-actions     | task  | #133  | Operator actions are authorized by named actions                                         | #125 | —             | no      | —               |
| club-setup/rates                               | story | #126  | An Operator keeps the Rates per month, and Members' dues follow the change               | #120 | #125          | no      | —               |
| club-setup/rates/dues-rule                     | task  | #134  | R07 and R10 in the core dues ledger                                                      | #126 | —             | no      | —               |
| members-register                               | epic  | #121  | Operators keep the club's members register in the app                                    | —    | —             | no      | —               |
| members-register/add-edit                      | story | #127  | An Operator adds and edits a Member by hand                                              | #121 | #125          | no      | —               |
| members-register/add-edit/profile-schema       | task  | #135  | Store „Członek od” and an optional unique email on the member profile                    | #127 | —             | no      | —               |
| members-register/delete                        | story | #128  | An Operator deletes a Member added by mistake                                            | #121 | #127          | no      | —               |
| members-register/search                        | story | #129  | An Operator finds a Member by name or number in the members list                         | #121 | #125          | no      | —               |
| members-register/import                        | story | #130  | An Operator imports the club's register from the CSV template                            | #121 | #127          | no      | —               |
| members-register/import/migration-guide        | task  | #136  | A "moving from a spreadsheet" guide in the docs                                          | #130 | —             | no      | —               |
| member-sign-in                                 | epic  | #122  | Members of a migrated club can sign in                                                   | —    | —             | no      | —               |
| member-sign-in/first-password                  | story | #131  | An Operator gives a Member a sign-in with a first password to hand over                  | #122 | #127          | no      | —               |
| member-sign-in/operator-reset                  | story | #132  | An Operator sets a new password for a Member who forgot theirs                           | #122 | #131          | no      | —               |
| later                                          | epic  | #10   | Parked work, not yet planned                                                             | —    | —             | no      | —               |
