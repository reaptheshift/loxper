#!/usr/bin/env node
// Runs every test in test/. (`node --test` doesn't take a folder or a pattern on every Node version we support.)
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const folder = join(dirname(fileURLToPath(import.meta.url)), "..", "test");
const files = readdirSync(folder).filter((name) => name.endsWith(".test.mjs")).map((name) => join(folder, name));
// Never the owner's own collection of builds.
const env = { LOXPER_BUILDS: join(tmpdir(), "loxper-no-builds"), ...process.env };
process.exit(spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit", env }).status ?? 1);
