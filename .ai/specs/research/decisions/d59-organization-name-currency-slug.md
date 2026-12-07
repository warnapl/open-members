# D59 — The Organization's name is editable; its currency and slug are not

- Date, owner: 2026-12-07, Damian Tarnacki (product owner).
- Context: the setup command (D57) creates the Organization. The product owner asked why the slug exists and what changing it on a live app would do. The deployment looks up its Organization by `OPEN_MEMBERS_ORG_SLUG` on every request, and stops with `org.not_configured` when nothing matches. Changing the slug would therefore take the app down for everyone.
- Decision: the name is editable in the Backoffice („Zaplecze”). The currency is set at setup and never changed in the app: every Transfer and Rate carries its own copy (ADR-0004), and mixed currencies are refused (D31). The slug lives only in the environment variable and is never editable.
- Consequences, and what would make us revisit it: a club that changes currency needs a new install. Revisit if an Organization receives dues in more than one currency (D31). Also revisit for SaaS, where the Organization is resolved differently (N01).
- Status: active.
