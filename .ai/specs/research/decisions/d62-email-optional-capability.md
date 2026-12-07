# D62 — The app may send email when an install sets it up; sign-in links are an extra, not a replacement

- Date, owner: 2026-12-07, Damian Tarnacki (product owner).
- Context and the options weighed: before Member sign-ins were planned, the product owner asked about signing in with email links. They said self-onboarding and messages from the app to users will need email anyway. Where things stood:
  - The app sends no email (D47).
  - `docs/hosting-options.md` promises "no mandatory email server".
  - ADR-0001 sets password sign-in, through Better Auth's server API only.
  - Members' email is optional (D60).

  The agent offered three options:
  - (a) links replace passwords, so email becomes mandatory for every install and for the demo;
  - (b) links are an extra, offered when an install has set up email, and passwords stay;
  - (c) links beside passwords, with email mandatory.

  The agent recommended (b), because of the hosting promise and Members without email.

- Decision and why: (b), the agent's recommendation, accepted. Sending email is an optional capability that an install sets up. Installs without it keep working with passwords, which an Operator hands over at first (D64).
- Consequences, and what would make us revisit it:
  - This changes ADR-0001's sign-in method and needs a new dependency for sending email. Both need an architecture decision approved before the work starts.
  - The demo's `@kaczuszki.club` addresses cannot receive mail (D47), so the demo runs without email.
  - A Member's first sign-in is a password an Operator hands over (D64).
  - Revisit if most installs turn out to set up email anyway.
- Status: active.
