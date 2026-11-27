# Synthetic bank exports

Test fixtures for the bank CSV import (#16). Every name, address and account number is made up; no file comes from a real bank. The Windows-1250 and BOM variants are written as bytes by the tests from `operations-12.csv`, not checked in as encoded files.

- `operations-12.csv`: three lines of account details, then the header with the five columns among others, and 12 operations. Eight can be imported; two are outgoing, one is in EUR and one has no title.
- `missing-columns.csv`: a header with only `Data księgowania`, `Kwota` and `Waluta`.
- `header-only.csv`: the header and no operation.
