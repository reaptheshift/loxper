# The style guide: the values, the rule and the check

General rules say what good looks like. This says how **this** project looks, so that the tenth screen looks like the first, whoever builds it. For everything people look at, with a design or without.

| | What | Where |
|---|---|---|
| **The values** | Every color, size, corner and shadow, by its name | `docs/design/style.json` |
| **The rule** | The same, for the agents, loaded in every session | `.claude/rules/project/design.md`, written by the script, never by hand |
| **The script** | Finds what isn't in the style guide | `node .claude/tooling/design-check.mjs` |
| **The judge** | Sees what a script can't | `judge.md`, next to this file |

**What wins when they disagree:** `rules/general/interface.md`, then the project's rule, then the template, then general advice. The owner can turn off anything about taste, and never what keeps the product readable and fast.

## 1. Making it

**After Studio it's already made:** Confirm there writes `style.json` and the rule (`studio.md`). M01 moves the screens and points `tokens` to the files in the code (`connect.md`).

1. **Take the values from what the owner approved:** the brand sheet, or their own design (Figma variables, the code's tokens, a brand guide). In an adopted project, from the code as it is. Two values that almost match are one question to the owner, not two names.
2. **Write `docs/design/style.json`:**

```json
{
  "name": "Example",
  "confirmed": null,
  "tokens": ["src/styles/globals.css"],
  "mails": ["emails/"],
  "dark": "class",
  "colors": {
    "page": { "light": "#ffffff", "dark": "#101214", "for": "behind everything" },
    "ink": { "light": "#14181d", "dark": "#f4f6f8", "for": "words" },
    "main": { "light": "#2275b5", "dark": "#5fb0ea", "for": "the main button, and nothing else" }
  },
  "fonts": ["Inter"],
  "sizes": { "h1": [40, 32], "h2": [32, 26], "text": [17, 17], "small": [15, 15] },
  "fluid": [360, 1440],
  "spaces": [4, 8, 12, 16, 24, 32, 48],
  "corners": [12, 20, "round"],
  "shadows": [],
  "gradients": false,
  "blur": false,
  "lines": ["table"],
  "browser": [],
  "always": ["Show progress as the mountain"],
  "never": ["No exclamation marks"],
  "own": ["What the owner asked for, in their words"],
  "parts": [{ "name": "Button", "file": "src/components/ui/button.tsx", "use": "One main one on a screen, the others quiet" }],
  "waiting": []
}
```

| Field | What it says |
|---|---|
| `tokens` | The files where the values are written in the code. The only place where a color may stand as a number |
| `mails` | Folders with emails. They need written-out values, so `code` skips them and `mails` checks them |
| `dark` | How the dark version is switched on: `class` (`.dark` on `html`) or `media`. It's checked when a color has a `dark`. A part with a class `dark` of its own stays dark in the light version, and is checked against the dark values |
| `sizes` | On a computer, on a phone |
| `fluid` | The two widths between which every size grows by itself, from its phone value to its computer value. In the code each one is a `clamp()` in `rem` and `vw`, never `vw` alone, and the largest is at most 2.5 times the smallest: that keeps the browser's zoom working (`look.md`). Left out: only the two values are allowed |
| `corners` | In pixels. `"round"` allows pills and circles, `"30%"` a corner that grows with the thing |
| `shadows` | Exactly as in the code, also a line drawn as one (`inset 0 -3px 0 var(--main)`). None: `[]` |
| `lines` | Selectors where dividers are allowed. `["*"]` allows them everywhere |
| `browser` | Fields the browser may draw by itself, such as `"file"` or `"date"`. Normally none |
| `parts` | The shared components. One line each on when it's used |

3. **After the owner's yes, never before:** `node .claude/tooling/design-check.mjs confirm`. It writes the date and the rule, and seals the values: from then on a changed color is a finding.

## 2. Checking a task

After every task with a screen, before handing over:

```sh
node .claude/tooling/design-check.mjs code --since <base revision>
node .claude/tooling/design-check.mjs pages --base-url <URL> --routes </a,/b> --out .evidence/<run ID>/<ID>
node .claude/tooling/design-check.mjs mails <the finished HTML files>
node .claude/tooling/design-check.mjs words --since <base revision>
```

- `code` and `pages` find different things. Run both. `mails` only when the task touches an email, `words` when it writes something people read.
- `pages` runs where Playwright is installed. It opens each page on a computer and a phone, in light and dark, saves a picture with every finding marked, and writes `design.json`. Behind a sign-in: `--storage-state <file>`.
- **It sees a page as it is when it opens.** What opens with a press (a menu, a dialog, a message) isn't on it: look at those yourself, and give them an address of their own where the project has a page for its parts.
- **In an adopted project** old screens may hold values from before. `code --since` shows only what the task changed; what `pages` finds in parts the task didn't touch goes under notes, not into its findings.
- Exit code 1 is **Major**. Exit code 2 means nothing was checked: the reason is printed, and the criterion is NOT VERIFIED.
- **A real exception** (another company's logo colors, the colors a customer chose for their school, a chart in a photograph) is marked where it stands, with its reason: `design-ok: <why>` in a comment on the line or the one above, `data-design-ok="<why>"` on the element. The verifier reads the reasons. "It looks better" isn't one.

## 3. When something is missing

**During a build nobody is asked, and nothing is invented.**

1. Make the missing part from the closest one that exists: its color, corner, letters. A tooltip next to a dark message is dark, with the button's corner.
2. Add it to `waiting`: `{ "name": "Tooltip", "file": "…", "from": "the message's color, the button's corner", "task": "T012" }`. Then `node .claude/tooling/design-check.mjs rule`, so every agent after you uses the same one.
3. **A new color, font, size, corner or shadow is never added this way.** Take the closest one, and write in the report what was missing.
4. **At the end of the milestone** the owner sees everything in `waiting`, in one message, each with a picture and what it was made from. A yes moves it to `parts`. A no is changed the same day, as rework of the task that made it. Then `rule` again.

When the owner themselves changes a value, change `style.json` and the token file together, run `confirm`, and check every page, not only the new ones.
