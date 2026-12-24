---
name: app-design
description: How a web app's screens look and work - turning the design or the brand sheet into the shadcn theme so the app doesn't look like every other one, density by use, what opens in a page, a side panel or a dialog, lists, tables, forms, settings, dashboards, empty and error states, phones, motion. Load for every UI task in the app, in Foundation, and in /plan-project when there's no design.
---

# App design

A website is looked at once. An app is used every day by somebody with a job to do. So the look carries the brand, and the screen gets out of the way.

On top of `design-quality` (`look.md`, `ux.md`, `signs.md`). Where they differ, this one wins for screens behind sign-in. A public page (landing, pricing) is a page: `marketing` and `design-quality`.

| Now | Read |
|---|---|
| There's no design: what to ask, and from answers to the theme | `references/start.md` |
| A list, a detail, a form, settings, sign-in, the first run; what opens where; phones | `references/screens.md` |
| A dashboard, numbers, charts, a sidebar, a table | `references/dashboard.md` |
| Words on the screen | `copywriting` → `references/interface.md` |
| Skeletons, instant answers | `skeleton-loading`, `optimistic-ui` |

## The theme comes before any screen

shadcn as installed looks like every other app made this way: the same font, the same gray, the same corners, a thin border on every card. **One of M01's first tasks changes that,** from the design or the approved brand sheet, and every screen depends on it:

1. **`src/styles/globals.css`:** the brand's values under shadcn's own names, `--background`, `--foreground`, `--card`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--radius`, `--chart-1` to `--chart-5`, `--sidebar…`. Keep the names, so new components fit by themselves. Shades the brand needs go above them as plain variables, and the names point to them. `--accent` in shadcn is the quiet hover color; the brand's accent is `--primary`.
2. **Fonts** through `next/font`, not the starter's: a body font that reads well at 14 px and has `tabular-nums` (`design-quality` → `fonts.md`).
3. **The primitives in `src/components/ui/`** are ours to change: cards without a border, told apart by a step of the surface; the second button filled in a quiet color; corners from the style; hover that goes darker.
4. **A page that shows it all:** colors with their contrast, type, every primitive in every state, a sample table and form. Not in production.

No screen has a color, a font or a corner of its own.

## The rules

1. **One job per screen,** and the most frequent action is the easiest to reach.
2. **The same thing is in the same place everywhere:** page title left, main action right, filters above the list.
3. **One main button per view.** Dangerous actions are quiet, apart from the others, and ask first.
4. **Color means something.** The accent is for the main action and what's selected. Red, amber and green are for states, always with a word or an icon.
5. **Every view has four more states:** loading, empty, error, no access. They're designed with it, not after.
6. **Long content is the normal case:** the longest name, 0, 1 and 10,000 rows, a language that needs a third more room.
7. **Keyboard:** everything works without a mouse, focus is visible, Enter sends, Escape closes.
8. **Type:** 14 px for a dense screen on a desktop, 16 for text that's read and for everything on phones. Page title 24 to 30.
9. **Motion is short:** 150 ms to react, 200 to 250 to open. Nothing rises in on scroll, nothing bounces, no page entrance: people see this screen forty times a day.
10. **Dark only when the owner wants it.** The names above make it possible later without touching a component.
