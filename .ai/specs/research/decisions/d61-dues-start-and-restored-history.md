# D61 — „Składki od” means "owes dues from"; history is restored with real Transfers

- Date, owner: 2026-12-07, Damian Tarnacki (product owner).
- Context and the options weighed: a migrated Member has history, for example "member since 2015, paid through 2025". Dues are computed from the dues start date and the Allocations. Entering 2015 with nothing settled would therefore show eleven unpaid years. The agent offered:
  - (a) use the dues start date as the first year the Member owes;
  - (b) an opening-balance field;
  - (c) a joined date next to the dues start date.

  The product owner chose two dates. They defined the joined date as the day the membership form is filled out, and the dues start date as the day an Operator confirms the Member. A review showed that this definition, combined with the migration use, would give one column two meanings. The product owner then pointed out that, after importing the register, past bank Transfers can be added and settled to restore history. That is also how the card gets its „Składka opłacona do” date.

- Decision and why:
  - „Członek od” is the day the membership form was filled out. It is shown only.
  - „Składki od” means "owes dues from":
    - for a new Member, the day an Operator confirms them;
    - for a migrated Member, 1 January of the earliest year whose payments the club restores, or of the first unpaid year.
  - History is restored by entering or importing past bank Transfers and settling them. There is no opening-balance field and no change to the dues ledger.
  - „Składki od” is locked in both directions once any Transfer has been settled for the Member. The fix is D03's path: delete those Transfers and settle again.
  - A Member can be deleted only when nothing has been settled for them. Deleting removes only the profile; a sign-in account and the Operator role remain (D37).
- How far back, confirmed later the same day: the pilot club's payment records go back to about 2019, as amounts per year in its spreadsheet, not as Transfers. The agent offered three options:
  - (a) restore only what the paid-through date needs;
  - (b) let the register import read the yearly amounts as historical payments;
  - (c) bring back the opening balance.

  The product owner chose (a). „Składki od” is 1 January of the last paid year, and that year's bank Transfers are imported or entered and settled. Older history stays in the spreadsheet. Asked how an Operator would add it later, given the lock on „Składki od” (Q31), the product owner answered that no historical data is added once a Member is imported.

- Consequences, and what would make us revisit it: a club needs its bank history for at least its last paid year. If it has only the spreadsheet (A04), it enters those Transfers by hand. Members see their history in the app from that year on. Revisit if restoring history proves too costly for a real club. Pro-rating, which will read the day and month, is later work (N03).
- Status: active.
