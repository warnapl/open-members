# D53 — The settle screen suggests Members from a Transfer's title and Sender

- Date, owner: 2026-11-30, Damian Tarnacki (product owner).
- Context: D15 left a suggested match as later work, with review when #87's spec is approved (D50). #87 asks for suggestion-first settlement because Operators need too many dropdown interactions. The owner answered Q2 and Q3 of the [#87 spec](../../2026-11-30-settlement-suggest-and-next.md).
- Decision: suggest Members from two kinds of evidence: a Member's name in the title or Sender (case and diacritics ignored, an initial with a dot for the first name, -ski/-ska/-scy as one surname), and earlier settled Transfers from the same Sender. A membership number is not evidence. The amount never suggests a Member; it only decides whether the offered rows fit. The form is filled in only when no name matches several Members and the offered rows cover the whole amount; otherwise candidates are listed. Nothing is saved without the Operator's save.
- Consequences: supersedes D15. Rests on A03, which is untested and which the demo club cannot show. Revisit if A01's test, extended for A03, shows titles and Senders rarely name the Member, or if Operators often correct filled-in suggestions.
- Status: active.
