# D35 — The members list is paged; the page size is set during implementation

- Date, owner: 2026-11-25, Damian Tarnacki (product owner).
- Context and the options weighed: with up to 500 Members and no search (N02, D17), the agent offered one long page (recommended, so the browser's own find works) or 50 per page like the Transfer register. The owner answered: "allow for pagination, don't define hard limit now but during the implementation".
- Decision and why: the list is paged. The page size is not decided in the brief or by discovery; it is set in the #22 spec or its implementation.
- Consequences, and what would make us revisit it: the browser's own find covers only the current page. The F5 prototype uses 50 as a placeholder (assumption M07).
- Status: active
