# The visual builder: notes to start from

Written on 2026-12-28, at the end of the work on the five styles, for the next session. Not shipped. Start with `/visual-builder` in the root of the repository.

"Visual Studio" is the owner's working name. It's also the name of Microsoft's editor, and we recommend VS Code to people, so it needs another one (question 5 in `builder-questions.html`).

## What the owner wants

In their words (2026-12-28, shortened):

- "A more interactive way of having this visual style builder, and it needs to be in Loxper's own branding. We need to define how Loxper's branding looks like, but we can just create wireframes."
- "I want to guide people through all the processes for choosing and creating their own design." They answer questions "preferably on the screen", choose between options, are asked about colors, and "which design does feel like most connected to your own brand".
- "We're not gonna copy that exact template, but we're gonna use some of the core elements that are responsible for the overall look and feel." Fonts and border radiuses can change. "On Startup, we can even use different border radiuses."
- **"The main thing here is to convey an emotion."**
- First for people who have no design for their web app, then for websites, later for the other things Loxper builds.

**The five styles are approved** ("I do really like the styles and how everything is packed"). Favorites: Cheeky, then Homely; Startup was the favorite on 2026-12-25.

## A style is an emotion

**Decided later the same day:** people see their own app in all five. A style is the bare bones, not a big template, and the other screens are made for each app in that style (`builder-answers.md`).

This table is Claude's reading of the trial app. The owner confirmed what stays (question 16). The last column is still only a suggestion.

| | It should feel | What makes it that style (stays) | What people can change |
|---|---|---|---|
| **Precise** | In control. Nothing gets past me | Everything small and close together, one screen shows it all, details from the side, quiet movement | Font, corners 0 to 10, accent, menu at the side or on top |
| **Startup** | Sharp, new, sure of itself | Cells joined edge to edge, big type, a button in two parts, a menu made of cells | Font, **corners too**, which part of the button has the color, how big the type is |
| **Homely** | Somebody knows me here | One thing at a time, a lot of room, people before numbers, icons above words | Font (friendly), corners 12 to 28, pictures, how warm the grays are |
| **Cheeky** | This makes me smile | Tiles, very big numbers, chunky buttons with a thick bottom edge, bounce, a character with opinions, humor in the texts | The character, how loud the humor is, font (round), tile colors |
| **Artistic** | I'm in somebody's studio | A workbench: windows people move, switches, one live 3D thing, dark outlines, spring | The thing in 3D, the pattern behind, how thick the outlines are |

What they were built with, in the first line of each file in `workshop-app/`:

| | Corners (card / button) | Button height | Padding | Text | Font |
|---|---|---|---|---|---|
| Precise | 7 / 6 | 34 | 24 | 14 | System |
| Startup | 0 / 0 | 42 | 24 | 15 | System |
| Homely | 20 / 26 | 48 | 32 | 17 | Avenir Next |
| Cheeky | 18 / 14, 2 px line | 46 | 24 | 16, weight 500, headings 750 | SF Pro Rounded, Nunito |
| Artistic | 10 / 9, 1.5 px line | 42 | 26 | 15 | Helvetica |

The Apple fonts are only on Apple's computers. The builder needs fonts everybody has the right to use, from `design-quality` → `references/fonts.md`.

## What we have already

The trial, `workshop-app/index.html` (opens by itself, no server), is a real app in five styles with a first builder around it:

1. **Logo:** bring your own (it stays on the computer) with an honest review and cleaned versions, or start from one of ours. Shown in the menu, in the dark, in a browser tab, on a phone.
2. **Colors:** ready palettes, from the logo, or your own. Every shade is worked out so that text can be read, in light, in the dark and in charts.
3. **Pictures:** photographs, 3D or drawings.
4. **Style:** the person guesses first, five live windows play by themselves, then our recommendation with the reason.

Then a panel at the side to change anything and to try messages, states and sizes.

**Worth keeping:** `palette.js` (all shades from two colors), `logo.js` (the review and the versions), `chart.js`, the live windows (`#embed=1`), the rules for movement in `base.css`.

**What's missing:**

- It knows only Ana's workshop. Real people have to see **their** app.
- It asks nothing about the person, their customers or the emotion. The recommendation is written by hand (`OURS` in `studio.js`).
- A style is all or nothing: no font, corners, density or loudness to change.
- What comes out is a few lines to copy. No agent reads it.
- It has no look of its own, and no Loxper.

## What the owner has taught us

- **Real screens that move,** never mock-ups. Three small cards were refused: the difference couldn't be seen.
- **The person guesses first,** our recommendation comes after, with the reason.
- **The same colors, logo and pictures in every style,** so that only the feeling is compared.
- Ask in plain words, with something to look at. Few questions for the people whose app it is.
- Mostly white, flat, no shadows, no gradients, no serif in apps, no line around what already has a color. Accent colors are for buttons, menus stay neutral (Cheeky, 2026-12-28).
- One size for the same kind of thing. What belongs together stands together.
- Logos and social icons are the real ones. What's drawn has to be correct.
- Nothing see-through, no popovers on phones.

Everything, with dates: `taste-answers.md` (the newest part wins). The rules that hold in every style and that the builder never lets people break: `packs/core/files/.claude/rules/general/interface.md`, `design-quality` → `motion.md`, `speed.md`, `app-design` → `dashboard.md`, `screens.md`.

## Loxper's own look

There's no brand yet, only three looks that don't match:

| Where | What it looks like |
|---|---|
| The hero (`assets/loxper.png`) and the Loxper game | Pixels: the title in gold, night purple, cyan and pink lines, a robot in its own color for each of the crew |
| The terminal | Its own palette and the pixel title (`src/ui.ts`) |
| The Plan overview | Light or dark, violet `#7c5cdb` and gold `#b7862b`, system font (`overview.css`) |
| `assets/banner.svg` | A gradient in blue, violet and green. The owner doesn't like gradients in apps |

Settled: the name, the tagline "spec-driven agentic development", the crew (Sveta, Rade, Toma, Vida, Spasa).

**One thing to watch:** the builder shows other people's brands. If Loxper is loud around them, nobody can judge their own colors. My suggestion: Loxper is quiet and neutral around the preview, and has character in the questions, the transitions and the end.

**The workflow never needs the game.** The builder may share the crew with it, but no file.

## Where it meets the workflow

- Today `plan-project` 4b is the conversation, 4c the map of screens, 4d three dashboards drawn by an agent. The builder would take over 4d and probably part of 4b (the seven questions in `app-design` → `start.md`).
- The map comes first: what's where is agreed before how it looks. It also gives the builder the real names of the screens.
- What comes out has to be readable by agents: one file with the choices, and from it the tokens and the brand sheet. Today that's `docs/discovery/brand.md` and `docs/design/brand-sheet.html`.
- The core can't assume a technology: the result is values and rules, not Tailwind or React.
- Everything stays on the person's computer, the logo too.

**The biggest open question:** who makes the preview of the person's own app? My suggestion: the builder has fixed, well-made screens in five styles and gets the words, the data and the pictures from the plan (`{people, things, states, numbers}`). While people choose, an agent only fills in one data file and draws nothing: that's fast and always looks good. The price: an unusual app sees a relative of its screens. So at the end an agent draws their own main screen once, in the chosen look (question 30).

## The order I suggest

1. ~~The owner answers `builder-questions.html`.~~ Done on 2026-12-28: `builder-answers.md`, which wins over this file. What's left to settle is at its end.
2. The flow in gray: every step as a wireframe that can be clicked through. A yes.
3. Loxper's look: two or three directions shown on the same step. A yes.
4. The app builder, tried on two very different made-up apps.
5. The way into `/plan-project`, and the five styles into the pack (the list of files is in `../notes/tasks.md`, task 9).
6. A real `/plan-project` run. Then websites, with their own round of questions about taste.

## Still open from the trial

- The open page in the menu is neutral in Cheeky. In Artistic it's solid blue, in Precise and Homely light blue. By the same logic they'd be neutral too. Not decided.
- Nothing was tried on a real phone, or with a real phone's keyboard.
