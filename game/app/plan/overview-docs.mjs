// The plan docs the overview page draws, and what that page may load. The Loxper game shows the same page, from a copy
// of this folder. Node 20+, built-in modules only.

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

// The plan docs the overview page draws. Milestone files are added per folder (docs/plan/M*/MILESTONE.md).
const OVERVIEW_DOCS = [
  "docs/plan/PLAN.md",
  "docs/plan/PREREQUISITES.md",
  "docs/discovery/foundation.md",
  "docs/constitution/PRD.md",
  "docs/constitution/Tech.md",
  "docs/constitution/DB.md",
];

async function readTextOrNull(filePath) {
  try {
    return await readFile(filePath, "utf8");
  } catch {
    return null;
  }
}

// The Markdown the overview page draws: each file's text, or null when it doesn't exist yet.
export async function readOverviewDocs(root) {
  const warnings = [];
  const files = {};
  for (const relativePath of OVERVIEW_DOCS) {
    files[relativePath] = await readTextOrNull(path.join(root, relativePath));
  }
  const planDirectory = path.join(root, "docs", "plan");
  const entries = (await readdir(planDirectory, { withFileTypes: true }).catch(() => [])).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (!entry.isDirectory() || !/^M\d+/.test(entry.name)) continue;
    const relativePath = `docs/plan/${entry.name}/MILESTONE.md`;
    files[relativePath] = await readTextOrNull(path.join(root, relativePath));
    if (files[relativePath] === null) warnings.push(`${entry.name}: no MILESTONE.md`);
  }
  return { generatedAt: new Date().toISOString(), root, files, warnings };
}

// The page takes three libraries from a CDN, so it may read the plan's Markdown and nothing else of the server.
const CDN = "https://cdn.jsdelivr.net";
export function overviewHeaders(port) {
  const own = ["127.0.0.1", "localhost"].map((name) => `http://${name}:${port}/docs.json`).join(" ");
  return {
    "content-security-policy": `default-src 'none'; script-src 'self' ${CDN}; style-src 'self' 'unsafe-inline' ${CDN}; img-src 'self' data: blob: https: http:; font-src 'self' data: ${CDN}; connect-src ${own} ${CDN} blob: data:; base-uri 'none'; form-action 'none'; frame-ancestors 'self' vscode-webview: vscode-file:`,
  };
}
