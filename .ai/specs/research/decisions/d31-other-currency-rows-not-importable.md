# D31 — A bank row in a currency other than the Organization's is not imported

- Date, owner: 2026-11-25, Damian Tarnacki (product owner).
- Context and the options weighed: the brief left to the #16 spec what happens to a row whose currency differs from the Organization's. The F3 prototype treated such a row as one that cannot become a Transfer. In the brief refresh the agent asked whether to record that or leave it to #16, recommending recording it: the approved #15 spec (Q10) already has a Settlement refuse a Transfer and a Rate in different currencies. The owner chose "Decide: not importable".
- Decision and why: a row in another currency is not offered for import (D30) and is counted among the rows left out. Such a payment is handled outside the app.
- Consequences, and what would make us revisit it: answers one of the brief's #16 open points. Revisit if an Organization receives dues in more than one currency.
- Status: active
