# D49 — After 0.1.0: a shared layout, then a faster settle flow, on the demo club

- Date, owner: 2026-11-29, Damian Tarnacki (product owner).
- Context and the options weighed: with the MVP closed (D48), the brief's business goal was met and the next direction was open. The agent named three directions from the material: (a) a pilot with one real Organization (Q06), which needs Operators to create accounts and member profiles in the app (N02); (b) a shared Member and Operator layout (#86), then a suggestion-first settle flow (#87), checked on the demo club; (c) testing A01 with a real club's treasurer before writing #87's spec. The agent recommended (c), because #87 redesigns the flow A01 is about, and #87's problem rests on the product owner's report of too many dropdowns.
- Decision and why: (b), the product owner's choice. #86 comes first and #87 follows it, as both issues already state. No real Organization uses the app yet. There is no fixed scope for the next release: the maintainer releases when there is enough to ship (ADR-0005).
- Consequences, and what would make us revisit it: A01 stays untested while #87 is specified and built. A pilot and account provisioning are not planned now. Revisit when #87's spec is approved, or when a real Organization is to use the app.
- Status: superseded by [D55](d55-real-club-milestone-after-0-2-0.md) (2026-12-07).
