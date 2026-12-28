---
description: Always-on rules for anything people look at or touch—when something may move and for how long, waits, forms, choices, sizes, lines around color
---

# Interface

For every screen, in every style and technology, with a design or without: a design says how it looks, this says how it behaves. A task with no screen skips this file.

`M1`–`M20` are explained in `.claude/skills/design-quality/references/motion.md`, `S1`–`S10` in `references/speed.md` next to it: how to build each one, and when it's done. **Open the one you're building by.** A native app's own controls keep the platform's movement.

## Before anything moves

Stop at the first yes. **M3, M6 and M7 take movement away, and they win over every rule that adds it.** Never add movement to cover a rule.

| Question | Then |
|---|---|
| Was it the keyboard? | Nothing moves (M6) |
| Do people do it dozens of times a day? Rows, links in a menu, tabs | Nothing moves (M7) |
| Is the tooltip next to it already open? | The next one is there at once (M3) |
| Does it appear or disappear? | Ease-out, about 180 ms, from 95% and transparent, out of the button that opened it (M2, M4, M5, M10) |
| Does it go from one place to another? | Ease-in-out, under 300 ms (M11, M13) |
| Does one thing replace another? | In the same spot, with a 2 px blur (M14, M16) |
| Is it a rare, happy moment? | An arc, a lift, one after another, rolling digits (M15, M17, M18, M19) |

- **Times and curves are shared values,** never numbers in a component: 120 ms for a press, 180 to appear, 280 to travel. Nothing over 300 without a written reason (M5, M13).
- **A pressed button shrinks to 97%,** a wide one or a card to 99% (M1). Hover exists only for a mouse (M12), and is listened for on something that stays still (M8).
- Small buttons have at least 44 × 44 px to tap (M9). Only position and opacity are animated, and an edge that jumps is fixed (M20). "Reduce motion" on: fades stay, movement goes.

## Waiting and filling in

- **Every button changes within 0.1 s** of the press: working, done, failed. Two quick presses send once (S2).
- What almost always succeeds shows its result first. If it fails, the old state and the typed text come back, and it says so (S4). Not for money, orders, or what can't be undone.
- Content that loads: gray shapes exactly where the content will be, and nothing jumps (S5). Several steps: the real steps, named (S1). Long and measurable: a bar and the time left (S3). **Never invented progress, never a result held back.**
- A field is checked when people leave it, and again with each key once it was wrong (S6). It accepts any sensible way of writing (S7).
- The best choice for most is already chosen, never one that costs extra or gives consent (S8). The three most used first, the rest behind "More" when there are more than five (S9). An empty search offers what was searched before (S10).

## Sizes, lines, color

- **What belongs together stands together:** clearly less space inside a group than between groups (about 14 px against 32), each group with its own heading. Check it on forms and details too, with the numbers, not by eye.
- **What has a color has no line around it,** least of all in another color. No bands, rings or halos around menus and panels either.
- **Rows, cards and columns of one kind have one size and keep it.** Few of them leave empty space below; they're never stretched to fill it.
- **No holes inside them either:** a picture is large enough to recognize.
- **Something under the pointer stays readable:** initials, icons and labels keep their contrast on the hover color.

The report names the rules a task used and how each was checked (`implement.md`, `### Interface rules`). A verifier fails a breach.
