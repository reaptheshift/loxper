---
name: design-quality
description: How anything people look at should look and work - space, color, type, buttons, shape, icons, pictures, composition, how people use a screen, and the signs that give away a generated design. Also how a look is made when there is no design - the briefing, the brand personality, the brand sheet the owner approves. Load for every UI task, in verifiers when judging UI, and in /plan-project when there's no design.
---

# Design quality

Generated pages have a recognizable look, and the client's audience recognizes it too. It costs trust. These rules hold from the first build.

**The project's own design wins** (Figma, a brand guide, the approved brand sheet, the design system). Where it's silent, these apply. How people use a screen (`references/ux.md`) holds with a design too. A template's own design skill comes on top: `site-design` for websites, `app-design` for web apps. Where they differ, the template wins.

## Which file

| Now | Read |
|---|---|
| **Building or judging any screen** | `references/look.md` for the values, then `references/signs.md` before you hand over |
| A form, a menu, a list, a flow, anything people do | `references/ux.md` |
| **There's no design,** and the look has to be made | `references/brand.md` (planning), with `references/brand-questions.md` |
| Choosing fonts | `references/fonts.md` |
| Any text people read | `copywriting` skill |

## The short form

1. **The look comes from who it's for,** never from habit. Swap the product's name for another one: if the screen still fits, it isn't designed yet.
2. **Space:** everything divides by 4. Less space inside a group than between groups. Start with plenty.
3. **Color:** 60% leading, 30% second, 10% accent. Contrast first: 4.5:1 for text, 3:1 for large text. Three steps of text color. No gradients by default.
4. **Type:** two typefaces at most, body always sans serif, normal and bold. What's meant to be read is at least 16 px. Never justified, never italic in headings.
5. **No borders on cards and sections, no dividers by default.** Space and background separate. Form fields and tables may have lines.
6. **Buttons:** the main one filled, the second one filled too, only quieter. Hover goes darker. Every state exists.
7. **Corners follow the style.** Rounded isn't the default.
8. **One icon pack** that fits the style. No emoji as icons.
9. **One thing stands out per screen.** When everything is important, nothing is.
10. **The product working beats a picture of it:** a film first, an animation in code second, a still picture last.
11. **Follow the recipe that exists.** Before building a header, a menu, an accordion, a dialog, a form or an animation, open the template's reference for it, and run its own test list after. Written from memory, they come out wrong.

## How to apply

1. Read the project's design reference and tokens, then `references/look.md`.
2. Put every color, font, size, space, corner and duration in the design tokens, not in components.
3. Look at the UI check's screenshots on a phone and on a desktop. Go through `references/signs.md` line by line. Fix what you find before handing over.
4. A rule that has to be broken for this brand: break it on purpose, and say why in the report.

Verifiers: a breach is **Minor** unless a criterion covers it. Contrast, text that can't be read and controls that are too small are judged by the UI check's severity.

<!-- Sources, in our own words: Miksadev's design rules; the list of signs builds on unslop by Damir Sokolovsky (github.com/heydamir/unslop, CC BY 4.0, changed and extended) and the pixelslop catalog (github.com/gabelul/pixelslop, Apache-2.0); references/ux.md is organized by the laws collected at lawsofux.com. -->
