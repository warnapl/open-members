# D32 — On import nothing is pre-selected; „Zaznacz wszystkie” selects every offered row

- Date, owner: 2026-11-25, Damian Tarnacki (product owner).
- Context and the options weighed: while confirming the F3 discovery prototype the agent offered: (a) nothing ticked (recommended, as the safest against importing donations or duplicates); (b) nothing ticked, plus a control that selects every offered row; (c) offered rows without a match mark start ticked. The owner chose (b).
- Decision and why: (b). When an export is loaded no row is selected. „Zaznacz wszystkie” selects every offered row, including rows marked as matching an existing Transfer (D28) and rows that are not dues (D26).
- Consequences, and what would make us revisit it: the Operator decides row by row or starts from all; a duplicate or non-dues row imported by mistake is deleted in F4. Simulated in the F3 prototype as assumption S10.
- Status: active
