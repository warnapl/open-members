# D24 — In the MVP a Settlement covers one Transfer; settling several Transfers at once comes later

- Date, owner: 2026-11-24, Damian Tarnacki (product owner).
- Context and the options weighed: the owner had proposed settling several unsettled Transfers to one Member at once (brief, Later flow ideas). A Settlement is defined for one Transfer, so this would change the term and add work to #17 within the MVP's budget of about 40 hours. The agent recommended keeping one Transfer per Settlement for the MVP, because nothing yet shows how often several transfers come from one payer.
- Decision and why: accepted, owner's words "one-one for MVP, will do many-many later".
- Consequences, and what would make us revisit it: F2 settles one Transfer at a time. Settling several Transfers together is work after the MVP and will need its own definition of a Settlement.
- Status: active
