# D44 — In the demo, Ola is an Operator and not a Member

- Date, owner: 2026-11-27, Damian Tarnacki (product owner).
- Context and the options weighed: the demo seed's only Operator, Ola, is also a Member, so the demo never shows D37. The agent suggested adding a separate demo account for an Operator who is not a Member, such as an external accountant. The product owner chose instead: "drop member role for Ola, keep it to operator".
- Decision and why: in the demo seed, Ola holds the Operator role only. She has no membership number, card or dues, and does not appear in the members list or the Member picker.
- Consequences, and what would make us revisit it: D44 needs D37 built first. The agent notes that the seed's settled Transfer that gives Ola a card paid through 31.12.2025 (member card spec, demo seed) has to change, and that the demo then shows the Member panel only through Members such as Ewa and Kuba. No demo account is then both an Operator and a Member, so the demo no longer shows an Operator who lands on `/backoffice` and keeps their own card (D37, D41).
- Status: active
