import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const adapter = path.dirname(require.resolve("@opennextjs/cloudflare/package.json"));

execFileSync(process.execPath, [path.join(adapter, "dist/cli/index.js"), "build"], {
  env: { ...process.env, OPEN_MEMBERS_WORKER_BUILD: "1" },
  stdio: "inherit",
});
