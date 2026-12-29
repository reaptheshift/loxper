---
description: Work on Loxper's visual builder, where people find the look of their app (for this repository only, not shipped)
argument-hint: "[what you want, or your answers from builder-questions.html]"
---

We're designing Loxper's visual builder: the place where a person without a design finds the look of their web app. Websites and other things come later.

What the owner says now: $ARGUMENTS

## Read first

1. `CLAUDE.md` and `workflow/CLAUDE.md`.
2. `workflow/notes/visual-builder.md`: what the owner wants, the five styles, what exists, what they taught us, the open questions.
3. `workflow/notes/builder-answers.md`: the owner's answers to 40 questions (2026-12-28), what was decided after them, what it means, and the things still to settle. It wins over the notes.
4. `workflow/notes/taste-answers.md`. In it the newest part wins.
5. `git status`: the last session may have left changes that aren't committed. They're the owner's: don't undo them.

Open the trial's code (`workflow/notes/workshop-app/`) only when you need a part of it.

## Then, in this order

Start at the first step that isn't done yet, and say in one line which one it is.

1. **Listen.** The 40 questions are answered: don't ask them again. If the owner wrote more above, add it word for word to `workflow/notes/builder-answers.md`. If not, ask once whether they want to add something. Then say back what you understood in at most ten lines.
2. **Settle what's left:** the list at the end of `builder-answers.md`, in one message, each with your suggestion and the reason.
3. **The flow in gray.** Every step as a wireframe that can be clicked through, with the real words, in one page that opens without a server. Wait for a yes.
4. **Loxper's look.** Two or three directions, shown on the same real step of the builder, moving. They guess first, then you say which one you'd take. Wait for a yes.
5. **The plan** for building it: what's reused from the trial, where it lives in the repository, how it's started from `/plan-project`, which file the agents read afterwards, and the tests (`builder-answers.md`, **How it's tested**), up to one complete app built with it. Wait for a yes, then build.

## What holds the whole time

- **Every design is unique:** the most important thing to the owner. People see their own app in five styles, never somebody else's. A style is the bare bones that carry an emotion (rules, values, about a dozen building blocks), not a big template. The app's other screens are made for it, in that style. Test it with two different made-up apps in the same style, next to each other.
- What people already have (name, logo, colors, font, photographs) is asked early, and what they want to keep is locked in all five styles.
- Loxper is stylish, tasteful, quality. Never slop, cheap or laggy.
- The rules in `workflow/packs/core/files/.claude/rules/general/interface.md` hold for the builder's own screens too.
- Show things that move and can be pressed, in the browser, not descriptions. Look at them yourself before you show them, large and on a phone, light and dark.
- Nothing in `workflow/packs/` changes before step 5 is approved.
- The workflow never needs the game.
- Commit and push only when the owner says so. The owner publishes on npm.
- After every decision, write it down: `workflow/notes/builder-answers.md`, and the box in `notes/tasks.md`, task 9.
