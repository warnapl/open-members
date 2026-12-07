# D56 — The Operator gets the new abilities through named actions; an admin role comes later

- Date, owner: 2026-12-07, Damian Tarnacki (product owner).
- Context and the options weighed: setting up an Organization and keeping its Rates and register needs someone allowed to do it. The product owner asked whether to expand the Operator or add an Organization-admin role. The agent offered three options:
  - (a) expand the Operator;
  - (b) add an admin role now;
  - (c) expand the Operator now, but check every action by name (for example `rates.edit`), so that an admin role can later be split out by remapping actions.

  The agent recommended (c). The only case for restricting someone is A02's external accountant, and the material behind A02 is not recorded.

- Decision and why: (c), the agent's recommendation, accepted. Every Operator action, existing and new, is authorized by a named action. For now the Operator role holds all of them. An admin role that manages users and access comes later.
- Consequences, and what would make us revisit it: an external accountant who is an Operator can change Rates and the register. Revisit when a club needs someone who settles Transfers but must not change settings or access. S6 (managing Operators and the admin role) is planned then.
- Status: active.
