# D54 — The Member picker on the settle screen is searchable

- Date, owner: 2026-11-30, Damian Tarnacki (product owner).
- Context: D17 kept the Member picker without search in the MVP and moved search to after it; D50 set its review for when #87's spec is approved. The owner approved Q8 of the [#87 spec](../../2026-11-30-settlement-suggest-and-next.md).
- Decision: the settle screen's Member picker and its „Zmień członka” selector are searchable, and choosing a Member adds them at once. The queue that moves to the next unsettled Transfer works only on Transfers already waiting, so D20 (entry one Transfer at a time) stands; this settles Q20 for #87. D24 is kept.
- Consequences: supersedes D17 and N02's picker-search clause. Search, filters and export elsewhere (the members list, the register) stay excluded by N02.
- Status: active.
