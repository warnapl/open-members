# D60 — Operators keep the members register: six fields, entered by hand or imported, with search

- Date, owner: 2026-12-07, Damian Tarnacki (product owner).
- Context and the options weighed: after the setup work (#117), an install has no Members. N02 kept the register, editing contact details and search out "before the first real Organization uses the app" (D50). Q05 asked which fields a real register needs. The agent proposed a minimal profile, because of GDPR data minimisation. For bringing in an existing register, it offered:
  - (a) entering Members by hand only, with an import later;
  - (b) entering by hand plus a CSV import;
  - (c) an import from the command line.

  The agent leaned to (a).

- Decision and why:
  - The profile holds:
    - a membership number: required, unique, and suggested as the next free number;
    - first and last name;
    - „Członek od” and „Składki od”: both required (D61);
    - an optional email: unique per Organization when given, and the address used later for Member sign-ins.

    Nothing else is stored: no phone, address, date of birth, PESEL or custom fields. `#0000` stays (D09).

  - Email is optional, so that clubs keeping only a register, without Member sign-ins, still work.
  - The product owner chose (b). The import uses a fixed template and only creates Members. It leaves out invalid and duplicate rows, with a count for each reason, and pre-selects nothing, following D27, D30 and D32.
  - Import details agreed in the brainstorm (from issue #118):
    - The template's columns are: membership number, first name, last name, email, „Członek od”, „Składki od”.
    - The import never updates existing Members.
    - Rows are left out when they are invalid, when their number or email is already in the register or appears twice in the file, or when „Członek od” is later than „Składki od”.
    - It reads files the way the Transfer import does: UTF-8 with a Windows-1250 fallback, `;` or `,` as the separator, and the same file and row limits. Dates are DD.MM.YYYY.
  - Editing and deleting by hand (D61):
    - The number and email must stay unique.
    - „Składki od” is locked once anything is settled.
    - A Member can be deleted only when nothing has been settled for them.
  - The profile email is the register address that later sign-ins use. While a profile is linked to an account, the two addresses are the same, and existing linked profiles get theirs copied from the account.
  - Build in two phases: by hand first, then the import.
  - The members list gets search by name and number. Filters and a register export stay out.
  - Pending applicants and confirmation are later work (S8).
- Consequences, and what would make us revisit it: this answers Q05. It supersedes N02's clauses on a real member register, editing contact details and search; filters and register export stay excluded. Whether six fields fit a real club's register is untested (A04). Filed as #118 (closed), then as epic #121.
- Refined 2026-12-08 by the product owner (#127 spec, `.ai/specs/2026-12-08-members-register-add-edit.md`, Q6): the rule leaving out rows whose „Członek od” is later than „Składki od” compares years, so a Member who joined during the year their dues start from is accepted.
- Status: active.
