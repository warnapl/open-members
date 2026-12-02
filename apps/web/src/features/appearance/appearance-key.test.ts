import { describe, expect, it } from "vitest";
import { appearanceKey } from "./appearance-key";

describe("appearanceKey", () => {
  it("is 16 hex characters and stable for one account", async () => {
    const key = await appearanceKey("user_kuba");
    expect(key).toMatch(/^[0-9a-f]{16}$/);
    expect(await appearanceKey("user_kuba")).toBe(key);
  });

  it("differs between accounts", async () => {
    expect(await appearanceKey("user_kuba")).not.toBe(await appearanceKey("user_ewa"));
  });

  it("never contains the raw user id", async () => {
    // A 16-hex id is the one shape that could be mistaken for its own key.
    const userId = "0123456789abcdef";
    expect(await appearanceKey(userId)).not.toBe(userId);
    expect(await appearanceKey("user_kuba")).not.toContain("kuba");
  });

  it("is the truncated SHA-256 of the prefixed user id", async () => {
    const { createHash } = await import("node:crypto");
    const expected = createHash("sha256").update("appearance:user_kuba").digest("hex").slice(0, 16);
    expect(await appearanceKey("user_kuba")).toBe(expected);
  });
});
