# D40 — `/` redirects instead of showing a placeholder

- Date, owner: 2026-11-27, Damian Tarnacki (product owner).
- Context and the options weighed: `/` still shows the first placeholder: „Wersja rozwojowa”, the database status and both panels as „W przygotowaniu”, although both panels have shipped. The product owner proposed pointing `/` to sign-in, or to the person's panel when signed in, and the agent recommended it; the alternative was a short public page saying what Open Members is, mainly for visitors of the public demo. The product owner chose the redirect.
- Decision and why: `/` shows no content of its own. A signed-out visitor is sent to `/sign-in`; a signed-in person is sent to their panel (D41). The health check stays at `/healthz`.
- Consequences, and what would make us revisit it: `/` stays a public route and a protected page URL; it keeps working, as a redirect. Later, `/` may become a form for people who want to join the Organization; that is not decided (product owner: "will decide in the future").
- Status: active
