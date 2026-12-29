# An app's folder

In a project it's `docs/design/studio/`. An agent changes only this folder.

| File | What's in it |
|---|---|
| `studio.json` | The name and language, the colors and fonts to choose from, the look it starts with, the flows with their screens, and the arrows |
| `app.tsx` | `screens`: one component per address. `info`: the content of `studio.json`. `guide` (optional): the app's own words and samples in the style guide. Its shape: `AppGuide` in Studio's `frame/guide/words.ts`; the sample's `guide.tsx` uses all of it |
| `state.ts` | What changes while somebody clicks through the design, all of it here: the sample shows how. Never a `let` beside a screen, because the finished app can't have one |
| `look.css` | Its fonts, its own colors, and ways of drawing a part that no other app has. Own colors go under `:root, .dark` |
| `fonts/` | The font files, `.woff2` only, with their license. Nothing is loaded from the network |
| `screens/`, `pieces/`, `data/` … | However the app wants it. `@/` looks in this folder first, then among Studio's parts |
| `notes.json` | The notes on the screens. Written by `loxper-studio note` and by the board, never by hand |
| `look.json`, `ready/` | What was chosen on the board, and what Confirm wrote. Never by hand |

## studio.json

| Field | What it says |
|---|---|
| `name`, `lang` | What the app is called, and the language of its words (`en`, `sr-Latn`) |
| `home`, `missing` | The screen that opens first, and the one shown for an address that isn't there. Both are in `flows` too |
| `colors` | Main colors to choose from: `["#2275b5", "Its name"]`. Ours is the first |
| `fonts` | `id`, `name`, `head`, `body` (the families), `why` in two words, `pros`: three short lines |
| `look` | Anything that differs from Studio's start: the names and values under **The parts** below. `tok` gives single colors their own value, light and dark: `"tok": "background=#dcdfdc,dark background=#171a18"`. It's the way out of the usual grays |
| `flows` | `id`, `name`, `say` (one sentence), `face` (a picture) or `sign` (a word like `letter`, `waits`, `lost`, `money`, `gear`), and `screens`: `[address, name]`. A panel or a dialog has a third one, `"view"`. `loading/<address>` shows a screen while it loads |
| `links` | `[from, selector, to]`: the arrow starts at that element. Every one is tested by pressing it |
| `under` | A panel or a dialog, and the screen it opens over |
| `loading` | The first word of every address that loads something |
| `kinds` | The app's own ways to draw a part, offered first: `"button": [["ticket", "Ticket", "A bite out of each side"]]`. Any key under **The parts** can get one. Drawn in `look.css` as `[data-button="ticket"] [data-slot="button"]`, and used only when `look` names it: `"button": "ticket"` |
| `own` | Parts only this app has: `id`, `group`, `name`, `say`, where they are (`sel`), and what can be chosen: `key`, `title`, `list`. `"lines": true` when it's drawn with a line of its own |
| `rules` | What always or never holds in this app: `id`, `kind` (`always` or `never`), `rule`, `why` |
| `about` | Shown before anything else. `say`: the app in two sentences. `people`: `name`, `say`, `face`. `why`: three times `[what we chose, the reason]`. `show`: the screen next to it. `idea`: the one idea, in one sentence. `given: true` when the design is theirs, and `why` then says what was read from it |

## app.tsx

```tsx
import { Today } from "@/screens/today"
import info from "@/studio.json"

/* An address is a word, and more after slashes: "client/ana" shows the screen `client` with args ["ana"] */
export const screens = { today: Today }
export { info }
```

## look.css

```css
@import "./fonts.css";
:root, .dark { --paper: color-mix(in oklab, var(--primary) 8%, #ffffff); }
@theme inline { --color-paper: var(--paper); }
```

Every color, size, corner, shadow and time has a name, and a screen uses only names: `bg-card`, `text-muted-foreground`, `rounded-card`, `text-h2`. They're in Studio's `parts/styles/theme.css`, and worked out in `look/`. `h1` to `h4` have their size from the scale, without a class. `look.css` comes last and stands outside Tailwind's layers, so it wins over a class: keep its selectors narrow. An address of a color on a page is a mistake that the project's own check finds.

## In a screen

- `<main>` holds what loads. `data-load="solid"` is one gray shape, `"hide"` isn't there yet, `"quiet"` stays. Text, buttons and fields turn gray by themselves. **A drawing of your own needs `"hide"`,** or it shows something that hasn't loaded. `data-known` marks what the app knows before it loads, such as a heading: never something with data in it.
- `<Button {...to("client/ana")}>` leads somewhere, and Studio finds it by `[data-go='client/ana']`. `say("Saved")` shows a notification. Both are in `@/lib/studio`.
- `data-name="The seat"` is what a part is called when somebody points at it.
- `data-design-ok="why"` marks what isn't the app's own color, such as another company's logo.
- After the yes the same files move into the app, and React's own rules are checked there: nothing outside a component, and nothing a list counts with, gets a new value while it draws (`let y` that a `.map()` adds to). Work it out first.
- Everything works as far as it can without a server: typing, tabs, menus, choosing, opening. What's made up is in `data/`.

## A screen that isn't drawn yet

Every address of `studio.json` is in `app.tsx` from the start. Until its screen is drawn, its file holds only the app's own frame with the bars, and gray shapes where the content will be:

```tsx
import { Coming } from "@/components/coming"
export function Clients() { return <WorkPage at="clients"><PageHead title="Clients" /><Coming as="list" /></WorkPage> }
```

`as` is what comes nearest: `list`, `cards`, `form` or `read`. On the board it's a skeleton with "Not drawn yet", and its links aren't checked. Write `<Coming>` in the screen's own file, never in a shared piece. **Never put half a screen on the board:** keep `<Coming>` until the whole screen is written, then replace the file at once. `check` names what's left. Nothing can be confirmed or moved while a screen still has it.

An email is a letter in `@/mail/letter`, shown in `@/mail/inbox`, with only what mail programs can draw.
