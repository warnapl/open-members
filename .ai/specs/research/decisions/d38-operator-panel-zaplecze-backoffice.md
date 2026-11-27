# D38 — The Operator panel is „Zaplecze”, at /backoffice

- Date, owner: 2026-11-27, Damian Tarnacki (product owner).
- Context and the options weighed: the Operator panel was labelled „Panel zarządu” at `/operator`. Not every Organization has a board (zarząd), and with D37 an Operator may be someone outside the board altogether. The agent recommended „Administracja”; the other options offered were „Panel operatora” and „Panel administracyjny”. The product owner chose „Zaplecze” and the route `/backoffice`.
- Decision and why: the Operator panel's navigation label and heading are „Zaplecze”, and its pages move from `/operator` to `/backoffice`. The domain term and the code's role value stay `operator`; the database has no "board" names.
- Consequences, and what would make us revisit it: page URLs are a protected surface in BACKWARD_COMPATIBILITY.md, so every `/operator` URL keeps a redirect to its `/backoffice` counterpart. Specs, tests and docs that name „Panel zarządu” or `/operator` are updated by the story that makes the change. Revisit if Operators do not recognise „Zaplecze” as their panel.
- Status: active; its redirect clause is superseded by [D45](d45-no-redirect-from-operator.md) (2026-11-27): the old URLs are dropped without redirects.
