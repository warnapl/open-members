# Interview — product owner, 2026-11-24

Account given in the `om-discover --refresh` session on Key flows. The product owner described how the treasurer records dues today. Whether this is first-hand practice or a description of another board member's work, and in how many Organizations, was not stated.

- Recent situation or task the person described: recording a Member's dues in the spreadsheet.
- What they did, step by step:
  - Each Member has a row; the sheet has a column for each dues year.
  - For a given year the treasurer types the amount into that Member's cell.
  - The transfer date is written in a comment on that cell.
- What worked, what did not, and any consequences they described: described as "not the best"; no specific consequence was given.
- How the treasurer knows whom a transfer is for (answer later in the same session): they usually can tell the matching straight away from the transfer title and the sender.
  - quote: "they usually can tell straight away the matching from transfer title and transfer sender to who we can apply, the app could suggest the best match"
- Bank CSV exports (answer later in the same session): a bank's CSV export usually has more columns than date, amount and title. The bank and the export it came from were not named.
  - quote: "csv export usually contains more columns, for instance Data księgowania,Data operacji,Rodzaj operacji,Kwota,Waluta,Dane kontrahenta,Numer rachunku kontrahenta,Tytuł operacji"
- Why the spreadsheet falls short (answer later in the same session, when asked what supports redesigning F1): there is no clear list of transfers still to be settled, and cell comments are not maintainable or easy to work with for seeing what was already imported.
  - quote: "there is not clear list of transfers to settle on yet, cell comments are not maintainable or easy to work with if we want to see what was imported already or not"
- Other approaches they tried and how those worked: not discussed.
- The outcome they were trying to achieve and what happened: not discussed.
- Verbatim quotes worth keeping (mark each as quote):
  - quote: "member's row has columns for given years, for specific year treasurer puts the amount in, and transfer date is recorded in the comment for this cell - not the best and we don't need to replicate this at all"
- What they explicitly did not care about: replicating this spreadsheet layout in the product.
- Interviewer's own remarks (kept separate from what was said): the account does not say where the treasurer reads the transfer from (bank statement, notification), when they do it, or whether they know the Member and year at that moment. The sheet records amounts per Member and year, not the transfer itself, so a transfer split between Members appears only as separate cell entries.

## Later answers, second refresh session on Key flows (2026-11-24)

- What a bank CSV export contains: asked whether the quoted export also lists outgoing payments, the product owner answered that an import will contain all kinds of transfers. Which bank, and whether outgoing payments are among them, was not said.
  - quote: "import will contain all sort of transfers, operator needs to select which ones to transfer"
- A transfer nobody can match: asked about the last time the treasurer could not tell whom a transfer was for, the product owner answered with how it should be handled, not with a case.
  - quote: "it stays pending until it's resolved outside of the system"
- Interviewer's own remarks: no specific instance was described, so neither answer shows how often this happens. The second answer is recorded as decision D25.
