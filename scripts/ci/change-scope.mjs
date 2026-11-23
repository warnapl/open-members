// Classifies a pull request for CI. Prints `application=true|false` for $GITHUB_OUTPUT.
// `false` means every changed file is documentation or agent context, so CI may skip the
// database, build and smoke steps. Anything not recognised as documentation counts as
// application code: a wrong "false" silently skips checks, a wrong "true" only costs minutes.
//
// Usage: node scripts/ci/change-scope.mjs <base-sha> <head-sha>
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const DOCUMENTATION = [
  /\.md$/i, // Prettier still checks Markdown, so the format check runs regardless.
  /^docs\//,
  /^\.ai\//,
  /^\.agents\//,
  /^\.claude\//,
  /^LICENSE$/,
];

/** @param {string} path */
export function isDocumentation(path) {
  return DOCUMENTATION.some((pattern) => pattern.test(path));
}

/** @param {readonly string[]} paths */
export function touchesApplication(paths) {
  // An empty diff is unexpected; run everything rather than trust it.
  return paths.length === 0 || paths.some((path) => !isDocumentation(path));
}

/**
 * @param {string} base
 * @param {string} head
 */
function changedPaths(base, head) {
  // Three dots: changes on the PR branch since it left base. --no-renames lists both
  // the old and the new path, so moving code into docs/ still counts as a code change.
  const output = execFileSync("git", ["diff", "--name-only", "--no-renames", `${base}...${head}`], {
    encoding: "utf8",
  });
  return output.split("\n").filter(Boolean);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [base, head] = process.argv.slice(2);
  if (!base || !head) {
    console.error("Usage: node scripts/ci/change-scope.mjs <base-sha> <head-sha>");
    process.exit(2);
  }
  const paths = changedPaths(base, head);
  const shown = paths.slice(0, 50).join("\n");
  const more = paths.length > 50 ? `\n… and ${paths.length - 50} more` : "";
  console.error(`${paths.length} changed file(s):\n${shown}${more}`);
  console.log(`application=${touchesApplication(paths)}`);
}
