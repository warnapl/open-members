# D12 — When adding a Transfer by hand, the Operator can settle it in the same flow; the step is optional

- Date, owner: 2026-11-24, Damian Tarnacki (product owner).
- Context and the options weighed: the owner proposed matching a Transfer as a sub-step of adding it, so the Operator needs fewer clicks. The agent asked whether the step should be optional, recommending yes because the interview says amounts are assigned according to arrangements with the payer (which may need a question first) and CSV-imported Transfers start unsettled, so a separate settle path must exist anyway. The tradeoff named: two ways into a Settlement.
- Decision and why: the owner's idea, with the agent's recommendation that it be optional accepted ("yes could be optional"). Rule 3 still applies: a Settlement covers the whole Transfer amount, so the step is done in full or skipped.
- Consequences, and what would make us revisit it: "fewer clicks" is a design goal, not a measurement. Revisit if Operators rarely know the match at entry time (brief assumption A01).
- Related idea, not decided: the owner also suggested selecting several Transfers to match to one Member; recorded as a later flow idea.
- Status: active
