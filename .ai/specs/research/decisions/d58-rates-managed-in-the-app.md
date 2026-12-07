# D58 — Operators manage Rates in the Backoffice („Zaplecze”), entered per month, with R07

- Date, owner: 2026-12-07, Damian Tarnacki (product owner).
- Context and the options weighed: D01 kept the Rate in configuration, with no screen. A real club sets its own Rate, and its Rate changes over time. Rates are already stored by year, and the earliest step also covers every year before it. Dues are computed, never stored, so changing a Rate changes past dues unless R07 is applied. R07 is in the brief but was not implemented. The agent offered three options for which Rates may change:
  - (a) the current and future years, with R07;
  - (b) only years with no Allocations. This fails the common case of raising next year's dues after some Members have paid ahead;
  - (c) any year, including past ones.

  A review added that a club migrating with an older Rate needs to enter its Rate history.

- Decision and why: (a), adjusted for history.
  - Operators change Rates for the current and future years, and R07 is implemented in the core.
  - A past year's Rate can be edited until a Transfer has been settled against that year. This lets a treasurer enter the club's Rate history after setup.
  - The Rate is entered per month, then stored and applied as the yearly amount. Accounting stays per calendar year (R01).
- Consequences, and what would make us revisit it: R07 covers increases only. What a decrease does, and what "fully paid at the old Rate" means for a year paid at two Rates, were open (Q29) and are settled by D63. Dues periods other than a calendar year stay later work (N03). Filed as #117 (closed), then as #126 under epic #120.
- Status: active. Supersedes D01.
