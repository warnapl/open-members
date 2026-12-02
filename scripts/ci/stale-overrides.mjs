// Fails when an npm override in the root package.json is no longer needed (ADR-0001, Security
// overrides). An override pins a transitive package to a patched version that its parent does
// not yet ask for. Once every package that depends on it asks for that version or newer, the
// override only holds future releases back, and nothing else ever removes it.
//
// It reads the lockfile, which records each package's own declared ranges, so it fires on the
// pull request that upgrades the parent: that is where the override should go.
//
// Usage: node scripts/ci/stale-overrides.mjs
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

/**
 * @typedef {{ name: string, parent: string | null, version: string }} OverrideRule
 * @typedef {{ name?: string, dependencies?: Record<string, string>,
 *   optionalDependencies?: Record<string, string>, peerDependencies?: Record<string, string> }} LockEntry
 */

/**
 * The root `overrides` as rules: `{ "effect": "3.22.5" }` for every dependent, and
 * `{ "miniflare": { "ws": "8.23.1" } }` for `ws` under `miniflare` only.
 *
 * @param {Record<string, unknown>} overrides
 * @returns {OverrideRule[]}
 */
export function overrideRules(overrides) {
  /** @type {OverrideRule[]} */
  const rules = [];
  for (const [key, value] of Object.entries(overrides)) {
    if (typeof value === "string") {
      rules.push({ name: key, parent: null, version: value });
      continue;
    }
    if (value === null || typeof value !== "object") {
      throw new Error(`Cannot read the override for ${key}.`);
    }
    for (const [name, version] of Object.entries(value)) {
      if (typeof version !== "string") {
        throw new Error(
          `Cannot read the override for ${name} under ${key}; nest it one level only.`,
        );
      }
      // "." overrides the parent itself.
      rules.push(
        name === "." ? { name: key, parent: null, version } : { name, parent: key, version },
      );
    }
  }
  return rules;
}

/**
 * The lowest version a declared range allows, as [major, minor, patch]. Prerelease tags are
 * ignored. Throws for a range it cannot read, so a new kind of override gets a look.
 *
 * @param {string} range
 * @returns {[number, number, number]}
 */
export function minVersion(range) {
  /** @type {[number, number, number] | null} */
  let lowest = null;
  for (const alternative of range.split("||")) {
    const first =
      alternative
        .trim()
        .replace(/^npm:(@[^/]+\/)?[^@]+@/, "")
        .split(/\s+/)[0] ?? "";
    /** @type {[number, number, number]} */
    let version;
    if (first === "" || first === "*" || /^[xX]$/.test(first) || first.startsWith("<")) {
      version = [0, 0, 0];
    } else {
      const match = /^(?:>=|>|=|\^|~)?v?(\d+)(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?/.exec(first);
      if (!match) throw new Error(`Cannot read the range "${range}".`);
      const part = (/** @type {string | undefined} */ text) =>
        text && /^\d+$/.test(text) ? Number(text) : 0;
      version = [part(match[1]), part(match[2]), part(match[3])];
    }
    if (lowest === null || compare(version, lowest) < 0) lowest = version;
  }
  return lowest ?? [0, 0, 0];
}

/**
 * @param {readonly number[]} left
 * @param {readonly number[]} right
 */
function compare(left, right) {
  for (let index = 0; index < 3; index++) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

/**
 * A lockfile entry's package name: its `name`, else the path after the last `node_modules/`.
 *
 * @param {string} path
 * @param {LockEntry} entry
 */
function packageName(path, entry) {
  return entry.name ?? path.slice(path.lastIndexOf("node_modules/") + "node_modules/".length);
}

/**
 * The overrides no longer needed, each with the reason in words.
 *
 * @param {Record<string, unknown>} overrides
 * @param {Record<string, LockEntry>} lockPackages `packages` of package-lock.json
 * @returns {{ rule: OverrideRule, reason: string }[]}
 */
export function staleOverrides(overrides, lockPackages) {
  /** @type {{ rule: OverrideRule, reason: string }[]} */
  const stale = [];
  for (const rule of overrideRules(overrides)) {
    const target = minVersion(rule.version);
    /** @type {{ dependent: string, range: string }[]} */
    const declared = [];
    for (const [path, entry] of Object.entries(lockPackages)) {
      if (path === "") continue;
      const dependent = packageName(path, entry);
      if (rule.parent !== null && dependent !== rule.parent) continue;
      const range =
        entry.dependencies?.[rule.name] ??
        entry.optionalDependencies?.[rule.name] ??
        entry.peerDependencies?.[rule.name];
      if (range !== undefined) declared.push({ dependent, range });
    }
    const where = rule.parent === null ? "" : ` under ${rule.parent}`;
    if (declared.length === 0) {
      stale.push({ rule, reason: `nothing depends on ${rule.name}${where} any more` });
      continue;
    }
    if (declared.every(({ range }) => compare(minVersion(range), target) >= 0)) {
      const asks = [
        ...new Set(declared.map(({ dependent, range }) => `${dependent} asks for ${range}`)),
      ];
      stale.push({ rule, reason: `${asks.join(", ")}, which already includes ${rule.version}` });
    }
  }
  return stale;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const manifest = JSON.parse(readFileSync("package.json", "utf8"));
  const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
  const overrides = manifest.overrides ?? {};
  const stale = staleOverrides(overrides, lock.packages ?? {});
  for (const { rule, reason } of stale) {
    const where = rule.parent === null ? "" : ` (under ${rule.parent})`;
    console.error(
      `Override ${rule.name}@${rule.version}${where} is no longer needed: ${reason}. ` +
        "Remove it from package.json and from ADR-0001's Security overrides, then run npm install.",
    );
  }
  if (stale.length > 0) process.exit(1);
  console.log(`${overrideRules(overrides).length} npm overrides, all still needed.`);
}
