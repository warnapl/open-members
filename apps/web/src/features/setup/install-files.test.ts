import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { listMigrationNames, loadInstallEnv } from "./install-files";

let root: string;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "setup-install-files-"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe("loadInstallEnv", () => {
  it("prefers set variables, then .env.local, then .env", () => {
    writeFileSync(path.join(root, ".env.local"), "A=local\nB=local\n");
    writeFileSync(path.join(root, ".env"), "A=env\nB=env\nC=env\n");

    const env = loadInstallEnv(root, { A: "set" });

    expect(env).toMatchObject({ A: "set", B: "local", C: "env" });
  });

  it("reads only what exists and leaves the given environment untouched", () => {
    writeFileSync(path.join(root, ".env"), "C=env\n");
    const given = { A: "set" };

    expect(loadInstallEnv(root, given)).toEqual({ A: "set", C: "env" });
    expect(given).toEqual({ A: "set" });
    expect(loadInstallEnv(path.join(root, "missing"), given)).toEqual({ A: "set" });
  });
});

describe("listMigrationNames", () => {
  it("lists the migration directories by name and skips files", () => {
    mkdirSync(path.join(root, "20261124_b"));
    mkdirSync(path.join(root, "20261123_a"));
    writeFileSync(path.join(root, "migration_lock.toml"), "");

    expect(listMigrationNames(root)).toEqual(["20261123_a", "20261124_b"]);
  });
});
