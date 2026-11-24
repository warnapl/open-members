# D19 — The CSV import reads five columns of the bank export

- Date, owner: 2026-11-24, Damian Tarnacki (product owner).
- Context and the options weighed: brief question 19. The owner's example export header: Data księgowania, Data operacji, Rodzaj operacji, Kwota, Waluta, Dane kontrahenta, Numer rachunku kontrahenta, Tytuł operacji. The bank was not named.
- Decision and why: the import reads `Data księgowania` (date), `Kwota` (amount), `Waluta` (currency), `Dane kontrahenta` (Sender) and `Tytuł operacji` (title). The owner noted `Dane kontrahenta` "contains name, sometimes address as well".
- Consequences, and what would make us revisit it: supersedes the brief's "simple CSV with date, amount and title" for #16. Whether the address part of `Dane kontrahenta` is kept is open for the #16 spec. Other banks' exports are not known.
- Status: active
