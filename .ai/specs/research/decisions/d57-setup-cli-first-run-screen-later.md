# D57 — A fresh install is set up with a command; a first-run screen comes with packaging

- Date, owner: 2026-12-07, Damian Tarnacki (product owner).
- Context and the options weighed: a real install has no way to create its Organization or first Operator without the demo seed. The agent offered three options:
  - (a) a command run next to the database migration;
  - (b) a first-run web screen guarded by a setup token. It adds a public route that whoever reaches it first could use;
  - (c) values read from environment variables at start. This puts a password in the environment.

  The agent recommended (a). A review then pointed out that `docs/hosting-options.md` promises a first-run screen and lists hosts that give no shell. No Docker image exists yet, so those hosts are not possible today anyway.

- Decision and why: (a), with the screen later.
  - `npm run setup` creates the Organization named by `OPEN_MEMBERS_ORG_SLUG`, with its name, currency and first Rate. It also creates the first Operator, as an Operator only and not a Member.
  - It refuses when that Organization already exists.
  - `npm run reset-password` sets an account's password at a prompt that does not echo it. It sends no email.
  - A first-run screen comes with packaging (the Docker image), reusing the same setup logic. `docs/hosting-options.md` is to say so.
- Consequences, and what would make us revisit it: until packaging, a club needs someone who can run a command. A second Operator comes with S6. Revisit when packaging is planned.
- Status: active.
