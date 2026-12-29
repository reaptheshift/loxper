# From the approved screens to the working app

The owner has seen every screen on every size, read every word, and pressed Confirm. **From then on the design is locked.** A program moves it into the app, and the build only gives it real data. Nobody draws a screen a second time, and no agent judges whether it's nice: the owner has.

**For Next.js.** Another technology: the end of this file.

| | When | How | Who says it's right |
|---|---|---|---|
| **Move** | One task early in M01 | `studio.mjs move` | A program: `compare`, every pixel and every word, seven sizes |
| **Connect** | Every task with a screen | Real data in, made-up data out | `compare` again for the look, tests and a verifier for what it does |
| **New** | A screen or a state the design doesn't have | Studio first, then `move` again | The owner |

## 1. The move, one task in M01

Right after the project runs and its checks pass, before any other task with a screen:

1. **Commit,** so the move can be read as one change.
2. `node .claude/tooling/studio.mjs move` (`--to apps/web` when the app isn't at the root). Install what it names.
3. Start the app in development and open `/design`: every screen has its address there, only in development.
4. `node .claude/tooling/studio.mjs compare --at http://localhost:3000`. **It must find nothing.** A difference is a mistake in the project's setup (a second style file, another font, a wrapper around the page): fix that, never the screen.
5. The project's checks, then **one** UI check over all the `/design/…` addresses. What it finds goes back to Bojan as a request, is changed in `docs/design/studio/`, and moves again.
6. `tokens` in `docs/design/style.json` now names the files in the code, then `design-check.mjs confirm` (`style.md`).

| It comes to | What |
|---|---|
| `src/components/ui/`, `composites/`, `layout/` | The parts |
| `src/components/screens/`, `pieces/`, `drawings/`, `mail/` | The screens and what they're made of. **They stay here when they're connected** |
| `src/styles/` | The look |
| `src/design/` | The made-up data, the state, and what `/design` needs. **Nothing the product shows may come from here** |
| `src/lib/studio.tsx`, `src/components/link.tsx` | Links and messages, working like the app's own |

**Moving again** after a change in the design brings only what changed. A file somebody has worked on is never written over: the command names it, and its task brings the change in by hand.

## 2. Connect a screen

The screen keeps its drawing and its words. What changes is where the data comes from and what a button does.

**What everybody shares comes first, in one early task** the others depend on: who's signed in, the frame with the navigation, the kinds, the time. Without it no screen counts as connected, because all of them bring in the frame.

1. **Kinds and helpers** move from `src/design/data/<thing>.ts` to `src/lib/<thing>.ts`: the types, how a name is written, what's counted from what. The made-up file keeps its examples and brings the rest back with `export * from "@/lib/<thing>"`, so nothing else changes. `src/lib/words.ts` belongs to the parts: never write over it.
2. **Who's signed in** is one context (`src/lib/who.tsx`). The layout fills it from the session. In `/design` it's somebody made up.
3. **The time** comes from one place (`src/lib/when.ts`), with `standAt(…)` for the design, which stands at one moment. Never `new Date()` in a screen.
4. **The screen takes what it shows and what it does as props:** `pots`, `onMove`. `useApp()` and everything else from `src/design/` leaves the file, and so does `"use no memo"`.
5. **`/design` keeps working.** In `src/design/app.tsx` a few lines around the screen give it the made-up data and `change()`. That's how the locked look can be checked every time, without an account or a database.
6. **The page:** `src/app/<address>/page.tsx` loads on the server, inside `<Suspense>` with the shape the design draws for loading, and gives it to one client component in `src/features/<feature>/components/`. That one answers at once (`useOptimistic`, the `optimistic-ui` skill) and calls the action. The action's own check of who may do it comes before anything else.
7. **What the design has for empty, failed and refused** is connected too, not only the full screen.

**A screen may get:** props, data, handlers, a condition for a state that's drawn. **It may not get:** a class, another order, another word, a part it didn't have. Real data that doesn't fit (a longer name, 400 rows, none) is a new state: solve it with the parts that are there, and say so in the report.

## 3. Proof

```sh
node .claude/tooling/studio.mjs compare <the task's addresses> --at <URL>   # the look and the words are still the approved ones
pnpm ui-check --base-url <URL> --routes <the real addresses> --out <dir>      # the real page, with real data, on seven sizes
```

- `compare` runs against the app in development, where `/design` is. The UI check runs on the real addresses.
- **Look only at what the owner hasn't seen:** a new state, or real data that's longer or emptier than the made-up. Not the whole screen again.
- **Every action that calls the backend** (sign up, sign in, load, refresh, add, change, close, delete) has a test of what it does and of who may not do it, and an independent verifier (AGENTS.md § 3, **Who verifies what**).

**At the end of a milestone** `node .claude/tooling/studio.mjs connected` lists every screen that still takes made-up data. One of this milestone's screens on that list is a **Blocker**: somebody would see invented people.

## Another technology

`move` and `compare` know Next.js. Elsewhere M01 builds the parts from `docs/design/studio/ready/` (its `README.md` says how) with the same values and the same drawing, and each screen follows its picture in `docs/design/screens/`, which step 4 of `studio.md` saves for this case. The builder puts the two next to each other once, on a phone and a desktop. After that the same rule holds: nobody judges it again.
