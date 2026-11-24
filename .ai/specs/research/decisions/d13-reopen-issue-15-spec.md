# D13 — Reopen the approved #15 story spec to design F1 with the matching step

- Date, owner: 2026-11-24, Damian Tarnacki (product owner).
- Context and the options weighed: the #15 spec (PR #37, revision 3 approved 2026-11-24) is add-only; after saving the Operator stays on an empty form (its Q6). The agent recommended building #15 as approved and adding the matching step when #17 is built, at the cost of reworking the post-save step. The alternative was to reopen the spec now and design the whole flow, delaying a story that was ready to implement.
- Decision and why: reopen, against the agent's recommendation. The owner: "I realised that the flow is not great afterwards".
- Consequences, and what would make us revisit it: #15 implementation waits for a revised spec. F1 with matching depends on the dues rules (#20) and the Settlement save (#23), so the order of #15 and #17 must be settled in the revised spec.
- Status: active
