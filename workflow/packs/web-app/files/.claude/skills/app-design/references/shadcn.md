# shadcn/ui without the shadcn look

shadcn gives clean, accessible parts. As installed it also gives the same app everybody else has. We keep the parts and change the values: that's all it takes, and nothing has to be rebuilt.

## The theme, one of M01's first tasks

1. **`src/styles/globals.css`:** the brand's values under shadcn's own names, `--background`, `--foreground`, `--card`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--radius`, `--chart-1` to `--chart-5`, `--sidebar…`. Keep the names, so new components fit by themselves. Shades the brand needs go above them as plain variables, and the names point to them.
   - `--accent` in shadcn is the quiet hover color. **The brand's accent is `--primary`.**
   - `--background` and `--card` are one step of lightness apart, so a card needs no border.
   - `--ring` is visible on every surface: 3:1.
   - The shared times and curves, and the "reduce motion" block (`design-quality` → `motion.md`), go into the same file.
2. **The font** through `next/font`, not the starter's: one sans-serif family that reads well at 14 px and has `tabular-nums`. When the look has a second one for large headings (`start.md`), it's a variable of its own, used only there.
3. **The parts in `src/components/ui/`** are ours to change:

| Part | As installed | Ours |
|---|---|---|
| Card | Border and a small shadow | Flat: a step of the surface, no border, no shadow. A very soft one (8%, 16% on hover when it's clickable) only when the look is built on depth |
| Button | No answer to a press, or a jump of a pixel | `active:scale-97`, 99% when it's wide; working, done and failed in one shared button (`design-quality` → `speed.md`, S2) |
| Menu, popover, select | A line or a ring around it (`border`, `ring-1`) | No line and no ring: its own surface and one soft shadow. Grows from its button (`origin-(--radix-…-content-transform-origin)`), 180 ms |
| Sheet | Opens in 500 ms, closes in 300 | 280 ms both ways, ease-out |
| Tooltip | Every one waits and fades | One provider with `delayDuration={400} skipDelayDuration={300}`; the fade only on `delayed-open` |
| Alert, a colored message | A line around the color | Only the color |
| Progress, tabs, switch | A plain bar and the kit's movement | The app's motif in two or three of them, and movement by level (`taste.md`, 2 and 4) |
| Second button | `outline`, in the same gray as everything | `outline`, with our line, corner and hover |
| Hover | The same color, more transparent | A step darker; a dark button goes lighter |
| Corners | One radius for everything | From the brand sheet. Inner corner = outer one minus the padding |
| Badge | A filled pill | A dark word on a light tint of the state's color, 4.5:1, with the app's corners. Only for a state |
| Password field | None: an `Input` alone | One shared field with the eye button that changes (`screens.md`, **Sign-in**), `Eye` and `EyeOff` from Lucide |
| Sign-in with Google, Apple… | Lucide has no company logos | The company's own SVG, in `src/components/`, in its colors |
| Sidebar | Its own width and look | Collapses to icons (`collapsible="icon"`) with tooltips, remembered |
| Toast (`sonner`) | Bottom right | Bottom center: the corner is for chat support |
| Heights | The same in every app | From how it's used (`start.md`): 32 to 36 dense, 40 middle, 44 loose and on touch |

4. **A page that shows it all** (`SKILL.md`), not in production.

## Signs that nobody touched it

- The starter's font, a plain gray theme with one black button
- A border on every card, a card inside a card, everything in a card
- Four equal number cards with an icon in the corner, and an area chart under them
- An icon in front of every label and heading; a badge on everything
- Gray `muted-foreground` text for things people have to read
- `transition-all` on everything; a sheet that takes half a second
- A dialog for every edit, a toast when nothing changed
- The block from shadcn's examples with other words in it

A ready block is a start for the code, never for the layout: what's on the screen comes from the map (`docs/design/app-map.html`).

Before adding a part, look in `src/components/ui/` first, then add it with the `shadcn` skill and pass it through the table above. Skeletons and instant answers: `skeleton-loading`, `optimistic-ui`.
