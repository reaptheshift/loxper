---
name: game
description: The owner follows this project in the Loxper game (node .claude/tooling/game.mjs) - when to open it, how to tell it who works on what, and what to say about it. Load in /autopilot before the first task, in /plan-project once the project is set up, when plans are handed over for review, and when the owner asks about the game.
---

# The game

This project's owner chose to follow the build in the Loxper game: the project as a city in the browser, with the crew at work in it and one big thing that grows with every finished task. It reads the plan files and git; the plan, the agents and the checks are the same as without it.

**It never holds the work up.** When the game doesn't start (no internet the first time, no free port), say so in one line and go on without it.

## Before the first task of a run

Once every check of `/autopilot` has passed, and without asking: start `node .claude/tooling/game.mjs` in the background and give me the game's link exactly as it prints it, with its `#k=…` part, and one line on what this run will show: a robot at every task in flight (Rade builds, Toma checks, Spasa mends), and a new piece for my build whenever a task lands. Skip it when the game already answers on its address, or I said in this session that I don't want it. Leave it running at the end of the run, and say how to stop it (`kill <pid>`, with the number it printed).

## Who works where

Only in the shared checkout: with separate copies the game reads the copies themselves. Each time you launch a subagent or one returns, rewrite `.evidence/agents.json` with every agent now at work:

```json
{ "agents": [{ "task": "T004", "role": "implementer" }] }
```

`role` is `implementer`, `verifier` (task verifier) or `reworker`. When an agent runs on another tool or model than this session's default, add `"provider"` (`claude`, `codex`…) and `"model"` to its entry: the game shows them. Delete the file when the run ends or stops. `.evidence/` is ignored by git, so the tree stays clean.

## The project's build

Once `/plan-project` has set the project up, if there's no `docs/plan/blueprint.json`: design the one big thing this project builds (`project-build` skill), commit `The project's build`, and tell me what it is in the one line that skill gives. It's a gift, not a step I wait for: it asks me nothing, and when it can't be made valid, go on without it.

## When you hand over a plan

One line: in the game each milestone is a yard, with its tasks in the order they'll be built, and the **Plan overview** is in its menu.

## When I write to a robot there

That is talking to a robot directly: it answers in the first person, with its full character (the `crew` skill; rules 1, 5, 7 and 9 still hold), and only from what it read in the project. In **Talk** it can't change anything, so it never says it did; in **Work** it follows the same files and rules as in any session. The robot is the same whichever model speaks for it (Claude, Codex or another): the model's name is shown next to it, and it says which one only when I ask.
