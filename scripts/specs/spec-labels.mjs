// Keeps two issue labels in step with the specs (SDLC.md, Label state machine):
//
// - spec-approved: a spec on develop lists the issue on its `Issues:` line and its `Status:`
//   says Approved. `sync` adds it, clears spec-in-progress, and removes spec-approved from
//   issues that no approved spec lists any more.
// - spec-in-progress: applied by the spec-writing skills when writing starts (.ai/skills).
//   `closed-pr` removes it from the issues a spec pull request listed when that pull request
//   closes without merging.
//
// The .github/workflows/spec-labels.yml workflow runs it. It reads spec text as data only.
//
// Usage:
//   node scripts/specs/spec-labels.mjs sync [--dry-run]
//   node scripts/specs/spec-labels.mjs closed-pr <number> [--dry-run]
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const APPROVED = "spec-approved";
export const IN_PROGRESS = "spec-in-progress";
export const SPEC_DIRS = [".ai/specs", ".ai/specs/implemented"];

const DATED_SPEC = /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const ISSUES_LINE = /^(?:[-*][ \t]+)?Issues:[ \t]*(.*)$/m;
const STATUS_LINE = /^(?:[-*][ \t]+)?Status:[ \t]*(.*)$/m;
const ISSUE_LIST = /^#\d+(?:[ \t]*,[ \t]*#\d+)*$/;

/**
 * @typedef {{ path: string, issues: number[], approved: boolean }} Spec
 * @typedef {{ number: number, labels: string[] }} Issue
 * @typedef {{ issue: number, add: string[], remove: string[], comment: string }} Change
 */

/** @param {string} name */
export function isDatedSpecName(name) {
  return DATED_SPEC.test(name);
}

/**
 * Reads the `Issues:` and `Status:` lines from a spec's header, the part before its first
 * `## ` heading. Returns null for a spec without an `Issues:` line. Throws when the line is
 * there but is not a comma-separated list of `#N`, so a typo fails instead of labelling
 * nothing.
 *
 * @param {string} text
 * @returns {{ issues: number[], approved: boolean } | null}
 */
export function readSpecHeader(text) {
  const firstSection = text.search(/^## /m);
  const header = firstSection === -1 ? text : text.slice(0, firstSection);
  const issuesLine = ISSUES_LINE.exec(header);
  if (!issuesLine) return null;
  const list = (issuesLine[1] ?? "").trim();
  if (!ISSUE_LIST.test(list)) {
    throw new Error(
      `Cannot read the Issues line "${issuesLine[0].trim()}"; write "Issues: #12, #34".`,
    );
  }
  const issues = [...new Set(list.split(",").map((item) => Number(item.trim().slice(1))))];
  const status = (STATUS_LINE.exec(header)?.[1] ?? "").replace(/^[\s*_]+/, "");
  return { issues, approved: /^approved\b/i.test(status) };
}

/**
 * The label changes that make the issues match the specs on develop.
 *
 * @param {Spec[]} specs every spec with an `Issues:` line
 * @param {Issue[]} issues every issue that carries either label or is listed by an approved spec
 * @param {(specPath: string) => string} link
 * @returns {Change[]}
 */
export function planSync(specs, issues, link) {
  /** @type {Map<number, string[]>} */
  const approvedBy = new Map();
  for (const spec of specs) {
    if (!spec.approved) continue;
    for (const issue of spec.issues)
      approvedBy.set(issue, [...(approvedBy.get(issue) ?? []), spec.path]);
  }
  /** @type {Change[]} */
  const changes = [];
  for (const { number, labels } of [...issues].sort((a, b) => a.number - b.number)) {
    const specPaths = approvedBy.get(number);
    if (specPaths) {
      const add = labels.includes(APPROVED) ? [] : [APPROVED];
      const remove = labels.includes(IN_PROGRESS) ? [IN_PROGRESS] : [];
      if (add.length === 0 && remove.length === 0) continue;
      const list = specPaths.map((specPath) => `[\`${specPath}\`](${link(specPath)})`).join(", ");
      changes.push({
        issue: number,
        add,
        remove,
        comment: `🤖 Spec labels: \`${APPROVED}\`. An approved spec for this issue is on \`develop\`: ${list}.`,
      });
    } else if (labels.includes(APPROVED)) {
      changes.push({
        issue: number,
        add: [],
        remove: [APPROVED],
        comment: `🤖 Spec labels: removed \`${APPROVED}\`. No approved spec on \`develop\` lists this issue on its \`Issues:\` line any more.`,
      });
    }
  }
  return changes;
}

/**
 * The label changes after a spec pull request closes without merging: its issues lose
 * spec-in-progress.
 *
 * @param {number} pr
 * @param {Spec[]} specs the specs as the pull request left them
 * @param {Issue[]} issues the issues those specs list
 * @returns {Change[]}
 */
export function planClosedPr(pr, specs, issues) {
  const listed = new Set(specs.flatMap((spec) => spec.issues));
  return issues
    .filter(({ number, labels }) => listed.has(number) && labels.includes(IN_PROGRESS))
    .sort((a, b) => a.number - b.number)
    .map(({ number }) => ({
      issue: number,
      add: [],
      remove: [IN_PROGRESS],
      comment: `🤖 Spec labels: removed \`${IN_PROGRESS}\`. Spec pull request #${pr} was closed without merging.`,
    }));
}

/**
 * @param {string} specPath
 * @param {string} text
 * @returns {Spec | null}
 */
function toSpec(specPath, text) {
  try {
    const header = readSpecHeader(text);
    return header && { path: specPath, ...header };
  } catch (error) {
    throw new Error(`${specPath}: ${/** @type {Error} */ (error).message}`);
  }
}

/** @returns {Spec[]} */
export function readSpecsFromDisk(root = ".") {
  /** @type {Spec[]} */
  const specs = [];
  for (const dir of SPEC_DIRS) {
    /** @type {string[]} */
    let names;
    try {
      names = readdirSync(path.join(root, dir));
    } catch {
      continue;
    }
    for (const name of names.filter(isDatedSpecName).sort()) {
      const specPath = `${dir}/${name}`;
      const spec = toSpec(specPath, readFileSync(path.join(root, specPath), "utf8"));
      if (spec) specs.push(spec);
    }
  }
  return specs;
}

/** @param {string[]} args */
function gh(args) {
  return execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

function repository() {
  return (
    process.env.GITHUB_REPOSITORY ||
    gh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]).trim()
  );
}

/**
 * @param {string} repo
 * @param {number} number
 * @returns {Issue | null} null for a number that is not an issue
 */
function readIssue(repo, number) {
  try {
    const data = JSON.parse(gh(["api", `repos/${repo}/issues/${number}`]));
    if (data.pull_request) return null;
    return {
      number,
      labels: data.labels.map((/** @type {{ name: string }} */ label) => label.name),
    };
  } catch {
    return null;
  }
}

/**
 * @param {string} repo
 * @param {string} label
 * @returns {Issue[]}
 */
function issuesWithLabel(repo, label) {
  const json = gh([
    "issue",
    "list",
    "--repo",
    repo,
    "--state",
    "all",
    "--label",
    label,
    "--limit",
    "1000",
    "--json",
    "number,labels",
  ]);
  return JSON.parse(json).map(
    (/** @type {{ number: number, labels: { name: string }[] }} */ issue) => ({
      number: issue.number,
      labels: issue.labels.map((item) => item.name),
    }),
  );
}

/**
 * @param {string} repo
 * @param {Change[]} changes
 * @param {boolean} dryRun
 */
function apply(repo, changes, dryRun) {
  for (const change of changes) {
    const summary = [
      ...change.add.map((label) => `+${label}`),
      ...change.remove.map((label) => `-${label}`),
    ].join(" ");
    console.log(`${dryRun ? "DRY-RUN: " : ""}#${change.issue} ${summary}`);
    if (dryRun) continue;
    // REST, as the label guards in .ai/trackers/github.md do.
    const issuePath = `repos/${repo}/issues/${change.issue}`;
    for (const label of change.add)
      gh(["api", "-X", "POST", `${issuePath}/labels`, "-f", `labels[]=${label}`]);
    for (const label of change.remove) gh(["api", "-X", "DELETE", `${issuePath}/labels/${label}`]);
    gh(["api", "-X", "POST", `${issuePath}/comments`, "-f", `body=${change.comment}`]);
  }
  if (changes.length === 0) console.log("Labels already match the specs.");
}

/**
 * @param {Spec[]} specs
 * @param {string} repo
 * @param {Issue[]} known
 * @returns {{ issues: Issue[], missing: number[] }}
 */
function loadListedIssues(specs, repo, known) {
  const byNumber = new Map(known.map((issue) => [issue.number, issue]));
  /** @type {number[]} */
  const missing = [];
  for (const number of new Set(specs.flatMap((spec) => spec.issues))) {
    if (byNumber.has(number)) continue;
    const issue = readIssue(repo, number);
    if (issue) byNumber.set(number, issue);
    else missing.push(number);
  }
  return { issues: [...byNumber.values()], missing };
}

/** @param {boolean} dryRun */
function runSync(dryRun) {
  const repo = repository();
  const specs = readSpecsFromDisk();
  const labelled = [...issuesWithLabel(repo, APPROVED), ...issuesWithLabel(repo, IN_PROGRESS)];
  const { issues, missing } = loadListedIssues(
    specs.filter((spec) => spec.approved),
    repo,
    labelled,
  );
  apply(
    repo,
    planSync(specs, issues, (specPath) => `https://github.com/${repo}/blob/develop/${specPath}`),
    dryRun,
  );
  return missing;
}

/**
 * @param {number} pr
 * @param {boolean} dryRun
 */
function runClosedPr(pr, dryRun) {
  const repo = repository();
  const pull = JSON.parse(gh(["api", `repos/${repo}/pulls/${pr}`]));
  if (pull.merged) {
    console.log(`#${pr} was merged; the sync on develop handles its labels.`);
    return [];
  }
  const files = JSON.parse(
    gh(["api", "--paginate", "--slurp", `repos/${repo}/pulls/${pr}/files`]),
  ).flat();
  /** @type {Spec[]} */
  const specs = [];
  for (const file of files) {
    const dir = path.posix.dirname(file.filename);
    if (
      file.status === "removed" ||
      !SPEC_DIRS.includes(dir) ||
      !isDatedSpecName(path.posix.basename(file.filename))
    )
      continue;
    const text = gh([
      "api",
      "-H",
      "Accept: application/vnd.github.raw",
      `repos/${repo}/contents/${file.filename}?ref=${pull.head.sha}`,
    ]);
    const spec = toSpec(file.filename, text);
    if (spec) specs.push(spec);
  }
  const { issues, missing } = loadListedIssues(specs, repo, []);
  apply(repo, planClosedPr(pr, specs, issues), dryRun);
  return missing;
}

function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const [command, value] = args.filter((arg) => arg !== "--dry-run");
  /** @type {number[]} */
  let missing;
  if (command === "sync") {
    missing = runSync(dryRun);
  } else if (command === "closed-pr" && /^\d+$/.test(value ?? "")) {
    missing = runClosedPr(Number(value), dryRun);
  } else {
    console.error("Usage: node scripts/specs/spec-labels.mjs sync|closed-pr <number> [--dry-run]");
    process.exit(2);
  }
  if (missing.length > 0) {
    console.error(
      `Not an issue in this repository: ${missing.map((number) => `#${number}`).join(", ")}. Fix the spec's Issues: line.`,
    );
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
