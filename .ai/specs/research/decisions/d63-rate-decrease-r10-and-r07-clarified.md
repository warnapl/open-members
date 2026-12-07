# D63 — Adopt R10 for Rate decreases, and clarify R07 for a year paid at two Rates

- Date, owner: 2026-12-07, Damian Tarnacki (product owner).
- Context: D58 lets Operators change Rates, with R07 implemented. R07 covers increases only, so the brief left two questions open (Q29):
  - what a decrease does;
  - what "fully paid at the old Rate" means when one year's Allocations stored different Rates.

  The #117 spec (PR #119, written by `om-auto-write-spec`) answered both as its Q2 and Q3. The spec records the product owner's confirmation on 2026-12-07, and the product owner confirmed it again in the brief refresh the same day.

- Decision:
  - **R10:** a year whose Allocations reach a new, lower Rate counts as fully paid. Nothing is refunded or moved. A partly paid year that is still below the new Rate owes the new Rate minus what was allocated.
  - **R07, clarified:** a year counts as fully paid when its Allocations reach the Rate stored on its most recently saved Allocation, or its current Rate. Of two Allocations saved at the same instant, the higher stored Rate counts.
  - A year paid only because the Rate fell owes again if the Rate rises before any top-up. R07 protects a year paid in full by its Allocations, not by a decrease.
- Consequences, and what would make us revisit it: a Member who overpaid for a year after a decrease gets nothing back. Revisit if Operators need to refund or move the difference.
- Status: active.
