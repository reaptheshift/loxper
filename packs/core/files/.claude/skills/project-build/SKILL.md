---
name: project-build
description: Design the one big thing a project builds in its game (npx create-loxper game) - a machine, a house, a creature, a ship - as docs/plan/blueprint.json, where every milestone is a major part and every task a piece the owner carries and puts in place. How to choose it, draw it, check it and keep it when the plan changes. Load in /plan-project when the foundation is approved, and when the owner asks for a build, a new blueprint or a different one.
---

# The project's build

Every project builds one big thing on the pedestal in its game (`npx create-loxper game`). Milestones are its major parts, objectives the parts inside them, tasks the small pieces. When a task is verified, its piece waits at that task's workshop; the owner picks it up, carries it to the pedestal and puts it in place. The finished thing stands there when the project does.

`docs/plan/blueprint.json` says what that thing is and how it's drawn. It's part of the plan: committed, one file, written by you. Without it the world picks a random build, so nothing breaks when it's missing or wrong.

**It's a gift, not a deliverable.** It never delays the plan, never asks the owner a question, never appears in a task, and no verifier reads it. If it can't be made valid in three tries, delete the file, say so in one line and go on.

## 1. Choose the thing

One object, seen from the side, that someone would stop to look at. Choose it from what this project is **for**, not from what it's made of:

- A picture, not a logo or a diagram: a bakery's ordering app builds a brick oven on wheels, a logistics tool a cargo airship, a language school a talking parrot automaton, a booking site for a dentist a tooth-shaped submarine.
- **Not the first idea.** Write down five, drop the two anyone would think of (a rocket for a startup, a robot for anything with AI, a laptop for an app), and take the one with the best silhouette.
- It has as many natural major parts as the plan has milestones, and they stack or lean on each other: the first milestones are what everything stands on, the last ones are what makes it complete (the sail, the lights, the flag).
- It belongs where it stands (`scene`). When the owner chose a place in the game, `guide` below names it: use that one. Otherwise choose the place that suits the thing.
- Nothing from someone else's world: no logos, brands or characters that belong to somebody. No real people. Nothing the owner couldn't show a client.

## 2. Draw it

Read the format first, it's short and says what each shape and shade does:

```
node .claude/tooling/plan-view/blueprint.mjs guide
```

Look at one or two of the built-in builds to see how rich one is (`blueprint.mjs list`, then `blueprint.mjs random --kind <kind>`), then draw your own. Don't hand in a built-in one with a new name.

What makes it good:

- **The silhouette first.** If the outline alone doesn't say what it is, no detail will save it. Break the symmetry: a chimney on one side, a ladder, a leaning mast.
- **One part group per milestone**, in the order they're built, each with `milestone: "M01"` and a name the owner would use ("The keel", "The wheelhouse"), never a task's title.
- **Every part is big enough to cut.** A milestone with twelve tasks needs an area twelve pieces come out of; don't give it a flagpole.
- **Few colours, chosen.** One main colour, one that fights it, one light, and materials (wood, brass, glass) in their own tones. Name them in `palette`.
- **Details in clusters**, not spread evenly: rivets along a seam, crates on one deck, a cat in one window. Leave calm areas between them.
- **Something lights up** (`light: true`) in the last parts: windows, a lamp, a furnace.

## 3. Check it

```
node .claude/tooling/plan-view/blueprint.mjs check
node .claude/tooling/plan-view/blueprint.mjs preview --out .evidence/blueprint.png
```

`check` names what's wrong and where, and whether every milestone has a part. Fix every error. Then **open the picture and look at it**: is it that thing at first sight? Does anything float? Is one half empty? Fix that too, once or twice, not ten times.

## 4. Say it in one line

In the message that hands over the plan, one line: what it is, why it, and where to see it. "Your project builds a cargo airship, because everything you move goes over someone's head. To see it: `npx create-loxper game`, then B for the blueprint."

## When the plan changes

- New tasks or objectives in a milestone: nothing to do. The pieces are cut again from the same drawing.
- A new milestone: add its part and check again. Never redraw what's already standing: the owner carried it there.
- The owner wants a different thing: draw it, say that placed pieces keep their tasks but look different, and replace the file.
