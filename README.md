<h1 align="center">Open Members</h1>

<p align="center">Open-source membership dues tracking for clubs and associations.</p>

Open Members is in early development. The first release is designed to be self-hosted by one club or association.

## ✨ Features

- 👤 **Member panel** to sign in and view your own membership details.
- 💳 **Digital member card and transfer history** so members can see their paid-through date and their share of each payment.
- 🧾 **Transfer register** for treasurers to record bank transfers by hand, correct or delete them, and review them in one place.
- 🏦 **CSV import and dues settlement** so treasurers can select transfers from a bank export and allocate payments across members and dues years.
- 📋 **Member dues overview** so treasurers can see which years each member has paid and how much remains on partially paid years.

## 📸 Screenshots

The screenshots come from the fictional [Klub Gumowej Kaczki demo](docs/demo.md). The app's interface is in Polish.

### Member panel

A Member sees their card with the paid-through date („Mój panel”), and their own share of each settled Transfer („Historia wpłat”).

<p align="center">
  <img src="docs/images/readme/member-card.png" alt="Member card showing member number #0002, the name Kuba Wiśniewski and dues paid through 31.12.2026" width="49%">
  <img src="docs/images/readme/payment-history.png" alt="Payment history showing one 120,00 zł payment from 24.11.2026 allocated to the 2026 dues" width="49%">
</p>

### Treasurer panel („Zaplecze”)

The member dues overview shows which years each Member has paid and how much remains on a partially paid year.

<p align="center">
  <img src="docs/images/readme/members-dues.png" alt="Members list with each Member's paid dues years, and partially paid 2026 dues with the amount still missing" width="80%">
</p>

The CSV import reads a bank export, leaves out operations it cannot import, and lets the treasurer pick the Transfers to add.

<p align="center">
  <img src="docs/images/readme/csv-import-preview.png" alt="CSV import preview listing seven bank operations to choose from, with three operations left out" width="80%">
</p>

Settling splits one Transfer across Members and dues years. Here, a 240 zł Transfer pays 120 zł of 2026 dues for each of two Members, and the form offers those rows without typing.

<p align="center">
  <img src="docs/images/readme/settle-transfer.png" alt="Settle form allocating a 240,00 zł Transfer as 120,00 zł of 2026 dues for each of two Members" width="80%">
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

## 🤝 Contributing

See the [contributing guide](CONTRIBUTING.md) for the CLA and pull request workflow.

## 📄 Licence

The membership and dues workflow will stay free to self-host under the [GNU Affero General Public License v3.0 only](LICENSE). If you run a modified version for others over a network, you must offer them its source code. See the [licensing decision](docs/adr/0003-open-core-licensing-and-cla.md) for how future paid options fit alongside the free app.
