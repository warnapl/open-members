# D23 — The remaining operator flows are added in one pass: F2 in depth, F3–F5 as short outlines

- Date, owner: 2026-11-24, Damian Tarnacki (product owner), in the second `om-discover --refresh` session on Key flows.
- Context and the options weighed: D11 added Key flows one at a time; F1 is written. The owner asked to add the other operator flows. The agent offered (a) F2 (settle a Transfer) only, keeping D11, or (b) F2 in depth plus short outlines of F3 (CSV import), F4 (correct or delete) and F5 (members list). It recommended (b): most F3–F5 steps are already decided (decisions 2, 3, 19, 22 and the issues' acceptance criteria), so they need few new questions; the cost is that the outlines leave gaps for their story specs to close.
- Decision and why: (b), owner's answer "1 b".
- Consequences, and what would make us revisit it: F3–F5 outlines in the brief name their open points for the story specs; they are not designed screen by screen here. Operator flows still come before Member flows.
- Status: active; supersedes D11's "one at a time" for this pass.
