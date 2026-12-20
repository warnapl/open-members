# Hosting options for organisations (EU)

_Researched 2026-11-23. Prices and free tiers change often: check the provider before recommending._

Open Members ships as one container plus PostgreSQL, so any host that runs Docker images can run it. **All members' personal data must stay in the EU.**

There are two levels of "EU":

- **EU company with EU data centres.** The data stays in the EU and the provider is outside US jurisdiction (the CLOUD Act). This is the preferred option.
- **US company with an EU region.** The data is stored in the EU, but the company is subject to US law, and transfers rely on the EU-US Data Privacy Framework. The EU General Court upheld that framework in September 2025, and an appeal to the Court of Justice is pending.

## Recommended paths

| Path                                                                                        | EU level                      | Suits                                             | Approx. cost per month         | Notes                                                                                                         |
| ------------------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| VPS (Hetzner, OVHcloud, Scaleway, Mikrus) + `docker compose`, optionally Coolify or Dokploy | EU company                    | Organisation with a technical volunteer           | €5–7                           | Default recommendation. OVHcloud and Scaleway have Warsaw regions. Mikrus data-centre location is unverified. |
| Elestio on Hetzner, OVHcloud or Scaleway                                                    | EU infrastructure             | Non-technical treasurer who wants backups handled | $11–17                         | Requires an Elestio catalog listing                                                                           |
| PikaPods (EU region)                                                                        | Stated EU storage; unverified | Non-technical treasurer                           | from ~$2                       | Requires a catalog listing; 20% revenue share to authors                                                      |
| Azure Poland Central with the Microsoft nonprofit grant                                     | US company, EU region         | Registered association validated by TechSoup      | 0 in cash ($2,000/year credit) | Needs a credit card on file; harder to set up                                                                 |
| Railway, EU West (Amsterdam)                                                                | US company, EU region         | Only if US jurisdiction is acceptable             | $5–10                          | Self-service DPA; Railway's own processing is mainly in the US                                                |

## Not recommended

- **Render free:** the database is deleted 30 days after creation and the web service sleeps.
- **Supabase free:** projects pause after a week without activity.
- **Koyeb free:** availability for new accounts is unclear after Mistral AI agreed to acquire Koyeb (February 2026).
- **Oracle Always Free:** limits were cut on 2026-08-18 and idle instances can be reclaimed.
- **Azure App Service F1:** no custom domains, and Linux code apps are not available on the free tier.
- **Vercel Hobby:** limited to personal, non-commercial use, and Vercel is a US company with a global edge network.

## What the app must provide for easy hosting

- A multi-architecture image (amd64 and arm64) on GHCR. It runs as non-root, is configured only through environment variables, and exposes `/healthz`.
- Migrations on start when a flag is set, and a first-run screen that creates the first Operator account. Until packaging brings that screen (D57), an install is set up from a shell with `npm run db:migrate:deploy` and then `npm run setup`, which creates the Organization, its Rate and the first Operator ([development guide](development.md#set-up-a-real-install)). It needs the dev dependencies, as the demo seed does.
- Works within 512 MB of memory. No services beyond PostgreSQL.
- No mandatory email server: an Operator can generate password-reset links.
- A built-in backup command and a documented restore drill.
- Deployment files: `compose.yaml`, a Coolify-compatible compose file, and later Railway, Elestio and PikaPods listings.
- A GDPR section in the self-hosting docs: choosing an EU host, signing a data processing agreement ("umowa powierzenia"), and a record of processing activities ("rejestr czynności przetwarzania").
