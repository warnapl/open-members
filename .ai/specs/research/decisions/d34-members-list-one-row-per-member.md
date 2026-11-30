# D34 — The members list has one row per Member with the paid years as text, not a grid of years

- Date, owner: 2026-11-25, Damian Tarnacki (product owner).
- Context and the options weighed: while confirming the F5 discovery prototype the agent offered one row per Member with the years as text (recommended) or a grid with a column per dues year. The grid is easier to scan for one year but resembles the spreadsheet the owner does not want copied [INT-2]. The owner accepted the recommendation.
- Decision and why: one row per Member; paid years shown as text, such as a range „2021–2025”.
- Consequences, and what would make us revisit it: answering "has this Member paid for this year?" means reading where the range ends. Simulated in the F5 prototype as assumption M06. Revisit if Operators find the current year hard to check.
- Status: active; its text-only clause is superseded by [D51](d51-member-dues-views.md) (2026-11-29).
