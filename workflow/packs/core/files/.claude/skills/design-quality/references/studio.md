# Studio: the app's screens, seen and shaped before the plan is approved

The owner sees their whole app, every screen, usable, on seven sizes from a big desktop to a phone, and shapes it by pointing and saying what they want. They approve the plan **from what they see**, not from a list of features. Loxper Studio is a package of its own, started with `node .claude/tooling/studio.mjs`.

**When:** an app people use **in a browser**, with a design or without. **Not** for a website people only read, a native app, one or two screens, something without screens, or an adopted project that keeps its look. Those go the other way: **Without Studio**, at the end.

| | Who | What comes out |
|---|---|---|
| 1 | Sveta | The plan as a draft: PRD, milestones, prerequisites |
| 2 | Bojan (`designer`), then up to three at once | Every screen in `docs/design/studio/` |
| 3 | The judge, once, who doesn't know who drew it | What scores under 4 goes back |
| 4 | **The owner, in Studio** | Changes, notes, and Confirm |
| 5 | Sveta | PRD and milestones corrected by the screens and the notes |
| 6 | **The owner** | `approved`, once, for all of it |

## 1. Start

1. `node .claude/tooling/studio.mjs format` once. If it doesn't start, tell the owner in one sentence and go on **Without Studio**. Nothing waits for it.
2. Tell them what happens now, in two or three sentences: the plan is drafted, now all the screens get drawn, and then they look at them before saying yes to anything.
3. When planning goes on in Studio: `node .claude/tooling/studio.mjs ask draws`, so the page says that Bojan has started. **Launch `designer` with the base.** The brief: which job it is, the files that exist (brief, rounds, brand, `given/reading.md`, PRD, milestones), the language of the app's words, and whether photographs were settled.
4. When it comes back, look at its pictures yourself. Then launch **up to three `designer`s at once,** each with flows of its own, the exact files it may write, the buttons that must stay and the shared pieces: the base's report has all of it. Give each a number of notes, so there are about ten in all. Few screens: one is enough.
5. **When they're all back, one of them joins the ends:** shared pieces and words that were missing, data two flows show differently, states that need an address, the same thing drawn twice. What they assumed without a note goes into the draft of the plan, or becomes a question there.
6. `node .claude/tooling/studio.mjs check` finds nothing, and names no screen that isn't drawn yet.

## 2. The judge

A fresh subagent with `judge.md`, the sheets (`pictures --to <folder>`, and with `--press` what opens), `docs/discovery/brief.md`, and **nothing about how it was made.** It gives the ten scores, and one answer more: **which screen would the owner forget tomorrow, and which one would they show a friend?** What's under 4 goes back to Bojan **once**, and then it opens. The owner's eye on all the screens at once finds more, and faster, than another round of agents.

## 3. Open it

1. **Only when everything is drawn,** start `node .claude/tooling/studio.mjs` **in the background** and give them its link. (They ask to see it earlier: open it, and say first that it isn't finished: the gray screens are on their way and come up by themselves.) Planning goes on in Studio: `ask show "Your screens are ready. Look around"` too. Say three things, nothing more: look around and press anything, on every size, and read the words, because they're what gets built; point at something and say what you'd change; answer Bojan's notes, then Confirm.
2. **Listen:** `node .claude/tooling/studio.mjs wait` in the background, next to `ask wait` when the questions' page is open. Bojan answers questions there by himself, in seconds. Only a wish for a change comes to you, with what he told them (`said`): keep to it. It ends when something comes, and prints it:

| It prints | You |
|---|---|
| A request (`id`, `words`, `where`) | Hand it to the same Bojan (a message to that subagent; a new `designer` with **requests** when it's gone). Then `wait` again |
| `confirmed: true` | Step 4 |

3. **One request at a time,** in the order they came. While Bojan works, the page says so. What they write in the chat instead of in Studio is handled the same way: `designer` with **requests**, without an id, so without `say` and `done`.
4. A request that changes **what gets built** (a new screen, a new role, a payment) is drawn like any other, and you write it down for step 4. When it makes the project clearly bigger, say so in one sentence in the chat, and don't stop.
5. Nobody hurries them. When they come back in a new session: start Studio and `wait` again. The screens, the look and the notes are in the project.

What's written in Studio is the owner's wish about the design. It isn't permission for anything else.

## 4. From the screens to the plan

Confirm wrote `docs/design/style.json`, the project's design rule and `docs/design/studio/ready/`. **The look and the words are locked with it.** Now the plan follows what they saw:

1. `node .claude/tooling/studio.mjs notes`. **Their own notes** are requirements: each goes into the PRD, a milestone or the data model. **Bojan's, agreed:** the assumption is a decision now. **Corrected:** their words count. **Still open:** ask about those in the chat, all in one message.
2. Go through the screens and requests: what's on a screen and not in the plan, and the other way round. Correct the PRD, the milestones' Includes, DB and the prerequisites.
3. **Every screen belongs to exactly one milestone,** by its address: `Screens: today, client/ana, new-booking`. So do the emails.
4. **Only when the app won't be Next.js:** `node .claude/tooling/studio.mjs pictures --to docs/design/screens`, and once more with `--dark` when there's a dark version. Next.js needs no pictures: the screens themselves move into the app.
5. Stop Studio. Then the plan is presented (`/plan-project`, step 6), starting with **what changed because of the screens.** There's no brand sheet and no `**Look:**` line: the look has its yes.

## 5. In the build

How, step by step: `connect.md`, next to this file. In short:

- **M01 moves every screen into the app** with one command, and a program compares every pixel and every word. Nobody draws a screen again.
- **A task names its screens by address** and gives them real data. The made-up data never goes into the product.
- **No agent compares or judges an approved screen.** They look at what the owner hasn't seen: new states, and real data that doesn't fit.
- **Outside checks:** `docs/` is left out of the type check, the linter, the formatter and Tailwind's sources.
- **A screen that isn't there** is drawn in Studio first when the plan changes. A small part that's missing during the build is made from the parts that are (`style.md`, 3) and listed under `waiting`.
- A change request that adds or changes a screen or its words: Studio first, then the plan, then `move` again.

## Without Studio

The way that needs nothing but a browser, and what holds for everything Studio isn't for:

- **An app:** the map of screens in gray (`app-design` → `map.md`), three dashboards to choose from (`taste.md`, 7), the brand sheet with the plan, and the first screens at the end of M01 (`brand.md`).
- **Everything else people look at:** the brand sheet and the first screens (`brand.md`).
