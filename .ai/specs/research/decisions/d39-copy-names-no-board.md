# D39 — Copy does not assume the Organization has a board

- Date, owner: 2026-11-27, Damian Tarnacki (product owner).
- Context and the options weighed: Member-facing sentences named the board as the actor, for example „Przelew pojawi się tutaj, gdy zarząd go rozliczy” and „Skontaktuj się z zarządem”. The agent recommended dropping the actor rather than naming another role, at the cost of not telling a Member whom to contact. The product owner accepted it ("dropping the actor in sentences is fine") and asked for all copy that might name the board to be updated.
- Decision and why: Polish copy addressed to Members names no actor, for example „Przelew pojawi się tutaj po rozliczeniu” and „Skontaktuj się ze swoją organizacją”. English prose in docs and code comments says Operator (or Operators), not board. Test fixture names such as the surname „Zarząd” change with them.
- Consequences, and what would make us revisit it: Members are not told who settles their Transfers or whom to ask. Revisit if Organizations want to name their own contact, which would need a setting.
- Status: active
