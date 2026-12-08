# Architecture

Open Members is a **ready-to-run web app** with a **pure domain core**. Paid options are separate products that connect through documented seams ([ADR-0002](adr/0002-core-boundary.md), [ADR-0003](adr/0003-open-core-licensing-and-cla.md)).

```mermaid
flowchart TB
  subgraph OSS["Open source: AGPL-3.0, this repository"]
    direction TB
    WEB["apps/web: Next.js app<br/>/me Member panel · /backoffice Operator panel („Zaplecze”)<br/>Better Auth · org context · CSV import"]
    SRV["apps/web/src/server<br/>Data Access Layer · Prisma + PostgreSQL · migrations"]
    CORE["packages/core: @open-members/core<br/>Member · Transfer + Allocation · RateSchedule<br/>DuesLedger · AllocationSuggester · RateCorrectionPolicy<br/>no I/O · no dependencies"]
    DIST["Distribution<br/>Docker image (GHCR) · compose.yaml · demo data · docs"]
    SEAMS["Seams, designed now and built when needed<br/>HTTP API v1 · domain events · payment sources · module registration"]
    WEB --> SRV
    WEB --> CORE
    SRV --> CORE
    WEB -.-> SEAMS
  end

  subgraph PAID["Paid: commercial licence, private repository"]
    direction LR
    MOB["Mobile app"]
    REP["Reporting"]
    PAY["Online payments"]
    HOST["Managed EU hosting"]
  end

  MOB --> SEAMS
  REP --> SEAMS
  PAY --> SEAMS
  HOST --> SEAMS
  HOST --> DIST
```

## Request flow (settling a transfer)

1. An Operator submits the settlement form. The Server Action `settleTransferAction` is created with `operatorAction("settleTransferAction", ["transfers.settle"], schema, handler)`.
2. The wrapper loads the session and the `OrgContext`, checks that the caller's roles hold the named action `transfers.settle` (the `operator` role holds every named action), and parses the input with Zod.
3. The feature handler loads the transfer, the members involved, the rates and existing allocations, all filtered by `organizationId`.
4. The core settles the transfer: it validates the allocations (full amount, same organisation, valid years) and returns the new allocations and a `TransferSettled` event, or an error code.
5. The handler saves the allocations in one transaction, with an optimistic version check on the transfer.
6. Members' "paid until" dates are computed from allocations on the next read, never stored.

## Organisation context

Every read and write runs for one organisation.

- **MVP:** one organisation is configured with `OPEN_MEMBERS_ORG_SLUG`.
- **SaaS:** the organisation is resolved from the active session or the URL. This changes `server/org-context.ts` and nothing else.
- **Database:** composite foreign keys that include `organization_id` reject cross-organisation links independently of the application code.

## Seams for paid options

None of these are built in the MVP. Three cheap preparations keep them possible:

- `Transfer.source`: `manual` or `csv_import` now, `online_payment` later.
- Settlement returns domain events. Nothing listens to them yet.
- Pages and Server Actions stay thin and call feature handlers, so a future HTTP API reuses the same handlers.
