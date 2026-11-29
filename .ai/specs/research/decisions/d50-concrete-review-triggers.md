# D50 — "After the MVP" review conditions become concrete triggers

- Date, owner: 2026-11-29, Damian Tarnacki (product owner).
- Context and the options weighed: D15, D17, D24 and N01–N04 were to be reviewed "after the MVP", and Q04–Q07 were marked not blocking until after the MVP. With the MVP closed (D48), every one of them would be flagged as due in every review. The agent proposed a trigger for each; the product owner confirmed the list.
- Decision and why: D15, D17 and D24 are reviewed when #87's spec is approved (#87 asks its spec to decide D15 and D17 and to keep D24). N01 when Q06 is decided. N02 before the first real Organization uses the app; search in the Member picker goes with #87 (D17). N03 when a real Organization's dues do not fit a calendar year. N04 when Q07 is decided. Q05 blocks a real member register (N02). Q06 and Q07 stay open and not blocking. D43 and the MVP's time budget of about 40 hours are historical. Q04 is closed by ADR-0003, which already requires a CLA before the first external pull request.
- Consequences, and what would make us revisit it: none of these decisions changes; only when each is looked at again. Revisit a trigger if the work it names is dropped.
- Status: active
