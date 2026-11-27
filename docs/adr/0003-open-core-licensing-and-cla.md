# ADR-0003: Open-core model, licensing and CLA

- **Status:** Accepted, pending legal review of the CLA text
- **Date:** 2026-11-23

## Context

The root product must stay open source. Revenue will come from paid options built on top: managed hosting, a mobile app, online payments and advanced reporting. The brief left open whether to use a contributor licence agreement (CLA) and dual licensing.

Under AGPL-3.0, a program that runs in the same process as AGPL code and is offered to users over a network is very likely a derivative work. Its source must then be offered to those users. Paid modules can stay closed only if the project owner can license the open code commercially. That requires holding sufficient rights to every contribution.

## Decision

1. **Everything in this public repository is AGPL-3.0-only:** the core, the web app, migrations and deployment files.
2. **Paid options live in a separate private repository under a commercial licence.** They connect only through documented seams: the HTTP API, domain events, payment sources and module registration.
   - Managed hosting runs the same open Docker image. No relicensing is needed, but we must offer the source of what we run, including our changes.
   - The mobile app is a separate program that talks to the server over the HTTP API.
   - Online payments and advanced reporting rely on the CLA below if they run in the same process.
3. **A CLA is required for every external contribution, before the first external pull request is merged.**
   - The CLA must grant the project owner a perpetual, irrevocable licence to use, modify, sublicense and relicense contributions, including under proprietary terms, and the right to transfer this to successors.
   - It must be based on an established template, such as the Harmony Agreements with the "any licence" outbound option or an Apache ICLA-derived text, and reviewed by a lawyer. We do not write legal text ourselves.
   - Signing is automated on pull requests, for example with CLA Assistant. The tool is chosen when the CLA text is final.
4. **Open-core promise, published in the README:** the membership and dues workflow is free forever. Paid options add convenience, integrations and scale. They never restore features removed from the free app. Basic Operator views, such as who has paid, stay open. Only advanced reports and exports are paid.
5. **The name "Open Members" is protected by a trademark policy** before managed hosting launches. Anyone may host the code, but only we may sell hosting under the name.

## Consequences

- The maintainer can sell the open code under commercial terms when needed.
- A CLA adds friction for contributors. Some open-source contributors avoid projects that require one. Mitigations: a short, plain-language explanation in `CONTRIBUTING.md`, and the open-core promise above.
- Dependencies of the open app must be AGPL-compatible. Dependencies of paid modules must allow proprietary use, so we prefer MIT, Apache-2.0, BSD and ISC (see [engineering standards](../../.ai/specs/engineering-standards.md#dependencies-and-supply-chain)).

## Open items

- The legal entity that holds rights and signs commercial licences (the individual maintainer now, possibly a company later).
- The final CLA text, after legal review.
- The trademark registration scope (Poland or EU).
