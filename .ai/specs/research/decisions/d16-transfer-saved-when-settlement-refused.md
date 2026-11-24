# D16 — If a Settlement started while adding a Transfer is refused, the Transfer is still saved, unsettled

- Date, owner: 2026-11-24, Damian Tarnacki (product owner).
- Context and the options weighed: brief question 16. Rule 8 makes the Allocations all-or-nothing but says nothing about the Transfer typed in the same flow. Options: save the Transfer unsettled, or save nothing.
- Decision and why: "yes, still gets saved". The typed Transfer is not lost; it is settled later in the settle flow (#17).
- Consequences, and what would make us revisit it: the revised #15 spec defines the two writes and what the Operator sees after a refused Settlement.
- Status: active
