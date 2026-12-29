# When there is no design

A missing design never stops a website, and it never means "the agent picks something nice". The look comes from the owner's answers, in four steps, and the owner says yes twice before the site is built.

The method is the `design-quality` skill's `references/brand.md`. This is how it goes for a website:

| | When | What | Comes out |
|---|---|---|---|
| 1 | `/plan-project`, after round 2 | **The briefing** and six to eight of the ten questions (`brand-questions.md`), one at a time, explained as to somebody who never ordered a website | Answers in `docs/discovery/` |
| 2 | Right after | **The personality:** twelve scales, each with the owner's words behind it | The two or three traits that lead |
| 3 | With the plan | **The brand sheet:** `docs/design/brand-sheet.html`, opened by the owner in a browser | Yes to the direction, together with the plan |
| 4 | M01 | The design system from the brand sheet, then **the first screen and one or two sections of a different kind** | Yes to the look. The run waits for it |

## What to keep

- A logo, colors, fonts, characters that exist stay, unless the owner wants them changed. The brand sheet writes them down and fills only the holes.
- Sites they like: ask what exactly they like about each. Take the idea, never the design.
- **What they correct changes the shared values** (color, type, space, shape), not one section.

## From the brand sheet to the page

1. **The tokens** (`design-system.md`) get the brand sheet's colors, fonts, corners. The example's own never stay.
2. **The first screen** is chosen from `heroes.md` (`site-components` skill) by the leading traits.
3. **The story comes before the layout:** what each section answers (`marketing` skill, `pages.md`) decides its shape. Two sections next to each other don't share a layout.
4. **The texts** are real, written with the `copywriting` skill. A design with placeholder text can't be judged.
5. **The brand's own movement** from the brand sheet is used where it fits (`site-motion` skill).
6. Before showing it: `signs.md`, line by line, on the screenshots.

Screenshots of what the owner approved go to `docs/design/screens/`, and what they decided to `docs/design/README.md`. From here on that's the design, and tasks link to it. When every page is built, the owner sees them all and the lock takes over (`all-pages.md`).
