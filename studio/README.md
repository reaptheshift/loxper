# Loxper Studio

Answer planning's questions with a tap, then see and shape your whole app before it's built: every screen next to each other, on seven sizes from a big desktop to a phone, each one usable. One look changes them all, and when you confirm it, your agents get it as a rule.

Studio is a part of [Loxper](https://github.com/reaptheshift/loxper), the spec-driven workflow for Claude Code, and a package of its own: planning works without it too.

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
3. **Point at something and say what you want.** Your agent changes the screen while you watch. Every change can be undone. Want several things? Open up to three conversations, and they're made at the same time.
4. **Read the style guide and confirm it.** That writes the finished parts and styles, and the rule every agent follows from then on.

**Notes** are for what a screen can't say by itself. Point at a part and keep your words there as a note: it goes into the plan ("only managers see this"). The designer leaves notes too, wherever something was assumed. You say yes, or what it should be.

## Planning's questions

`/plan-project` offers it: one question on a screen instead of a long list in the chat. Tap an answer, take our picks for the rest, or say something else, typed or out loud. **What does this mean?** explains every question, and **Ask AI** answers anything else right there, on every screen: it knows your answers and can look things up. The answers are saved in your project, word for word.

**It stays with you through all of planning,** in five steps: your idea, how it works, the plan, the design, the build. The board beside it shows only what the step is about, and what your agent writes comes up by itself. Something's wrong in the plan? Say it there, and it's corrected. **Needed from you** is a list of its own: accounts, keys and decisions only you can take care of, step by step, with what you see when a step worked. A separate agent then checks every step, and says exactly what's still missing. `loxper-studio plan` opens it any time.

**Start the build** is one button. It works when your plan has your yes and everything needed from you is there and checked, so nothing stops halfway. Then Claude Code builds in a session of its own, in auto mode, so it doesn't stop to ask before every step, as many tasks at the same time as the plan allows. You see every milestone on a map and its tasks as a table, and can open the session in your terminal. You'd rather have it in VS Code? It opens there with the command written.

**Speaking** works everywhere you can type, in the questions and in the design. It uses Whisper Large V3 Turbo through [whisper.cpp](https://github.com/ggml-org/whisper.cpp), on your computer. Nothing you say leaves it, and the recording is deleted once it's written down. If another app for speaking already keeps that model on your computer (SpeakType, Handy, VoiceInk, MacWhisper, superwhisper), Studio uses it where it is. If not, it's one download of 574 MB into `~/.loxper/voice`, after you press the button. For another folder, set `LOXPER_VOICE=<folder>`; for a model you keep somewhere else, `LOXPER_VOICE_MODEL=<file>`. whisper.cpp itself comes from Homebrew on a Mac; on Windows and Linux your agent tells you what's needed.

## For the agent

`loxper-studio ask` opens the questions, and [QUESTIONS.md](QUESTIONS.md) (`loxper-studio ask format`) says how a round is written.

`loxper-studio --help` lists the commands: `check` and `pictures` show the agent its own screens in the Chrome, Edge or Chromium that's already on the computer; `wait`, `say` and `done` are the conversation; `note` and `notes` are the notes.

How an app's folder is written: [FORMAT.md](FORMAT.md), or `loxper-studio format`, which also lists every part.

## What Confirm writes

- `docs/design/studio/ready/`: the parts and `styles/`, with only the chosen look in them. The build takes them as they are, and gives the screens real data.
- `docs/design/style.json` and `.claude/rules/project/design.md`: the values and the rule, checked by the workflow's `design-check`.
- **In a Next.js project the screens move in by themselves:** `loxper-studio move`. `loxper-studio compare` then says whether your app is still the design you said yes to, pixel for pixel and word for word.

## License

[MIT](LICENSE). Fonts, icons and shadcn/ui: [LICENSES.md](LICENSES.md).
