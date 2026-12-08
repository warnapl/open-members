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
  const NAMES = ["OM_SETUP_TEST_A", "OM_SETUP_TEST_B", "OM_SETUP_TEST_C"];

  afterEach(() => {
    for (const name of NAMES) delete process.env[name];
  });

  it("prefers set variables, then .env.local, then .env, as the app does", () => {
    writeFileSync(path.join(root, ".env.local"), "OM_SETUP_TEST_A=local\nOM_SETUP_TEST_B=local\n");
    writeFileSync(
      path.join(root, ".env"),
      "OM_SETUP_TEST_A=env\nOM_SETUP_TEST_B=env\nOM_SETUP_TEST_C=env\n",
    );
    process.env.OM_SETUP_TEST_A = "set";

    const env = loadInstallEnv(root);

    expect(env).toBe(process.env);
    expect(env).toMatchObject({
      OM_SETUP_TEST_A: "set",
      OM_SETUP_TEST_B: "local",
      OM_SETUP_TEST_C: "env",
    });
  });

  it("skips the files that do not exist", () => {
    expect(loadInstallEnv(path.join(root, "missing")).OM_SETUP_TEST_C).toBeUndefined();
  });

  it.runIf(process.platform === "win32")(
    "lets a variable set in another letter case win on Windows, as it does for the app",
    () => {
      writeFileSync(path.join(root, ".env"), "OM_SETUP_TEST_A=env\n");
      process.env.om_setup_test_a = "set";

      expect(loadInstallEnv(root).OM_SETUP_TEST_A).toBe("set");
    },
  );
});

describe("listMigrationNames", () => {
  it("lists the migration directories by name and skips files", () => {
    mkdirSync(path.join(root, "20261124_b"));
    mkdirSync(path.join(root, "20261123_a"));
    writeFileSync(path.join(root, "migration_lock.toml"), "");

    expect(listMigrationNames(root)).toEqual(["20261123_a", "20261124_b"]);
  });
});
