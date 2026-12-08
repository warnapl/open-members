// Starts `npm run setup` (setup.ts) with jiti, loading the Prisma runtime natively. Through
// jiti's interop the runtime gets a `node:path` without `default` and crashes while it
// formats its own errors, so an unreachable database or a refused write would read
// `TypeError` instead of the error's name and code (club-setup first-install spec, E2, E5).
import { createJiti } from "jiti";

const jiti = createJiti(import.meta.url, { nativeModules: ["@prisma/client"] });
await jiti.import("./setup.ts");
