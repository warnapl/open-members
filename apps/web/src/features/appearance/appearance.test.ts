import { describe, expect, it, vi } from "vitest";
import {
  type AppearanceHost,
  appearanceAnnouncement,
  isWorkspacePath,
  nextAppearance,
  parseStoredAppearance,
  pressAppearance,
  readAppearance,
  setAppearance,
  syncAppearance,
} from "./appearance";
import { APPEARANCE_SCRIPT } from "./appearance-script";

function fakeStorage(initial: Record<string, string> = {}) {
  const items = new Map(Object.entries(initial));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

function fakeRoot() {
  const attributes = new Map<string, string>();
  return {
    attributes,
    getAttribute: (name: string) => attributes.get(name) ?? null,
    setAttribute: (name: string, value: string) => void attributes.set(name, value),
    removeAttribute: (name: string) => void attributes.delete(name),
  };
}

const throwingStorage = () => {
  throw new Error("SecurityError: storage is blocked");
};

describe("the appearance cycle", () => {
  it("steps Jasny → Ciemny → Systemowy → Jasny, so the first press from Systemowy is Jasny", () => {
    expect(nextAppearance("system")).toBe("light");
    expect(nextAppearance("light")).toBe("dark");
    expect(nextAppearance("dark")).toBe("system");
  });

  it("reads only an explicit light or dark as a choice", () => {
    expect(parseStoredAppearance("light")).toBe("light");
    expect(parseStoredAppearance("dark")).toBe("dark");
    for (const value of [null, undefined, "", "system", "DARK", "dark;", "<script>"]) {
      expect(parseStoredAppearance(value)).toBe("system");
    }
  });

  it("announces the choice in lower case", () => {
    expect(appearanceAnnouncement("light")).toBe("Wygląd: jasny");
    expect(appearanceAnnouncement("dark")).toBe("Wygląd: ciemny");
    expect(appearanceAnnouncement("system")).toBe("Wygląd: systemowy");
  });
});

const WORKSPACE_PATHS = ["/me", "/me/payments", "/backoffice", "/backoffice/members"];
const OTHER_PATHS = [
  "/members",
  "/meetings",
  "/mebel",
  "/backofficex",
  "/sign-in",
  "/no-membership",
  "/",
];

describe("isWorkspacePath", () => {
  it.each(WORKSPACE_PATHS)("%s is a workspace", (p) => expect(isWorkspacePath(p)).toBe(true));

  it.each(OTHER_PATHS)("%s is not a workspace", (p) => expect(isWorkspacePath(p)).toBe(false));
});

describe("setAppearance", () => {
  it("stores, applies and dispatches a choice, and Systemowy forgets it", () => {
    const storage = fakeStorage();
    const root = fakeRoot();
    const dispatch = vi.fn();
    const host: AppearanceHost = { root, storage: () => storage, dispatch };

    setAppearance(host, "abc", "dark");
    expect(storage.items.get("om-appearance:abc")).toBe("dark");
    expect(root.attributes.get("data-theme")).toBe("dark");
    expect(dispatch).toHaveBeenLastCalledWith("dark");

    setAppearance(host, "abc", "system");
    expect(storage.items.has("om-appearance:abc")).toBe(false);
    expect(root.attributes.has("data-theme")).toBe(false);
    expect(dispatch).toHaveBeenLastCalledWith("system");
  });

  it("still applies the choice when storage throws", () => {
    const root = fakeRoot();
    setAppearance({ root, storage: throwingStorage }, "abc", "light");
    expect(root.attributes.get("data-theme")).toBe("light");
  });
});

describe("pressAppearance", () => {
  it("moves one step from the page's current choice, stores it and announces it", () => {
    const storage = fakeStorage();
    const root = fakeRoot();
    const dispatch = vi.fn();
    const host: AppearanceHost = { root, storage: () => storage, dispatch };

    expect(pressAppearance(host, "abc")).toBe("light");
    expect(storage.items.get("om-appearance:abc")).toBe("light");
    expect(root.attributes.get("data-theme")).toBe("light");
    expect(dispatch).toHaveBeenLastCalledWith("light");

    expect(pressAppearance(host, "abc")).toBe("dark");
    expect(pressAppearance(host, "abc")).toBe("system");
    expect(storage.items.has("om-appearance:abc")).toBe(false);
    expect(root.attributes.has("data-theme")).toBe(false);
    expect(dispatch).toHaveBeenCalledTimes(3);
  });

  it("keeps cycling when storage is blocked", () => {
    const root = fakeRoot();
    const host: AppearanceHost = { root, storage: throwingStorage };
    expect(pressAppearance(host, "abc")).toBe("light");
    expect(pressAppearance(host, "abc")).toBe("dark");
    expect(root.attributes.get("data-theme")).toBe("dark");
  });
});

describe("syncAppearance", () => {
  it("applies the account's choice and records it as the last account", () => {
    const storage = fakeStorage({ "om-appearance:abc": "light", "om-appearance:last": "xyz" });
    const root = fakeRoot();
    root.setAttribute("data-theme", "dark");

    expect(syncAppearance({ root, storage: () => storage }, "abc")).toBe("light");
    expect(root.attributes.get("data-theme")).toBe("light");
    expect(storage.items.get("om-appearance:last")).toBe("abc");
  });

  it("clears another account's choice when this account chose nothing", () => {
    const storage = fakeStorage({ "om-appearance:kuba": "dark" });
    const root = fakeRoot();
    root.setAttribute("data-theme", "dark");

    expect(syncAppearance({ root, storage: () => storage }, "ewa")).toBe("system");
    expect(root.attributes.has("data-theme")).toBe(false);
  });

  it("reads Systemowy and throws nothing when storage is blocked", () => {
    const root = fakeRoot();
    expect(readAppearance({ storage: throwingStorage }, "abc")).toBe("system");
    expect(syncAppearance({ root, storage: throwingStorage }, "abc")).toBe("system");
  });
});

describe("the head script", () => {
  /** Runs the script source against stubs for `location`, `localStorage` and `document`. */
  function runScript(path: string, storage: unknown) {
    const root = fakeRoot();
    const run = new Function("location", "localStorage", "document", APPEARANCE_SCRIPT);
    expect(() => run({ pathname: path }, storage, { documentElement: root })).not.toThrow();
    return root.attributes.get("data-theme");
  }

  const saved = (value: string) =>
    fakeStorage({ "om-appearance:last": "k1", "om-appearance:k1": value });

  it.each(["light", "dark"])("applies a saved %s choice on a workspace path", (value) => {
    expect(runScript("/me", saved(value))).toBe(value);
    expect(runScript("/backoffice/members", saved(value))).toBe(value);
  });

  it("applies on exactly the paths isWorkspacePath accepts", () => {
    // The script repeats the rule as a string literal, so the two must not drift apart.
    for (const path of [...WORKSPACE_PATHS, ...OTHER_PATHS]) {
      expect(runScript(path, saved("dark")), path).toBe(isWorkspacePath(path) ? "dark" : undefined);
    }
  });

  it("does nothing for a missing account, a missing choice or a tampered value", () => {
    expect(runScript("/me", fakeStorage())).toBeUndefined();
    expect(runScript("/me", fakeStorage({ "om-appearance:last": "k1" }))).toBeUndefined();
    for (const value of ["system", "", "dark;color:red", "<img src=x>"]) {
      expect(runScript("/me", saved(value))).toBeUndefined();
    }
  });

  it("does nothing and throws nothing when storage throws", () => {
    const blocked = { getItem: throwingStorage };
    expect(runScript("/me", blocked)).toBeUndefined();
  });

  it("is a static string with no interpolation left in it", () => {
    expect(APPEARANCE_SCRIPT).not.toMatch(/\$\{|undefined/);
    expect(APPEARANCE_SCRIPT).toContain('"om-appearance:last"');
  });
});
