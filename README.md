<h1 align="center">Open Members</h1>

<p align="center">Open-source membership dues tracking for clubs and associations.</p>

Open Members is in early development. The first release is designed to be self-hosted by one club or association.

## ✨ Features

**Available in this early version**

- 👤 **Member panel** to sign in and view your own membership details.
- 🧾 **Transfer register** for treasurers to record bank transfers by hand and review them in one place.

**Planned for the MVP**

- 💳 **Digital member card and transfer history** so members can see their paid-through date and their share of each payment.
- 🏦 **CSV import and dues settlement** so treasurers can select transfers from a bank export and allocate payments across members and dues years.
- 📋 **Member dues overview** so treasurers can see which years each member has paid and how much remains on partially paid years.

## 📸 Screenshots

_Screenshots of the member and treasurer panels will go here._

<a id="run-it-locally"></a>

## 🚀 Getting started

With Node.js 24.12 or newer and Docker running, use these commands from the repository root.

```sh
npm install
npm run env:init
npm run db:up
npm run db:migrate
npm run dev
```

Open [localhost:3000](http://localhost:3000). For demo sign-in, troubleshooting, and test commands, see the [development guide](docs/development.md).

## 🤝 Contributing

See the [contributing guide](CONTRIBUTING.md) for the CLA and pull request workflow.

## 📄 Licence

The membership and dues workflow will stay free to self-host under the [GNU Affero General Public License v3.0 only](LICENSE). If you run a modified version for others over a network, you must offer them its source code. See the [licensing decision](docs/adr/0003-open-core-licensing-and-cla.md) for how future paid options fit alongside the free app.
