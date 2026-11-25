# D30 — The import does not offer rows that cannot become Transfers; it states how many were left out, per reason

- Date, owner: 2026-11-25, Damian Tarnacki (product owner).
- Context and the options weighed: the brief left to the #16 spec how rows that cannot become Transfers (outgoing payments, rows breaking a Transfer rule) are shown, and whether a selected row that breaks a rule refuses the import. While confirming the F3 discovery prototype the agent offered: (a) visible but not selectable, with the reason (recommended); (b) hidden, with a count per reason; (c) selectable and refused on import. The owner chose (b).
- Decision and why: (b). Rows that cannot become Transfers under the Transfer rules (a positive amount, no date after today, a title and a Sender of 1–140 characters) or under D31 are not offered for selection; the preview states how many were left out and why. A selected row can therefore never break a rule.
- Consequences, and what would make us revisit it: answers two of the brief's #16 open points. The Operator sees how many rows were left out, not which ones. Simulated in the F3 prototype as assumption S09. Revisit if Operators need to see which rows were left out, for example a refund.
- Status: active
