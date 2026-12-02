# D52 — Members and Operators have distinct workspace navigation

- Date, owner: 2026-11-29, Damian Tarnacki (product owner).
- Context: Q1 and Q4 of the #86 handoff chose separate workspaces. The owner accepted their layout and breakpoint in [specification revision 3](../../implemented/2026-11-29-application-layout.md).
- Decision: offer each workspace its own destinations and a visible workspace switch for dual-role users. Use bottom navigation for Members and a drawer for Operators below the existing Tailwind `lg` viewport breakpoint. Use horizontal Member navigation and an Operator sidebar from `lg` upward.
- Consequences: supersedes the shared-menu presentation and the single-link Operator menu in D41. The Operator-only account has Operator destinations only. D37–D41 continue to govern role and landing behavior. Revisit if dual-role Operators miss the switch.
- Status: active.
