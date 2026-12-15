// The setup command's own Prisma client (engineering standards, Data and migrations: the
// setup command is one of the two entries outside Next.js that create a client). Apart from
// the entry, only the setup integration test uses it, for a database that never ran the
// migrations. Relative imports only: jiti does not read the `@/` alias.
import { PrismaPg } from "@prisma/adapter-pg";
import type { SetupDatabase } from "../src/features/setup/cli";
import { checkSetupDatabase, runSetup } from "../src/features/setup/run-setup";
import { PrismaClient } from "../src/generated/prisma/client";

/** A connection to `databaseUrl` with setup's checks and write. */
export function openSetupDatabase(databaseUrl: string): SetupDatabase {
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  return {
    check: (migrationNames) => checkSetupDatabase(client, migrationNames),
    write: (input, now) => runSetup(client, input, now),
    close: () => client.$disconnect(),
  };
}
