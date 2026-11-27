import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { isCloudflareRuntime, serverEnv } from "./env";

const workerClients = new WeakMap<object, PrismaClient>();
const globalForPrisma = globalThis as typeof globalThis & { prisma?: PrismaClient };
let nodeClient: PrismaClient | undefined;

function createPrismaClient(connectionString: string): PrismaClient {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

function getClient(): PrismaClient {
  if (isCloudflareRuntime(process.env)) {
    const { ctx, env } = getCloudflareContext();
    const existing = workerClients.get(ctx);
    if (existing) return existing;

    // Hyperdrive owns the upstream pool. A Worker's sockets belong to the current request.
    const binding = "HYPERDRIVE" in env ? env.HYPERDRIVE : undefined;
    if (
      !binding ||
      typeof binding !== "object" ||
      !("connectionString" in binding) ||
      typeof binding.connectionString !== "string"
    ) {
      throw new Error("HYPERDRIVE must provide a PostgreSQL connection string.");
    }
    const client = createPrismaClient(binding.connectionString);
    workerClients.set(ctx, client);
    return client;
  }

  const connectionString = serverEnv().DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required.");
  nodeClient ??= globalForPrisma.prisma ?? createPrismaClient(connectionString);
  if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = nodeClient;
  return nodeClient;
}

/** The client an interactive `db.$transaction(async (tx) => …)` callback receives. */
export type DbTransaction = Parameters<Parameters<typeof db.$transaction>[0]>[0];

// Keep the existing Prisma interface for queries and Better Auth while resolving it per request.
export const db = new Proxy({} as PrismaClient, {
  get(_target, key: keyof PrismaClient) {
    const client = getClient();
    const value = client[key];
    return typeof value === "function" ? value.bind(client) : value;
  },
});
