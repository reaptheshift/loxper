---
name: app-design
description: How an app's screens are organized, look and work, on any technology - web, Mac, Windows, Linux, iPhone, Android. The map of screens made with the owner before any look, usually one sans-serif font, density by use, what opens in a page, a panel or a dialog, lists, tables, forms, settings, dashboards, empty and error states, the taste layer (one idea through buttons, progress bars, movement, drawings and characters, in three levels from quiet to playful), and each platform's own habits. Load for every UI task in an app, in Foundation, and in /plan-project for anything people work in. Not for a website people only read.
---

# App design

A website is looked at once. An app is used every day by somebody with a job to do. So the look carries the brand, and the screen gets out of the way.

```
who uses it and for what → the plan as a draft → every screen, drawn and usable, in Loxper Studio → the owner changes, notes, confirms → the plan approved from the screens → the theme → the rest
```

That's an app in a browser (`design-quality` → `studio.md`). **A native app, or no Studio:** the map in gray → the owner's yes → three dashboards, they choose one → the brand sheet, with the plan → the theme → the first screens → the owner's yes → the rest.

On top of `design-quality` (`look.md`, `ux.md`, `motion.md`, `speed.md`, `signs.md`). **Where they differ, this wins, and the platform's file wins over this.** The always-on rule `.claude/rules/general/interface.md` holds in every style: no look is allowed to break it. A public page (landing, pricing) is a page: `marketing` and `design-quality`.

| Now | Read |
|---|---|
| There's no design: what to ask, the font, from answers to the look | `references/start.md` |
| **Which screens there are and how they connect,** with a design or without | `references/map.md` |
| A list, a detail, a form, settings, sign-in, the first run; what opens where | `references/screens.md` |
| A dashboard, numbers, charts, a sidebar, a table | `references/dashboard.md` |
| **The taste layer:** three dashboards to choose from, how the small parts look, movement, messages, drawings, characters, waiting and finishing, the one thing people remember | `references/taste.md` |
| What this platform expects | One of `references/platforms/`: `web`, `mac`, `windows`, `linux`, `iphone`, `android` |
| shadcn/ui, when `references/shadcn.md` exists (the web app template) | `references/shadcn.md` |
| Words on the screen | `copywriting` → `references/interface.md` |

## The theme comes before any screen

A kit as installed looks like every other app made with it. **One of M01's first tasks changes that,** from Studio's `ready/`, the design or the approved brand sheet, and every screen depends on it:

1. **The kit stays, the values change:** colors, font, corners, how a card is told from the page. A tested kit gives keyboard, focus and screen readers for free, so it's never rebuilt to look different.
2. **All values are in one place,** named by their job (`page`, `surface`, `text`, `accent`), the times and curves of movement too (`design-quality` → `motion.md`). No screen has a color, a font or a corner of its own.
3. **One screen shows it all:** colors with their contrast, type, every control in every state, a sample table and form. Not in production.

## The rules

1. **One job per screen,** and the most frequent action is the easiest to reach.
2. **The same thing is in the same place everywhere.**
3. **One main button per view.** Dangerous actions are quiet, apart from the others, and ask first.
4. **Usually one sans-serif family for everything,** headings and numbers too. A second one only for large headings and with a reason, never a third (`start.md`).
5. **Surfaces are neutral, close to gray.** People look at them for hours, and the content brings the color. The accent is for the main action and what's selected. Red, amber and green are for states, always with a word.
6. **Every view has four more states:** loading, empty, error, no access. They're designed with it, not after.
7. **Long content is the normal case:** the longest name, 0, 1 and 10,000 rows, a language that needs a third more room.
8. **Everything works without a mouse,** and focus is visible.
9. **Movement is short, and only where the twenty rules allow it** (`design-quality` → `motion.md`; its character from `taste.md`, by level). Nothing rises in on scroll, no page entrance: people see this screen forty times a day.
10. **Every action answers,** within 0.1 s and in view (`design-quality` → `speed.md`). An app that blocks, or stays silent, feels broken.
11. **One idea, one hand** (`taste.md`): buttons, progress bars, movement and drawings all fit the app's personality, and one detail is remembered. Nobody else's illustrations.
12. **Rows, cards and columns of one kind have one size** and are never stretched to fill the screen (`dashboard.md`).
13. **Dark mode on the web: ask the owner,** together with the brand sheet, or let them switch it on in Studio. They see their look in light and dark when they choose it. A native app follows the system: its platform file says how.

## Different from the shared design rules, on purpose

`design-quality` was written for pages. In an app these are right, and a verifier doesn't report them:

| | In an app |
|---|---|
| **The second button** | An outline, next to the filled main one |
| **A card** | Flat: no border and no shadow, one step lighter than the page. A very soft shadow (about 8%; up to 16% on hover, when the whole card can be clicked) only when the look is built on depth. Borders only when the whole app is in one color |
| **A number card** | May have a small chart, when there's real history (`dashboard.md`) |
| **A state** | A word on a light color. Only for states, not for counts and labels |
| **Movement** | A small spring on what opens or lands. Layers at different speeds beside the sign-in form and in the header of the first screen. A drawing or a character that looks, blinks and answers. All from `taste.md`, and one idea |

<!-- Sources, in our own words: Miksadev's rules; unslop by Damir Sokolovsky (github.com/heydamir/unslop, CC BY 4.0, changed). -->
