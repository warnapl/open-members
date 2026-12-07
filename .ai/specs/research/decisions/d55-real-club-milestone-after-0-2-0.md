# D55 — After 0.2.0: make the app usable by one real club, then pilot it

- Date, owner: 2026-12-07, Damian Tarnacki (product owner).
- Context and the options weighed: D49's work (#86, #87) shipped in 0.2.0 on 2026-12-02, so the next direction was open again. In a brainstorm the agent named three directions:
  - (a) make the app usable by a real club. Today the Organization, the first Operator, the Rates and the member profiles come only from the demo seed;
  - (b) more features for the demo, such as an arrears view, settling several Transfers at once, or a join form;
  - (c) build nothing yet, and test A01 and A03 with a real treasurer first.
- Decision and why: (a), the product owner's choice. The work is split into slices that each work on their own:
  - S1: named-action permissions.
  - S2: a setup command.
  - S3: the Organization's name and Rates (S1–S3 were filed as #117, closed, then as epic #120).
  - S4: the members register (#118, closed, then epic #121).
  - S5 was filed as epic #122.
  - S5: sign-ins for Members.

  Asked whether Member sign-ins come before or after the first pilot, the product owner chose before. Asked whether the pilot also waits for the CSV import (#118, phase 2), they said yes. The product owner knows a real club for the pilot (not named here) and wants no pilot until these base features are ready. They will install and host the app themselves, as a test environment for that club, which starts with one Operator. The test environment holds test data, is hosted in the EU and has a data processing agreement.

- What the pilot must show: after the pilot the club keeps no spreadsheet (the product owner: "no more spreadsheet"). Asked whether the test environment holds the club's real data, the product owner chose test data only: the club tries the app there, and its real migration (register import, the last paid year's Transfers, dropping the spreadsheet) happens afterwards on a real install.
- Consequences, and what would make us revisit it: A01 and A03 stay untested through the pilot, which runs on test data. Restoring the club's last paid year with bank Transfers at its real migration (D61) is the first chance to test them, for Transfers matched before looking at the spreadsheet. On 2026-12-07 the product owner closed #117, #118 and the #117 spec (PR #119), which predate this decision, to file a new backlog from the refreshed brief. Revisit when S1–S5 have shipped, or if the pilot club cannot wait for them. What happens if the club keeps its spreadsheet after the pilot has not been said.
- Status: active. Supersedes [D49](d49-operator-efficiency-after-0-1-0.md).
