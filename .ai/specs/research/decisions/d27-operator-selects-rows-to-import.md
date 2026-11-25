# D27 — On CSV import the Operator selects which rows become Transfers

- Date, owner: 2026-11-24, Damian Tarnacki (product owner).
- Context and the options weighed: a Transfer must have a positive amount, and #16 had not decided whether a row that breaks a rule refuses the whole file or only the row. The agent asked whether the export also lists outgoing payments. The owner answered: "import will contain all sort of transfers, operator needs to select which ones to transfer". The agent read "transfer" here as "import"; the owner confirmed: "correct, operator selects which to import".
- Decision and why: the export is imported as it comes from the bank; the Operator selects the rows that become Transfers. Rows not selected are not saved.
- Consequences, and what would make us revisit it: supersedes in part brief decision 2's "every imported row becomes a new unsettled Transfer": now every selected row does. Rows matching an existing Transfer are marked as a hint (D28). #16's issue text describes the old behaviour and needs updating. How rows that cannot be Transfers (outgoing, or breaking a rule) are shown is for the #16 spec.
- Status: active
