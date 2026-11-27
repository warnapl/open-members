import { describe, expect, it } from "vitest";
import { parseServerEnv } from "./env";

const valid = {
  DATABASE_URL: "postgresql://user:pass@localhost:5432/db",
  BETTER_AUTH_SECRET: "a-test-secret-that-is-at-least-32-characters-long",
  BETTER_AUTH_URL: "http://localhost:3000",
  OPEN_MEMBERS_ORG_SLUG: "klub-gumowej-kaczki",
};

describe("parseServerEnv", () => {
  it("accepts a complete configuration and leaves the proxy untrusted by default", () => {
    const env = parseServerEnv(valid);

    expect(env.OPEN_MEMBERS_ORG_SLUG).toBe("klub-gumowej-kaczki");
    expect(env.OPEN_MEMBERS_TRUST_PROXY).toBe(false);
  });

  it("requires a database URL on Node and accepts a Hyperdrive-backed Worker", () => {
    const source = { ...valid, DATABASE_URL: undefined };
    expect(() => parseServerEnv(source)).toThrow(/DATABASE_URL/);
    expect(parseServerEnv({ ...source, OPEN_MEMBERS_RUNTIME: "cloudflare" })).toMatchObject({
      OPEN_MEMBERS_ORG_SLUG: valid.OPEN_MEMBERS_ORG_SLUG,
    });
  });

  it('trusts the proxy only when OPEN_MEMBERS_TRUST_PROXY is "1"', () => {
    expect(
      parseServerEnv({ ...valid, OPEN_MEMBERS_TRUST_PROXY: "1" }).OPEN_MEMBERS_TRUST_PROXY,
    ).toBe(true);
    expect(
      parseServerEnv({ ...valid, OPEN_MEMBERS_TRUST_PROXY: "0" }).OPEN_MEMBERS_TRUST_PROXY,
    ).toBe(false);
    expect(
      parseServerEnv({ ...valid, OPEN_MEMBERS_TRUST_PROXY: "" }).OPEN_MEMBERS_TRUST_PROXY,
    ).toBe(false);
    expect(() => parseServerEnv({ ...valid, OPEN_MEMBERS_TRUST_PROXY: "true" })).toThrow(
      /OPEN_MEMBERS_TRUST_PROXY/,
    );
  });

  it("requires the Organization slug", () => {
    expect(() => parseServerEnv({ ...valid, OPEN_MEMBERS_ORG_SLUG: undefined })).toThrow(
      /OPEN_MEMBERS_ORG_SLUG/,
    );
  });

  it.each(["Klub", "klub gumowej", "-klub", "klub-", ""])("rejects the slug %j", (slug) => {
    expect(() => parseServerEnv({ ...valid, OPEN_MEMBERS_ORG_SLUG: slug })).toThrow(
      /OPEN_MEMBERS_ORG_SLUG/,
    );
  });

  it("names the variable but never echoes its value", () => {
    const secret = "too-short-secret-value";

    expect(() => parseServerEnv({ ...valid, BETTER_AUTH_SECRET: secret })).toThrow(
      /BETTER_AUTH_SECRET/,
    );
    expect(() => parseServerEnv({ ...valid, BETTER_AUTH_SECRET: secret })).not.toThrow(secret);
  });
});
