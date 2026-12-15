import { describe, expect, it } from "vitest";
import { compareMigrations, SetupRefusedError } from "./run-setup";

const COMMITTED = ["20261123_a", "20261124_b"];
const applied = (name: string) => ({ name, finished: true, rolledBack: false });

describe("compareMigrations", () => {
  it("accepts a database with exactly the committed migrations", () => {
    expect(compareMigrations(COMMITTED, COMMITTED.map(applied))).toBe("ok");
  });

  it("finds a missing migration", () => {
    expect(compareMigrations(COMMITTED, [applied("20261123_a")])).toBe("setup.not_migrated");
    expect(compareMigrations(COMMITTED, [])).toBe("setup.not_migrated");
  });

  it("finds a migration the code does not know, even beside a missing one", () => {
    expect(compareMigrations(COMMITTED, [...COMMITTED.map(applied), applied("20261125_c")])).toBe(
      "setup.database_newer",
    );
    expect(compareMigrations(COMMITTED, [applied("20261123_a"), applied("20261125_c")])).toBe(
      "setup.database_newer",
    );
  });

  it("does not count a rolled-back or unfinished migration as applied", () => {
    const rows = [
      applied("20261123_a"),
      { name: "20261124_b", finished: true, rolledBack: true },
      { name: "20261124_b", finished: false, rolledBack: false },
    ];
    expect(compareMigrations(COMMITTED, rows)).toBe("setup.not_migrated");
  });

  it("counts a migration rolled back and then finished again as applied", () => {
    const rows = [
      applied("20261123_a"),
      { name: "20261124_b", finished: false, rolledBack: true },
      applied("20261124_b"),
    ];
    expect(compareMigrations(COMMITTED, rows)).toBe("ok");
  });

  it("ignores an unknown migration that never finished", () => {
    const rows = [...COMMITTED.map(applied), { name: "x", finished: false, rolledBack: false }];
    expect(compareMigrations(COMMITTED, rows)).toBe("ok");
  });
});

describe("SetupRefusedError", () => {
  it("names what it found, never a value", () => {
    expect(
      new SetupRefusedError({ code: "setup.already_set_up", found: "organization" }).message,
    ).toBe("setup.already_set_up: organization");
    expect(new SetupRefusedError({ code: "setup.not_migrated" }).message).toBe(
      "setup.not_migrated",
    );
  });
});
