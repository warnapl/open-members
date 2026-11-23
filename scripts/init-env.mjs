// Creates .env from .env.example for local development. Never overwrites an existing .env.
import { copyFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const target = fileURLToPath(new URL("../.env", import.meta.url));
const example = fileURLToPath(new URL("../.env.example", import.meta.url));

if (existsSync(target)) {
  console.log(".env already exists; left unchanged.");
} else {
  copyFileSync(example, target);
  console.log("Created .env from .env.example.");
}
