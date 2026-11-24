# D22 — The CSV import keeps at most the Sender's name, never the address

- Date, owner: 2026-11-24, Damian Tarnacki (product owner). Recorded in the brief under decision 19.
- Context and the options weighed: the bank export's `Dane kontrahenta` holds the name and sometimes an address (D19).
- Decision and why: "we don't want to import address, at most just the name". Keeps personal data to what matching needs.
- Consequences, and what would make us revisit it: how the name is separated from the address is for the #16 spec.
- Status: active
