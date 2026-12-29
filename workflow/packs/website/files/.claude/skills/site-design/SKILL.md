---
name: site-design
description: Where a website's look comes from - finding out what design exists (Figma, HTML and CSS, pictures, an old site) and analyzing it, making one when there is none, filling in missing phone and tablet versions, turning it into a small design system before any section is built, and getting pictures and other assets. Load in /plan-project for a website, in Foundation, and in every design task.
---

# Site design

```
what exists → read it in detail → fill the gaps (phone, states, 404) → the design system → the owner approves it with one page
→ every page at the same time, with the final words, nothing connected → the owner approves /all-pages → locked → connecting
```

No section is built before the design system exists and is approved. After that, nothing is built outside it (`design-system` rule).

| Now | Read |
|---|---|
| The owner has a design in any form | `references/intake.md` |
| There is no design, or only a direction | `references/no-design.md`, then the `design-quality` skill's `brand.md` |
| Tokens, primitives, the `/design-system` page | `references/design-system.md` |
| The values and rules of a good look, signs of a generated one | `design-quality` skill: `look.md`, `signs.md` |
| **Building every page before anything works,** showing them on seven sizes, the lock (Astro) | `references/all-pages.md` |
| Photos, illustrations, icons, video, a model to generate them | `references/assets.md` |

## Ask first

In round 1: **"Do you have a design?"** with real options: a Figma file, HTML and CSS or screenshots, sites you like, nothing yet. Then ask for the file itself: a design is a prerequisite, like a password. Ask also whether phone and tablet versions exist, and for the logo, brand colors and fonts. **No design?** Say what happens then: a short conversation about the business and its customers, and a brand sheet they approve before anything is built.

## What Foundation produces

1. `docs/design/README.md`: where the design lives, what was read, every gap and how it was filled, what the owner decided.
2. `docs/design/screens/`: a picture of every page and state, on the sizes the design has. The tasks link to these.
3. The design system in code, and `/design-system`.
4. The owner's yes to `/design-system` and to one finished page, on a phone and on a desktop. Without a design: to the first two or three sections, and the run waits for it. Cheap to change now, expensive after ten sections.

## Working from it

- Each UI task names its picture in `docs/design/screens/` and the components it uses.
- **The design wins** over `design-quality` and over your taste. Where it breaks accessibility (contrast, text size, targets), fix it with the smallest change and say so in the report.
- **Match what matters:** layout, spacing, type, color, order. The builder puts the page next to the design once, at the same width. After that the owner's eye decides, on `/all-pages`, and then the lock: no verifier compares it again.
- What the design doesn't show (hover, focus, errors, long names, empty lists, tablet) you design in the same language, and list in the report.
