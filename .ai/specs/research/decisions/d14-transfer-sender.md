# D14 — A Transfer carries a required Sender

- Date, owner: 2026-11-24, Damian Tarnacki (product owner).
- Context and the options weighed: the owner said the treasurer usually matches a transfer from its title and its sender. The brief's Transfer had only a date, an amount and a title. The agent recommended adding the sender as an optional field: without it a match can be judged only from the title. The tradeoff named: it changes the Terms and the CSV format (#16) and adds personal data, visible to Operators only and never logged under the engineering standards.
- Decision and why: accepted ("yes"). The owner added that bank CSV exports usually carry more columns, for example the counterparty's name and account number. Reviewing the draft brief later in the same session, before it was written, the owner changed the field from optional to required ("not optional").
- Consequences, and what would make us revisit it: the Sender is read from the export's `Dane kontrahenta`, which holds the name and sometimes an address (D19); whether the address is kept is for the #16 spec. The counterparty account number and other export columns are not part of a Transfer. Which export columns #16 reads is that story's question.
- Status: active
