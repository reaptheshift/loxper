---
name: design-quality
description: How anything people look at should look and work - space, color, type, buttons, shape, icons, pictures, composition, how people use a screen, twenty rules for movement and ten for feeling fast, and the signs that give away a generated design. Also how a look is made when there is no design - the briefing, the brand personality, the brand sheet the owner approves - and how a design they already have is read. Load for every UI task, in verifiers when judging UI, and in /plan-project for anything people look at.
---

# Design quality

Generated pages have a recognizable look, and the client's audience recognizes it too. It costs trust. These rules hold from the first build.

**The project's own design wins** (Figma, a brand guide, the approved brand sheet, the design system). Where it's silent, these apply. How people use a screen (`references/ux.md`), how it moves (`references/motion.md`) and how fast it feels (`references/speed.md`) hold with a design too, and in every style: their core is the always-on rule `.claude/rules/general/interface.md`. For a website the template's `site-design` comes on top, **for an app the `app-design` skill**, whatever it runs on. Where they differ, those win.

## Which file

| Now | Read |
|---|---|
| **Building or judging any screen** | `references/look.md` for the values, then `references/signs.md` before you hand over |
| A form, a menu, a list, a flow, anything people do | `references/ux.md` |
| **Anything that moves, opens, closes or reacts to the pointer** | `references/motion.md`, M1 to M20 |
| **Anything that loads, sends, waits, or is filled in or chosen** | `references/speed.md`, S1 to S10, with the test on a slow network |
| **The project's own values,** and the check against them | `references/style.md`. The rule made from them, `.claude/rules/project/design.md`, is already loaded when it exists |
| Judging what somebody else drew, before the owner sees it | `references/judge.md` |
| **They have a design:** reading it before the first question | `references/given.md` |
| **An app in a browser:** all its screens, seen and shaped with the owner before the plan is approved | `references/studio.md` |
| **Building an app whose screens are approved:** moving them in, giving them real data | `references/connect.md` |
| **There's no design,** and the look has to be made | `references/brand.md` (planning), with `references/brand-questions.md` |
| **An app:** its screens and how they connect, its font, what its platform expects | `app-design` skill |
| Choosing fonts | `references/fonts.md` |
| Any text people read | `copywriting` skill |

## The short form

1. **The look comes from who it's for,** never from habit. Swap the product's name for another one: if the screen still fits, it isn't designed yet.
2. **Space:** everything divides by 4. Less space inside a group than between groups. Start with plenty.
3. **Color:** 60% leading, 30% second, 10% accent. Contrast first: 4.5:1 for text, 3:1 for large text. Three steps of text color. No gradients by default.
4. **Type:** two typefaces at most, body always sans serif, normal and bold. An app has one, sans serif everywhere. What's meant to be read is at least 16 px. Never justified, never italic in headings.
5. **No borders on cards and sections, no dividers by default.** Space and background separate. Form fields and tables may have lines. **What has a color never has a line around it,** and a menu has no band around its edge.
6. **Buttons:** the main one filled, the second one filled too, only quieter. Hover goes darker. Every state exists: pressed (97%), working, done, failed, all within 0.1 s.
7. **Corners follow the style.** Rounded isn't the default.
8. **One icon pack** that fits the style. No emoji as icons.
9. **One thing stands out per screen.** When everything is important, nothing is.
10. **The product working beats a picture of it:** a film first, an animation in code second, a still picture last.
11. **Follow the recipe that exists.** Before building a header, a menu, an accordion, a dialog, a form or an animation, open the template's reference for it, and run its own test list after. Written from memory, they come out wrong.

12. **Movement is short and rare:** ease-out and 180 ms to appear, under 300 for everything, nothing for the keyboard and for what happens all day.
13. **One kind of row, card or column has one size.** It isn't stretched to fill a space, and it has no hole inside.

## How to apply

1. Read the project's design reference and tokens, then `references/look.md`. With `docs/design/studio/`, the screen is already drawn: build that one (`references/studio.md`, 5).
2. Put every color, font, size, space, corner and duration in the design tokens, not in components. When `docs/design/style.json` exists, use only what's in it: a missing part is made from existing ones and waits for the owner's yes, a new color is never added (`references/style.md`, 3).
3. Run the design check, `code` and `pages` (`references/style.md`, 2), and fix what it finds.
4. Look at the UI check's screenshots on a phone and on a desktop. Go through `references/signs.md` line by line. Fix what you find before handing over.
5. Go through M1 to M20 and S1 to S10: which of them does this task touch? Check each by its **Done when**, and write them into the report under `### Interface rules`.
6. A rule that has to be broken for this brand: break it on purpose, and say why in the report.

Verifiers: a breach is **Minor** unless a criterion covers it. **What the design check finds is Major:** the owner confirmed those values. **A breach of `rules/general/interface.md` (M and S) is Major:** it holds for every task without being written into it. Contrast, text that can't be read and controls that are too small are judged by the UI check's severity.

<!-- Sources, in our own words: Miksadev's design rules; the list of signs builds on unslop by Damir Sokolovsky (github.com/heydamir/unslop, CC BY 4.0, changed and extended) and the pixelslop catalog (github.com/gabelul/pixelslop, Apache-2.0); references/ux.md is organized by the laws collected at lawsofux.com. -->
