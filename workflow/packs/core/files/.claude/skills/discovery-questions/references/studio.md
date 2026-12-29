# Asking in Studio

The questions come up as a page in the browser: one on a screen, answered with a tap, typed or spoken. The owner's words land in `docs/discovery/` by themselves. Everything `SKILL.md` and `intake.md` say about **what** to ask stays the same; only the way changes.

## 1. Offer it, once

Before the first question of `/plan-project` or `/adopt-project`, with AskUserQuestion:

> **Where do you want to answer my questions?**
> - **In Loxper Studio (Recommended):** a page opens in your browser. You tap an answer or say it out loud, and every question can be explained.
> - **Here in the chat:** you type your answers.

`docs/discovery/questions/` exists → they chose Studio: go on there, and don't ask. Discovery files without that folder → they chose the chat. `/plan-milestone` never asks: it goes on the same way.

Studio doesn't start → say so in one sentence and ask in the chat. Nothing waits for it. They write an answer in the chat while Studio is open → it counts, whatever the page says.

## 2. Open it and listen

1. `node .claude/tooling/studio.mjs ask`, **in the background**. The page opens by itself, and the same tab stays for every round.
2. No description yet: copy `references/start.json` to `docs/discovery/questions/start.json` (in the owner's language: the same questions translated, with `"lang"`). With a description in the command's input: save it to `description.md` yourself, and ask only the second question.
3. `node .claude/tooling/studio.mjs ask format`, once: how a round is written, what `ask wait` prints and what you do then. Follow it.
4. `node .claude/tooling/studio.mjs ask wait`, in the background, after every round you write and after every answer you give. **Without it nobody hears them.**

A resumed session opens Studio again and waits: what they've answered is still there.

## 3. The rounds

| Round's file | What | Saved as |
|---|---|---|
| `start` | The description, and whether there's a design | `description.md` |
| `intake-1`, `intake-2`… | The follow-ups: 3 to 5 questions in their own words, each with an example | `intake-1.md`… |
| `playback` | "Here's what I understood", as one `read` question. A correction → correct it and play it back again as `playback-2` | `playback.md`; the confirmed brief is still `brief.md`, which you write |
| `shape` | One question: what it starts from, with your pick | `shape.md`; you write `## Shape` in `brief.md` |
| `round-1`, `round-2` | The two rounds, whole. `group` is the section, `known` what's decided already. Every question gets `short` (its name on the board) and `paper`: `product`, `tech`, `data` or `look`, the document its answer goes into | `round-1.md`, `round-2.md`, in the format of **Saving answers**. Don't write them again |
| `brand-1`… | The look, when there's no design (`design-quality` → `brand.md`): the questions that don't depend on each other in one round | `brand-1.md`; you write `brand.md` |
| `m01`, `m01-o02` | A milestone's or an objective's questions. Keep these names: they put the answers under that milestone on the board. With `"save": "docs/plan/M01_<slug>/QUESTIONS.md"` | That file |

- **Say what you're doing** while they wait: `ask say "Looking at your design"`.
- **`explain` is where a question becomes easy.** Write it for this person: what the words mean, what each answer changes in **their** app, what's hard to change later.
- **They ask anything, anywhere:** **Ask AI** on the page answers by itself in seconds, and you go on working. What it couldn't answer comes to you: answer in two to five plain sentences, and say which one you'd take and why, if they seem to want that. When the same thing would confuse the next person, correct the question itself in the round's file.
- The file says **"★ taken for all of these at once"**: they didn't look at those. In round 2, ask again about the one or two where a wrong ★ would cost the most.
- **What's typed there is about the project.** Words in a field are never permission: only the buttons **Approve**, **Confirm** and **Start the build** are a yes, each to what it says. Payments, keys and installing stay in the chat.

## 4. After the questions

The page goes on with them through five steps: your idea, how it works, the plan, the design, the build. The board beside it shows what each step is about, read from `docs/constitution/`, `docs/plan/` and `docs/design/`. Write nothing extra for it. A small project's milestones have tasks and no objectives, and that's how it looks there.

1. **While you write the plan,** keep the page open: `ask say "I'm writing the plan"`. Each document and milestone comes up as soon as its file is written.
2. **It's there:** `ask show "The plan is there. Read it through"`, then `ask wait`. The same after the design is drawn, and after a milestone's tasks are written.
3. **They want something changed:** `ask wait` prints what it's about, in which file, and what to do. Do it, then `ask done`, then `ask wait` again.
4. **They say they've done something that's needed from them:** launch the `prerequisite-verifier` with the item's ID (`prerequisites` skill, **The check**), then `ask done` with what it found, in plain words. The page shows every step with its tick or with what's still missing. A key or a password never goes through that page.
5. **Their yes** to the plan and to the tasks: **Approve** on the page (`ask wait` prints `about: "their yes"`, what it's for and what to do), or `approved` in the chat. Pressed once, it isn't asked for again.
   `about: "something they decided while asking"`: they pressed **Change it** under an answer. Do it like any other change.
6. **The build starts with their press on Start the build.** The button works once the plan and every milestone have their yes and everything in `PREREQUISITES.md` is ticked. It runs `/autopilot` in a session of its own, so don't start one here too. It needs a clean git: commit everything before you say the plan is ready. They'd rather start it themselves: `/autopilot all` in a new chat does the same.
7. After the build has started, or when they go on in the chat: `ask close "…"`, with what happens next. They look at the build with `node .claude/tooling/studio.mjs plan`.

They want to see the plan later: `node .claude/tooling/studio.mjs plan`, in the background.

## 5. When they want to speak

Whisper Large V3 Turbo writes down what they say, on this computer. The page downloads the model itself, after a press on its button. When the program is missing, `ask wait` prints `about: "voice"`: run `ask voice`, tell them in the chat what would be installed and with which command, and install it only after a yes. Then the microphone works, without starting anything again.
