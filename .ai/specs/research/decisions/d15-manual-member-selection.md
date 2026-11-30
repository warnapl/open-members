# D15 — In the first version of F1 the Operator picks the Members by hand from a list of all Members; a suggested match is later work

- Date, owner: 2026-11-24, Damian Tarnacki (product owner).
- Context and the options weighed: the owner suggested the app could propose the best match. The agent noted that suggesting a Member means matching names against the register, which is new logic, while the brief's budget is about 40 hours for the whole MVP. It recommended manual selection in the first version, with the form filling in the amount and the oldest unpaid year (rule 4, story #24), and the suggestion as later work; the cost is more typing per Transfer. The alternative was building the suggestion into F1 now.
- Decision and why: accepted, with the owner's wording "cut scope to manual selection of all members from the list".
- Consequences, and what would make us revisit it: how an Operator finds a Member in a list of 200–300 Members without search (out of scope for the MVP) is a question for the revised #15 spec.
- Status: superseded by [D53](d53-suggested-member-matching.md) (2026-11-30).
