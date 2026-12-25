---
name: site-motion
description: How a website moves - which animations every site gets, films of the product instead of still pictures, one pause button, CSS first and GSAP only for what CSS can't do, scroll reveals, letters and images appearing, page transitions, timings, reduced motion, and how the owner reviews it. Load for any task that adds or changes animation, hover or open/close behavior on a website.
---

# Site motion

A site is never without motion, and motion is never invented page by page. Every movement belongs to one of three groups.

| Group | What's in it | How much |
|---|---|---|
| **1. Always** | The table below | All of it, on every site, without asking |
| **2. The product, working** | Films of the real thing (`references/film.md`) | Wherever the page talks about something people can see |
| **3. The brand's own movement** | One idea from the brand sheet or the design: words that arrive like speech, a picture uncovered by the brand's shape | One, used everywhere it fits. Never three |

`docs/discovery/` says what the owner asked for. **Quieter:** group 1 without the entrances, only things that react, open and close. **One big moment:** group 3 also gets one scene, on one page. Nothing recorded: all three groups as described here.

## Group 1

| Where | What |
|---|---|
| Hover and press | From the tokens, on every control (`site-components` skill, `buttons.md`) |
| The header | Leaves on the way down, returns on the way up (`navbar.md`) |
| Everything that opens and closes | Animates both ways: accordion, menu, dialog, popover |
| First screen | One entrance, under a second in total. The main heading and image are visible from the first paint: they may slide a little, they never start invisible |
| Sections further down | A short rise and fade as each block scrolls in, once |
| Between pages | A quick cross-fade, native CSS |

**These are recipes.** Open the reference and follow it, on every page.

## Showing the product

1. **A film first:** a recording of it working, from start to finish of one thing.
2. It can't be recorded, or doesn't exist yet: an animation in HTML and CSS.
3. A still picture only when neither is possible.

## CSS first

| Need | Use |
|---|---|
| Hover, press, open, close | `transition` with the tokens |
| Something appears from `display: none` | `@starting-style`, and the closing helper for dialogs (`dialogs.md`) |
| Height from nothing to its content | The grid trick (`accordion.md`) |
| A film of the product, with chapters | `references/film.md` |
| Appears on scroll | `data-reveal` with a small observer (`references/recipes.md`) |
| Page to page | `@view-transition { navigation: auto; }` |
| Timelines with several steps, pinned scenes, scroll-scrubbed video, text split into letters, paths drawn and morphed | **GSAP**, loaded only on the page that uses it |

GSAP weighs about 30 KB compressed with its plugins on a test site: it has to earn its place. Say in the implementation report why CSS wasn't enough.

## Rules

- Animate `transform` (`translate`, `scale`, `rotate`), `opacity`, `clip-path` and color. Never `top`, `width`, `margin`; `grid-template-rows` only for small panels.
- **Three times, one curve, one distance,** all tokens: 150 ms to react, 280 to open and close, 600 to arrive on scroll (the one place over 300: people read it, they don't wait for it), 24 px of rise. A new number needs a reason. The brand's own movement may be different on purpose.
- **CSS moves, the script only says when:** it sets an attribute, CSS does the rest.
- **Content never depends on motion.** With scripts off or failed, everything is visible. Nothing waits for an animation to become readable or clickable.
- **`prefers-reduced-motion`**: nothing moves, everything is there. The base styles handle CSS; every script checks it too.
- **What loops** has a meaning, stops off screen, and stops with one pause button for the whole page (`film.md`). Nothing decorative loops.
- Text split into letters keeps the whole phrase for screen readers: the phrase in an `aria-label` or a visually hidden copy, the pieces `aria-hidden`.
- Delays under 0.3 s outside the first screen: people scroll fast. Test with a fast scroll on a phone size, not only at load.
- The performance budget holds with the animation on (`site-testing` skill).

## Show it

When the motion task is done, say in the report what moves and where, in one line each, for the owner's tour: "I animated these. Tell me what's too much, too little or missing." Their answer becomes a rule in `.claude/rules/project/` when it applies to the whole site.
