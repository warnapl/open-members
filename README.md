<h1 align="center">Open Members</h1>

<p align="center">Open-source membership dues tracking for clubs and associations.</p>

Open Members is in early development. Its first release, 0.1.0, is designed to be self-hosted by one club or association.

## ✨ Features

- 👤 **Member panel** where a Member signs in and sees their own details, member card with the paid-through date, and their share of each payment.
- 🧭 **„Zaplecze” for treasurers**, with a sidebar on wide screens and a menu on narrow ones. Its home shows how many Transfers still need settling. A treasurer does not need to be a Member.
- 🧾 **Transfer register** to add bank transfers by hand, correct or delete them, and see before a deletion what it changes.
- 🏦 **CSV import** that reads a bank export, leaves out operations it cannot import, and marks possible duplicates.
- 💡 **Suggested settlement** that finds the Members named in a Transfer's title or Sender. When the match is clear, it fills in each one's oldest unpaid year for the treasurer to check and save.
- ⏭️ **Settling in order**, one unsettled Transfer after another, with the option to skip one and come back to it.
- 📋 **Member dues overview** as a list of paid years or as a year-by-year grid, with what is still missing on partly paid years.
- 🌗 **Light, dark or system appearance**, remembered for each account in the browser.

## 📸 Screenshots

The screenshots come from the fictional [Klub Gumowej Kaczki demo](docs/demo.md) on the `develop` branch, so some features are not in a release yet. The app's interface is in Polish.

### Member panel

A Member sees their card with the paid-through date („Mój panel”), and their own share of each settled Transfer („Historia wpłat”). Each account can choose light, dark or system appearance.

<p align="center">
  <img src="docs/images/readme/member-card.png" alt="Member card in light mode showing member number #0002, the name Kuba Wiśniewski and dues paid through 31.12.2026" width="49%">
  <img src="docs/images/readme/payment-history-dark.png" alt="Payment history in dark mode showing one 120,00 zł payment from 24.11.2026 allocated to the 2026 dues" width="49%">
</p>

### Treasurer workspace („Zaplecze”)

The home shows how many Transfers still need settling, with „Rozliczaj po kolei” to settle them in order, and shortcuts to the Members list, adding a Transfer and the CSV import.

<p align="center">
  <img src="docs/images/readme/operator-overview.png" alt="Zaplecze home with six unsettled Transfers, the buttons Rozliczaj po kolei and Przejdź do przelewów, and shortcuts to Members, adding a Transfer and the CSV import" width="80%">
</p>

The CSV import reads a bank export, leaves out operations it cannot import, and lets the treasurer pick the Transfers to add.

<p align="center">
  <img src="docs/images/readme/csv-import-preview.png" alt="CSV import preview listing seven bank operations to choose from, with three operations left out" width="80%">
</p>

The settle screen lists the unsettled Transfers on the left. Here, the 240 zł Transfer from ANNA NOWAK names Ewa and Kuba in its title, so the form opens filled in with 120 zł of 2026 dues for each and says why each Member was suggested. Nothing is saved until the treasurer presses „Zapisz i przejdź do następnego” or „Zapisz i zamknij”.

<p align="center">
  <img src="docs/images/readme/settle-transfer.png" alt="Settle screen with a queue of six unsettled Transfers, and a 240,00 zł Transfer filled in from its title as 120,00 zł of 2026 dues for each of two Members, with the reasons for each suggestion" width="80%">
</p>

The years view shows each Member's dues for four years side by side, including how much is still missing on a partly paid year. The list view shows the paid years as ranges.

<p align="center">
  <img src="docs/images/readme/members-dues.png" alt="Members in the years view for 2023 to 2026, with each year marked paid, partly paid with the amount missing, unpaid or not applicable" width="80%">
</p>

Before a settled Transfer is deleted, the treasurer sees which Allocations go and how each Member's paid-through date changes.

<p align="center">
  <img src="docs/images/readme/delete-transfer-preview.png" alt="Delete preview listing the Transfer's two Allocations and each Member's paid-through date changing from 31.12.2026 to none" width="80%">
</p>

<a id="run-it-locally"></a>

## 🚀 Getting started

With Node.js 24.12 or newer and Docker running, use these commands from the repository root. The default branch, `develop`, holds unreleased work. To run a release, check out its tag first, for example `git checkout v0.1.0`, or use `main`.

```sh
npm install
npm run env:init
npm run db:up
npm run db:migrate
npm run dev
```

Open [localhost:3000](http://localhost:3000). For demo sign-in, troubleshooting, and test commands, see the [development guide](docs/development.md).

To try the fictional club Klub Gumowej Kaczki, seed it and follow the [demo guide](docs/demo.md).

### Set up a real install

For a real club, start from an empty database, set `OPEN_MEMBERS_ORG_SLUG` to the club's slug, then run:

```sh
npm run db:migrate:deploy
npm run setup
```

`npm run setup` asks for the Organization's name, currency and monthly Rate, and the first Operator's name, email and password, then creates them. The Operator signs in to „Zaplecze”. Setup runs only on an empty database; to start over, recreate the database. Parameters, scripted use and the Git Bash note are in the [development guide](docs/development.md#set-up-a-real-install).

## 🤝 Contributing

See the [contributing guide](CONTRIBUTING.md) for the CLA and pull request workflow.

## 📄 Licence

The membership and dues workflow will stay free to self-host under the [GNU Affero General Public License v3.0 only](LICENSE). If you run a modified version for others over a network, you must offer them its source code. See the [licensing decision](docs/adr/0003-open-core-licensing-and-cla.md) for how future paid options fit alongside the free app.
