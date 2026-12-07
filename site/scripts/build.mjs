// Copies the static site plus the repo's fictional dataset and task board into
// dist/, so the live demo always analyses the exact file the Python tests check.
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const site = join(dirname(fileURLToPath(import.meta.url)), "..");
const repo = join(site, "..");
const dist = join(site, "dist");

rmSync(dist, { recursive: true, force: true });
cpSync(join(site, "public"), dist, { recursive: true });
mkdirSync(join(dist, "data"), { recursive: true });
cpSync(join(repo, "data/postings.json"), join(dist, "data/postings.json"));
cpSync(join(repo, "tasks.json"), join(dist, "data/tasks.json"));
console.log("Built site/dist");
