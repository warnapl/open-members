// Moves implemented story specs from .ai/specs into .ai/specs/implemented and rewrites
// every reference to them, so links keep working. Choosing which specs are implemented
// needs the tracker and is the job of the om-ai-context-maintenance extension in
// .ai/skills; this script only does the mechanical part.
//
// Usage:
//   node scripts/specs/move-implemented.mjs [--dry-run] <spec-file-name>...
//   node scripts/specs/move-implemented.mjs --check
//
// A name is a dated spec at the top of .ai/specs, e.g. 2026-11-23-access-sign-in.md.
// --check only reports references to dated specs that point at a missing file.
//
// Run records under .ai/runs are history and are left as written. Vendored skills under
// .agents and .claude never name a dated spec. This folder holds example paths in its tests.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const SPECS_DIR = ".ai/specs";
export const IMPLEMENTED_DIR = ".ai/specs/implemented";

const DATED_SPEC = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const SKIPPED_PREFIXES = [".ai/runs/", ".agents/", ".claude/", "scripts/specs/"];
const TEXT_FILE = /\.(md|mdx|mjs|cjs|js|jsx|ts|tsx|json|ya?ml)$/i;

// A repo-root path to a dated spec, e.g. `.ai/specs/2026-11-23-access-sign-in.md`, not
// preceded by a path character (so `../specs/…` or `x.ai/specs/…` do not match).
const ROOT_SPEC_PATH =
  /(?<![\w./-])\.ai\/specs\/(?:implemented\/)?\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.md/g;
// The target of an inline Markdown link or image: `](target` up to `)` or whitespace.
const INLINE_LINK = /(\]\()([^)\s]+)/g;
// The target of a reference definition: `[label]: target`.
const REFERENCE_LINK = /^([ \t]*\[[^\]\n]+\]:[ \t]+)(\S+)/gm;

/** @param {string} name */
export function isDatedSpecName(name) {
  return DATED_SPEC.test(name);
}

/** @param {string} target */
function isRelativeTarget(target) {
  return !/^[a-z][a-z0-9+.-]*:/i.test(target) && !/^[#/<]/.test(target);
}

/**
 * Splits `a/b.md#x` into the path and the `#x` or `?x` suffix.
 * @param {string} target
 */
function splitSuffix(target) {
  const at = target.search(/[#?]/);
  return at === -1 ? [target, ""] : [target.slice(0, at), target.slice(at)];
}

/**
 * Resolves a relative link target written in `file` to a repo-relative path, or
 * returns null when it leaves the repository.
 * @param {string} file
 * @param {string} target
 */
function resolveTarget(file, target) {
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), target));
  return resolved.startsWith("../") || resolved === ".." ? null : resolved;
}

/**
 * Rewrites the references in one file's content after some specs move.
 *
 * `from` is where the file lived, `to` where it lives now (the same path unless the file
 * is itself a moved spec). `moved` maps each moved spec's old repo path to its new one.
 * Relative links are resolved from `from` and rewritten relative to `to`; links that
 * neither moved nor changed base are left exactly as written.
 *
 * @param {string} content
 * @param {{ from: string, to: string, moved: ReadonlyMap<string, string> }} change
 */
export function rewriteReferences(content, { from, to, moved }) {
  /** @param {string} target */
  const relink = (target) => {
    if (!isRelativeTarget(target)) return target;
    const [pathPart, suffix] = splitSuffix(target);
    if (pathPart === "") return target;
    const resolved = resolveTarget(from, pathPart);
    if (resolved === null) return target;
    const destination = moved.get(resolved) ?? resolved;
    if (from === to && destination === resolved) return target;
    // path.relative drops a trailing slash, so a link to a folder gets it back here.
    const trailingSlash = pathPart.endsWith("/") ? "/" : "";
    const relative = path.posix.relative(path.posix.dirname(to), destination) || ".";
    return relative + trailingSlash + suffix;
  };

  const linked = content
    .replace(INLINE_LINK, (_, open, target) => open + relink(target))
    .replace(REFERENCE_LINK, (_, label, target) => label + relink(target));
  return linked.replace(ROOT_SPEC_PATH, (match) => moved.get(match) ?? match);
}

/**
 * Lists the references to dated specs in `content` that point at a missing file.
 * @param {string} content
 * @param {string} file repo-relative path of the file the content comes from
 * @param {(repoPath: string) => boolean} exists
 */
export function brokenSpecReferences(content, file, exists) {
  const broken = new Set();
  for (const match of content.matchAll(ROOT_SPEC_PATH)) {
    if (!exists(match[0])) broken.add(match[0]);
  }
  for (const pattern of [INLINE_LINK, REFERENCE_LINK]) {
    for (const match of content.matchAll(pattern)) {
      const target = match[2];
      if (!isRelativeTarget(target)) continue;
      const [pathPart] = splitSuffix(target);
      const resolved = pathPart && resolveTarget(file, pathPart);
      if (!resolved || !resolved.startsWith(`${SPECS_DIR}/`)) continue;
      if (!isDatedSpecName(path.posix.basename(resolved))) continue;
      if (!exists(resolved)) broken.add(target);
    }
  }
  return [...broken];
}

/** @param {string} file */
export function isInScope(file) {
  return TEXT_FILE.test(file) && !SKIPPED_PREFIXES.some((prefix) => file.startsWith(prefix));
}

function trackedFiles() {
  return execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
    .split("\0")
    .filter((file) => file && isInScope(file) && existsSync(file));
}

function check() {
  let count = 0;
  for (const file of trackedFiles()) {
    for (const reference of brokenSpecReferences(readFileSync(file, "utf8"), file, existsSync)) {
      console.error(`${file}: broken spec reference ${reference}`);
      count += 1;
    }
  }
  return count;
}

/**
 * @param {string[]} names
 * @param {boolean} dryRun
 */
function move(names, dryRun) {
  const moved = new Map();
  for (const name of names) {
    const source = `${SPECS_DIR}/${name}`;
    if (!isDatedSpecName(name) || !existsSync(source)) {
      throw new Error(`Not a dated spec at the top of ${SPECS_DIR}: ${name}`);
    }
    moved.set(source, `${IMPLEMENTED_DIR}/${name}`);
  }

  const writes = [];
  for (const file of trackedFiles()) {
    const content = readFileSync(file, "utf8");
    const to = moved.get(file) ?? file;
    const rewritten = rewriteReferences(content, { from: file, to, moved });
    if (rewritten !== content) writes.push({ file: to, content: rewritten });
  }

  for (const [source, destination] of moved) {
    console.log(`${dryRun ? "would move" : "move"} ${source} -> ${destination}`);
  }
  for (const { file } of writes) console.log(`${dryRun ? "would rewrite" : "rewrite"} ${file}`);
  if (dryRun) return;

  // Paths and names are validated above; git receives them as separate arguments.
  mkdirSync(IMPLEMENTED_DIR, { recursive: true });
  for (const [source, destination] of moved) {
    execFileSync("git", ["mv", source, destination], { stdio: "inherit" });
  }
  for (const { file, content } of writes) writeFileSync(file, content);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2);
  if (args.includes("--check")) {
    const count = check();
    if (count > 0) process.exit(1);
    console.log("All references to dated specs resolve.");
  } else {
    const dryRun = args.includes("--dry-run");
    const names = args.filter((arg) => !arg.startsWith("--"));
    if (names.length === 0) {
      console.error(
        "Usage: node scripts/specs/move-implemented.mjs [--dry-run] <spec-file-name>...\n" +
          "       node scripts/specs/move-implemented.mjs --check",
      );
      process.exit(2);
    }
    move(names, dryRun);
    if (!dryRun && check() > 0) process.exit(1);
  }
}
