# D26 — A Transfer that is not dues is deleted; the register holds dues Transfers only

- Date, owner: 2026-11-24, Damian Tarnacki (product owner).
- Context and the options weighed: a donation, another fee or a payment sent by mistake cannot be settled to any Member, so it would stay in the unsettled count for good. Options: (a) the Operator deletes it (F4, #19); (b) it stays unsettled; (c) a new "not dues" status. The agent recommended (a): deletion is already in scope and the bank keeps its own record. Cost: the app keeps no trace of it. Option (c) would add a status to every Transfer and change the unsettled count.
- Decision and why: (a), owner's answer "1. a".
- Consequences, and what would make us revisit it: the register and its unsettled count hold dues Transfers only. Revisit if Organizations need non-dues income recorded in the app.
- Status: active
