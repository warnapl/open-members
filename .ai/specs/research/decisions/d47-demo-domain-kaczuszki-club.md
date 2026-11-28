# D47 — The demo accounts use `kaczuszki.club`

- Date, owner: 2026-11-28, Damian Tarnacki (product owner).
- Context and the options weighed: D42's record put the demo seed's people on the reserved `.example` domain. While #69 was being built, the product owner asked for the demo accounts to move to `@kaczuszki.club`, and #81 shipped that. Writing the #25 spec, the agent asked whether to keep `kaczuszki.club` or return to `.example`, noting that `.example` can never belong to anyone while `kaczuszki.club` is a public name a stranger could register. The product owner answered: "a, domain is free, it's only fun name for the demo, don't need to buy it".
- Decision and why: the demo accounts (Ewa, Kuba and Ola) use `@kaczuszki.club`. The domain is not registered and need not be: it is a fun name for the demo, and the app sends no email. This supersedes the `.example` clause of D42; the rest of D42 stands. The demo's other Members have no accounts, so no email.
- Consequences, and what would make us revisit it: if someone registers the domain, nothing reaches them from the app; mail a person sends by hand to a demo address would. Revisit if the app starts sending email (for example password-reset links), or if the domain is registered by someone outside the project.
- Status: active
