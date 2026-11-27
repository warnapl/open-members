import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Stand-ins for the adapter, the generated client and the OpenNext request context, so the
// client selection in db.ts runs without PostgreSQL or a Worker.
const mocks = vi.hoisted(() => ({
  getCloudflareContext: vi.fn(),
  adapters: [] as string[],
}));

vi.mock("@opennextjs/cloudflare", () => ({
  getCloudflareContext: mocks.getCloudflareContext,
}));

vi.mock("@prisma/adapter-pg", () => ({
  PrismaPg: class {
    readonly connectionString: string;
    constructor({ connectionString }: { connectionString: string }) {
      this.connectionString = connectionString;
      mocks.adapters.push(connectionString);
    }
  },
}));

vi.mock("@/generated/prisma/client", () => ({
  PrismaClient: class {
    readonly adapter: { connectionString: string };
    readonly member = { findMany: () => "members" };
    constructor({ adapter }: { adapter: { connectionString: string } }) {
      this.adapter = adapter;
    }
    $connectionString() {
      return this.adapter.connectionString;
    }
  },
}));

const nodeEnv = {
  BETTER_AUTH_SECRET: "a-test-secret-that-is-at-least-32-characters-long",
  BETTER_AUTH_URL: "http://localhost:3000",
  OPEN_MEMBERS_ORG_SLUG: "klub-gumowej-kaczki",
};

type TestClient = { $connectionString(): string; member: { findMany(): string } };

// Returns the module, not `db`: resolving a promise with the proxy would read its `then`
// and resolve a client before the test has set up the request context.
async function loadDb(env: Record<string, string | undefined>): Promise<{ db: TestClient }> {
  for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value);
  vi.resetModules();
  return (await import("./db")) as unknown as { db: TestClient };
}

function hyperdrive(binding: unknown, ctx: object = {}) {
  mocks.getCloudflareContext.mockReturnValue({ ctx, env: { HYPERDRIVE: binding } });
}

beforeEach(() => {
  mocks.adapters.length = 0;
  mocks.getCloudflareContext.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  delete (globalThis as { prisma?: unknown }).prisma;
});

describe("db on Node", () => {
  it("builds one client from DATABASE_URL and reuses it", async () => {
    const { db } = await loadDb({
      ...nodeEnv,
      OPEN_MEMBERS_RUNTIME: undefined,
      DATABASE_URL: "postgresql://node:node@localhost:5432/node",
    });

    expect(db.$connectionString()).toBe("postgresql://node:node@localhost:5432/node");
    expect(db.member.findMany()).toBe("members");
    expect(mocks.adapters).toEqual(["postgresql://node:node@localhost:5432/node"]);
    expect(mocks.getCloudflareContext).not.toHaveBeenCalled();
  });

  it("refuses to connect without DATABASE_URL", async () => {
    const { db } = await loadDb({ ...nodeEnv, OPEN_MEMBERS_RUNTIME: undefined, DATABASE_URL: "" });

    expect(() => db.member).toThrow(/DATABASE_URL/);
    expect(mocks.adapters).toEqual([]);
  });
});

describe("db on a Cloudflare Worker", () => {
  const workerEnv = { ...nodeEnv, OPEN_MEMBERS_RUNTIME: "cloudflare", DATABASE_URL: undefined };

  it("connects through the Hyperdrive binding, never DATABASE_URL", async () => {
    const { db } = await loadDb({
      ...workerEnv,
      DATABASE_URL: "postgresql://ignored:ignored@localhost:5432/ignored",
    });
    hyperdrive({ connectionString: "postgresql://hyperdrive@hyperdrive.local:5432/demo" });

    expect(db.$connectionString()).toBe("postgresql://hyperdrive@hyperdrive.local:5432/demo");
    expect(mocks.adapters).toEqual(["postgresql://hyperdrive@hyperdrive.local:5432/demo"]);
  });

  it("keeps one client per request and creates a new one for the next request", async () => {
    const { db } = await loadDb(workerEnv);
    const first = {};
    hyperdrive({ connectionString: "postgresql://hyperdrive@hyperdrive.local:5432/demo" }, first);

    db.member.findMany();
    db.$connectionString();
    expect(mocks.adapters).toHaveLength(1);

    hyperdrive({ connectionString: "postgresql://hyperdrive@hyperdrive.local:5432/demo" }, {});
    db.member.findMany();
    expect(mocks.adapters).toHaveLength(2);

    hyperdrive({ connectionString: "postgresql://hyperdrive@hyperdrive.local:5432/demo" }, first);
    db.member.findMany();
    expect(mocks.adapters).toHaveLength(2);
  });

  it.each([
    ["is missing", undefined],
    ["is not an object", "postgresql://hyperdrive@hyperdrive.local:5432/demo"],
    ["has no connection string", {}],
    ["has a non-string connection string", { connectionString: 42 }],
  ])("throws when the HYPERDRIVE binding %s", async (_case, binding) => {
    const { db } = await loadDb(workerEnv);
    hyperdrive(binding);

    expect(() => db.member).toThrow("HYPERDRIVE must provide a PostgreSQL connection string.");
    expect(mocks.adapters).toEqual([]);
  });
});

describe("the db proxy", () => {
  it("binds methods to the resolved client", async () => {
    const { db } = await loadDb({
      ...nodeEnv,
      OPEN_MEMBERS_RUNTIME: undefined,
      DATABASE_URL: "postgresql://node:node@localhost:5432/node",
    });
    const { $connectionString } = db;

    expect($connectionString()).toBe("postgresql://node:node@localhost:5432/node");
  });
});
