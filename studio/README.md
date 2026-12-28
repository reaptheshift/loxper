# Loxper Studio

See and shape your whole app before it's built: every screen next to each other, on a computer, a tablet and a phone, each one usable. One look changes them all, and when you confirm it, your agents get it as a rule.

Studio is a part of [Loxper](https://github.com/reaptheshift/specpilot), the spec-driven workflow for Claude Code, and a package of its own: a project without screens never needs it.

## Start

```sh
npx loxper-studio
```

It opens the app of the project you're in (`docs/design/studio/`) and prints one link. In a folder without one it opens the sample, Stalls, a box office for small cinemas. Ctrl+C stops it.

- Node 20.12 or later. It answers only on this computer (`127.0.0.1`), and nothing you do in it leaves the computer.
- `loxper-studio check` says whether everything builds, every screen opens and every link leads where it says.

## What you do in it

1. **Look around.** Arrows go from every button to the screen it opens. Press a screen to use it, expand it to see it alone, and switch on a slow connection to see how it loads.
2. **Change the look:** colors, letters, corners, and how each part is drawn. Every screen follows at once, in the light and the dark version.
3. **Point at something and say what you want.** Your agent changes the screen while you watch. Every change can be undone.
4. **Read the style guide and confirm it.** That writes the finished parts and styles, and the rule every agent follows from then on.

**Notes** are for what a screen can't say by itself. Point at a part and keep your words there as a note: it goes into the plan ("only managers see this"). The designer leaves notes too, wherever something was assumed. You say yes, or what it should be.

## For the agent

`loxper-studio --help` lists the commands: `check` and `pictures` show the agent its own screens in the Chrome, Edge or Chromium that's already on the computer; `wait`, `say` and `done` are the conversation; `note` and `notes` are the notes.

How an app's folder is written: [FORMAT.md](FORMAT.md), or `loxper-studio format`, which also lists every part.

## What Confirm writes

- `docs/design/studio/ready/`: the parts and `styles/`, with only the chosen look in them. The build takes them as they are, and gives the screens real data.
- `docs/design/style.json` and `.claude/rules/project/design.md`: the values and the rule, checked by the workflow's `design-check`.

## License

[MIT](LICENSE). Fonts, icons and shadcn/ui: [LICENSES.md](LICENSES.md).
