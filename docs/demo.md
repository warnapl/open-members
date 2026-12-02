# Try the Klub Gumowej Kaczki demo

[Back to Open Members](../README.md)

Klub Gumowej Kaczki is a fictional club with 64 Members and dues settled from 2021 to 2026. Every person, address and account number in it is made up. Play the scene below on your own computer after the [local setup](development.md#sign-in-to-the-local-demo), or on the hosted Cloudflare demo if a maintainer gave you its address.

## Who is who

| Who  | Email                     | Role                                                   |
| ---- | ------------------------- | ------------------------------------------------------ |
| Ola  | `skarbnik@kaczuszki.club` | Operator who is not a Member: she uses „Zaplecze” only |
| Ewa  | `ewa@kaczuszki.club`      | Member #1, from 2026, nothing paid yet                 |
| Kuba | `kuba@kaczuszki.club`     | Member #2, from 2026, nothing paid yet                 |

All three use one password: the one you chose for the seed locally, or the one the maintainer shared for the hosted demo. The other 62 Members have no account, so only Ewa, Kuba and Ola can sign in. The `kaczuszki.club` domain is a name for the demo only, and the app sends no email.

## The scene: one Transfer for two Members

ANNA NOWAK pays 240 zł for Ewa and Kuba in one Transfer. Ola splits it into 120 zł for each of them, and each then sees only their own part.

1. Download the [demo bank export](https://github.com/warnapl/open-members/blob/main/apps/web/prisma/demo/wyciag-klub-gumowej-kaczki-2026-11.csv) with GitHub's **Download raw file** button. Load the file as it is. A spreadsheet that saves it again with `;` between the fields makes the import refuse it.
2. Sign in as Ola. She lands on „Zaplecze”. Open „Przelewy”, then „Importuj z pliku CSV”, choose the file and press „Wczytaj plik”.
3. The preview reads „Operacji w pliku: 10. Do wyboru: 7.”. Three operations are left out: a payment in EUR and two outgoing payments. Nothing is ticked yet. Tick the 240,00 zł row from ANNA NOWAK and press „Importuj zaznaczone (1)”.
4. In the register, press „Rozlicz” on that row. The title names Ewa and Kuba, so the form opens filled in: Nowak Ewa (#0001) and Wiśniewski Kuba (#0002), 2026 – 120,00 zł each, with „Uzupełniono na podstawie tytułu i nadawcy. Sprawdź i zapisz.” Each Member shows why in words: „imię i nazwisko w tytule” for both, and „nazwisko w nadawcy” for Ewa, whose surname ANNA NOWAK shares. Check the rows and press „Zapisz i zamknij”. The register opens again, and the row now reads „Rozliczony”. Nothing is saved until you press a save button. To add someone else, type their name in „Dodaj członka”; the search ignores case and Polish letters, so „wisniewski” works too.
5. Sign out and sign in as Kuba. His card reads „Składka opłacona do 31.12.2026”, and „Historia wpłat” shows one payment of 120,00 zł for 2026. Nothing shows the 240 zł, the Sender or the title.
6. Sign in as Ewa. Her „Historia wpłat” shows her own 120,00 zł for 2026, and nothing of Kuba's.

## More Transfers to settle

The export holds five more dues Transfers. Import them, then press „Rozliczaj po kolei” on „Zaplecze” or above the register. The oldest unsettled Transfer opens. Each dues Transfer opens filled in from its title and Sender, so check the rows and press „Zapisz i przejdź do następnego”: the next unsettled Transfer opens at once. „Pomiń” leaves a Transfer unsettled and moves on. After the last one, „Koniec listy” shows how many you skipped, with „Zacznij od najstarszego”. The rows settle each one exactly:

| Transfer                                        | Filled in                                    | Rows                                                           |
| ----------------------------------------------- | -------------------------------------------- | -------------------------------------------------------------- |
| 120 zł, „Składka 2026 M. Lewandowski”           | Lewandowski Marek (#0003)                    | 2026 – 120,00 zł                                               |
| 60 zł, „Składka 2026 Z. Kamińska, wpłata 2 z 2” | Kamińska Zofia (#0004)                       | 2026 – 60,00 zł, the half of 2026 still owed                   |
| 240 zł, „Składki zaległe P. Zieliński”          | Zieliński Piotr (#0005)                      | 2024 – 120,00 zł, his oldest unpaid year, and 2026 – 120,00 zł |
| 240 zł, „Składka 2026 Jan i Maria Kowalscy”     | Kowalski Jan (#0006), Kowalska Maria (#0007) | 2026 – 120,00 zł for each                                      |
| 120 zł, „Składka 2027 T. Wiśniewski”            | Wiśniewski Tomasz (#0008)                    | 2027 – 120,00 zł, paid in advance because 2021–2026 are paid   |

The initial in „T. Wiśniewski” rules out Kuba: he is listed under „Inne dopasowania” with „nazwisko w tytule” and a „Dodaj” button. When a title names nobody, or names someone ambiguously, nothing is filled in: the form lists the candidates with their reasons, or says „Brak sugestii. Wyszukaj członka.”

The 50 zł from FUNDACJA KACZY STAW is a donation, not dues, and opens with „Brak sugestii”. The register holds dues Transfers only, so leave it out of the import, or delete it with „Usuń” if you imported it.

If you load the file a second time, the preview marks the rows you already imported as possibly imported. A row becomes a second Transfer only if you tick it again.

## Look around

- „Członkowie” lists all 64 Members on two pages, each with the years they have paid: for example „Opłacone: 2021–2025” for Lewandowski Marek, „Opłacone: 2022–2023, 2025” for Zieliński Piotr, and „Częściowo: 2026 (brakuje 60,00 zł)” for Kamińska Zofia before her second payment.
- Choose „Lata” on the Members list to see four years side by side. „Poprzednie lata” and „Następne lata” change the window, and the URL keeps the selected page and years. Choose „Lista” to return to the paid-year ranges.
- The „Zaplecze” home shows how many transfers still need settlement. Settle them in order with „Rozliczaj po kolei”, open the register, or use the shortcuts to add or import a transfer.
- „Przelewy” holds the club's settled Transfers back to 2021, 50 to a page.
- „Usuń” on a settled Transfer shows which Allocations go and each Member's paid-through date before and after, before anything is deleted.

## Start again

Everyone who uses a demo database sees what earlier visitors left in it. Running the seed again does not undo a played scene: it never changes or deletes rows, and it writes the history only into an empty register.

- **Locally:** recreate the demo database, then run `npm run db:migrate` and `npm run db:seed`. Do not use `prisma migrate reset` on a database that other worktrees share.
- **Hosted:** a maintainer resets the demo's Neon branch, then applies the migrations and seeds it as the [Cloudflare demo guide](cloudflare-demo.md) describes.
