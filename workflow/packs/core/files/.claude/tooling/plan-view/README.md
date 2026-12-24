# plan-view

The **Plan overview**: your plan as one page, to read and approve before anything is built.

```sh
node .claude/tooling/plan-view/server.mjs [--port 4173] [--root <repo root> | --example]
```

- It prints the page's address and how to stop it. Node 20 or later; no packages, no build step.
- It answers only on this computer (`127.0.0.1`) and only reads. If the port is busy it takes the next free one.
- `--example` shows the small sample plan in `example/`.

`http://127.0.0.1:<port>/overview` draws the plan's Markdown as one page for the owner: what the product is, where it runs, every technology with its icon, the code layout, the environments, the database, the milestones, how the work runs, the prerequisites and the open questions. The Markdown stays the single source: the page only reads it, and redraws within 4 seconds when a file changes, so it follows the planner's edits while the owner reviews. A link leads to the game.

`GET /docs.json` returns `{ files: { "<path>": "<markdown>" | null }, warnings }`, rebuilt on every request, for `docs/plan/PLAN.md`, `docs/plan/PREREQUISITES.md`, `docs/plan/M*/MILESTONE.md`, `docs/discovery/foundation.md` and `docs/constitution/{PRD,Tech,DB}.md`. A missing file, a section that isn't written yet, or a file that is still the untouched template (`**Status:** 🟡 Template`) shows a short "Not written yet" note instead; nothing stops the page.

| Section | Read from |
| --- | --- |
| Header, approval hint | `PLAN.md`: `# Plan: <Project>`, `**Status:** … · **Default mode:** …`, the paragraph after it. An approved plan shows "approved" instead of the steps to approve |
| What we're building | `PRD.md`: `## 1. What we're building and why`, `## 2. Who it's for` (User · What they need · How they use it), `## Business model`, `## 3. Key features` (`### Live` / `### In progress` / `### Planned` tables: Area · What a user can do · Details; `### Core flow`), `## 4. Out of scope`, `## 5. How we measure success` |
| Surfaces and where it runs | `foundation.md`: `## In one paragraph` (with an optional `**Fit check:**` paragraph), `## Surfaces` (Surface · Who uses it · Device · Address), `## Where it runs` (a `mermaid` block and bullets) |
| Technology | `foundation.md` `## What it's made of` (Piece · What it does for you · Why this one · Cost · Status); versions from `Tech.md` `## 1. Tech stack and versions` (Piece · Choice · Version · Status · What for), which is also the fallback when there's no foundation yet |
| Code layout | `foundation.md` `## Code layout`: text and a fenced tree |
| Environments | `foundation.md` `## Environments`: a `mermaid` block and a table (Environment · Where · What it's for · Data · Outside systems) |
| Database | `DB.md`: the first `mermaid` block with `erDiagram`, the tables under `## 1. Tables and columns` (Table · What a row is · Owner / access) and `### Rules…`. Marked draft unless the status line says it's final (🟢, final, complete, live) |
| Milestones | `PLAN.md` `## Milestones` (ID · Milestone · Mode · Status · What it delivers · Depends on), the `Can be built at the same time:` line, `## Coverage` (PRD feature · Milestone); the goal and `## Includes` (or `## Objectives`) of each `MILESTONE.md`. The dependency graph is built from the "Depends on" column |
| How the work runs | Fixed steps (plan → set up → prepare → plan tasks → build → verify → your QA), plus `foundation.md` `## How we make sure it works` (What · Checked by · When) |
| Prerequisites | `PREREQUISITES.md`: `## Start now` bullets, then `## <Mxx> — <Name>` sections with `### P01 — <name>` items, their `- [x] Provided` box and `**Kind:**`, `**Who:**`, `**Needed by:**`, `**Lead time:**`. Without the file, the bullets of `foundation.md` `## What you'll need to provide` |
| Open questions | Every doc's `## Open questions` bullets, with the file they come from |

Diagrams are Mermaid (12.4.1), themed to the page in light and dark (`prefers-color-scheme`); Markdown is rendered with marked (18.4.1) and sanitized with DOMPurify (3.5.1). All three load from jsDelivr, so the browser needs internet access; without it the page shows plain text and each diagram's source.

**Icons.** Brand icons come from [Simple Icons](https://simpleicons.org) 16.40.0 (CC0-1.0) on jsDelivr, matched by name in `tech-icons.js` (`BRANDS`; every slug there was checked to exist in that version). A row that names several technologies ("pnpm, ESLint, Prettier") gets up to three. Simple Icons has no icon for some names (Postmark, Playwright, OpenAI): those, anything unknown, and every icon when the CDN can't be reached get a category icon drawn in `tech-icons.js` (database, hosting, email, payments, sign-in, storage, analytics, language, framework, UI, testing, tooling, AI, or a generic one), picked from keywords in the piece's name and what it's for. Only each icon's path data is used, inlined and filled with the text colour. Brand names and logos belong to their owners; they're shown only to name the technology.

**Files:** `overview.html`, `overview.css`, `overview.js` (fetch, poll, draw), `overview-model.js` (one reader per doc), `overview-parse.js` (Markdown sections, tables, bullets, fenced blocks; no browser APIs, so `node` can run it), `overview-product.js` and `overview-plan.js` (the sections), `overview-dom.js` (element helpers), `overview-diagrams.js` (Mermaid and the milestone graph), `tech-icons.js`.

The Loxper game (`npx create-loxper game`) shows the same page in its menu.
