# D29 — An Allocation never exceeds what is still due for its dues year; the excess moves to the following years

- Date, owner: 2026-11-25, Damian Tarnacki (product owner).
- Context and the options weighed: while confirming the F1 discovery prototype, the agent asked how the settle form should treat an amount above what is still due for the chosen year, and recommended refusing it with a message. The owner answered instead: "it could be split across many years when allocating". In the brief refresh the same day the agent asked whether to record this as a business rule enforced by the core or only as the settle form's behaviour, and recommended the rule; the owner chose "Business rule".
- Decision and why: adopt rule R09. An Allocation covers at most what is still due for its dues year. When the Operator enters more, the settle form keeps that year at its due amount and moves the excess to the following years, oldest first (R05). The core and the Settlement save refuse an Allocation above a year's due amount, so a year is never overpaid.
- Consequences, and what would make us revisit it: #20 and #23 build the limit into the dues rules and the Settlement save; #17 and #24 build the form's split. Simulated in the F1 prototype as assumption P10. Revisit if Operators need to record an overpayment for a single year.
- Status: active
