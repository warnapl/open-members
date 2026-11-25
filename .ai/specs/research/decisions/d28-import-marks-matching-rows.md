# D28 — The import marks rows that match an existing Transfer, as a hint only

- Date, owner: 2026-11-24, Damian Tarnacki (product owner).
- Context and the options weighed: decision 2 (2026-11-23) ruled out automatic duplicate detection, because two real Transfers can share a date, amount and title. With row selection (D27), nothing would show which rows of an export were imported before, yet the owner gave seeing "what was imported already or not" as a reason the spreadsheet falls short. Options: (a) keep decision 2; (b) mark rows that match an existing Transfer on date, amount, title and Sender, as a hint only. The agent recommended (b): it addresses the stated difficulty, and because the Operator still decides, two real transfers that match are not lost. Cost: more #16 work within the MVP's budget of about 40 hours.
- Decision and why: (b), owner's words "b hint only sounds good".
- Consequences, and what would make us revisit it: nothing is skipped or merged automatically; the Operator selects rows and deletes any duplicate by hand. Supersedes decision 2. How the mark looks and how values are compared (for example the Sender's name only, D22) are for the #16 spec. Revisit if marks are often wrong in real exports.
- Status: active; supersedes decision 2.
