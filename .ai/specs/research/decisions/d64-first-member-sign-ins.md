# D64 — After migration an Operator hands each Member a first password; email links and resets come later

- Date, owner: 2026-12-07, Damian Tarnacki (product owner).
- Context: Member sign-ins (S5) come before the pilot (D55). The app can send email only where an install sets it up, and sign-in links are an extra next to passwords (D62). Some Members have no email (D60). The brief asked how a Member gets a first sign-in (Q30).
- Decision: after a club migrates, an Operator hands over each Member's password. Later, signing in with an email link or resetting a password by email becomes available, where the install has set up email (D62).
- Details, confirmed the same day while reviewing the backlog: a Member is not forced to change the handed-over password for now; a Member without an email gets no sign-in (one with an email can sign in); a Member who forgets their password gets a new one set by hand by an Operator until email resets exist.
- Consequences, and what would make us revisit it: the Operator knows each Member's password; whether Members can change their own is not decided. Revisit when email sending is built (D62).
- Status: active.
