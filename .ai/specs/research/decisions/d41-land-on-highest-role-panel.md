# D41 — A signed-in person lands on the panel of their highest role

- Date, owner: 2026-11-27, Damian Tarnacki (product owner).
- Context and the options weighed: after sign-in everyone lands on `/me`, and a signed-in visitor of `/sign-in` is sent there too. With D37 an Operator may have no Member panel. The agent asked whether an Operator who is also a Member should land on `/me` or on the Operator panel. The product owner chose the panel of the "bigger" role.
- Decision and why: an Operator, whether or not they are also a Member, lands on `/backoffice` (D38); a Member who is not an Operator lands on `/me`. This applies after sign-in and from `/` (D40). Applying it also to `/sign-in` when already signed in is the agent's extension. An Operator who is not a Member and opens `/me` is sent to `/backoffice`, and their navigation shows only „Zaplecze”; the agent proposed this and the product owner confirmed it the same day.
- Consequences, and what would make us revisit it: the sign-in story's landing on `/me` changes, and its spec and tests change with it. An Operator who is also a Member reaches their own card through the navigation. Revisit if Operators mostly check their own dues after signing in.
- Status: active; its single-link navigation presentation is superseded by [D52](d52-distinct-workspace-navigation.md) (2026-11-29).
