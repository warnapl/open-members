# D45 — The old /operator URLs are dropped without redirects

- Date, owner: 2026-11-27, Damian Tarnacki (product owner).
- Context and the options weighed: D38 moved the Operator panel from `/operator` to `/backoffice` and kept redirects from the old URLs, as BACKWARD_COMPATIBILITY.md asks of a moved page even before the first release. While the #66 spec was written, the agent asked whether the redirect should be permanent (308) or temporary (307) and recommended permanent. The product owner answered: "can we just forget it existed? no users have access yet, no need for backwards compatibility here".
- Decision and why: no redirect. `/operator` and every path under it return the not-found page. No one outside the project has access yet, so no bookmark or link depends on the old URLs, and a redirect would stay in the configuration for nobody.
- Consequences, and what would make us revisit it: supersedes D38's clause "Old `/operator` URLs redirect to their `/backoffice` counterparts". The #66 pull request is still marked breaking (`!`) and its Breaking change section states the waiver. Anyone who did keep an `/operator` link gets the not-found page; adding a redirect later is one entry in `apps/web/next.config.ts`. Revisit if anyone outside the project turns out to have used `/operator` links.
- Status: active
