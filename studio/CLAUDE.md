# Working on Loxper Studio

The npm package `loxper-studio`. The root `CLAUDE.md` says how it meets the workflow; this file is about Studio itself, and `FORMAT.md` has the format of an app's folder. The plan, step by step: `../workflow/notes/studio-plan.md`. The owner's words: `../workflow/notes/builder-answers.md`. Open work: `../notes/tasks.md`.

## Layout

```
bin/loxper-studio.mjs   the command: open, and what agents use (format, check, pictures, notes, wait, say, done, ask)
FORMAT.md               how an app's folder is written. `loxper-studio format` prints it, with every part
QUESTIONS.md            how a round of planning's questions is written, and how the agent listens. `loxper-studio ask format`
server/                 the local server, plain Node
  http.mjs              what both servers share: who may talk to them, sending files, ports, the agent's key
  server.mjs            the board: its addresses, building again after a change
  ask-server.mjs        planning's questions: a page and a server of their own, because they come before there's an app
  wall.mjs              what stands on the board: docs/constitution/, docs/plan/, docs/design/ and the rounds. It writes nothing
  places.mjs            the doors from the board: the design and its picture, and the game through the project's own launcher
  ask-ai.mjs            Ask AI and Bojan's own answers: Claude Code with `-p`, only for reading, in a session of its own
  build.mjs             starting the build: Claude Code in a session of its own (`claude --bg`), how it's going, and opening it in the terminal
  questions.mjs         a round: what's wrong with it, the answers so far, and the file they're saved to
  voice.mjs             speaking: whisper.cpp, the model's download, and what's missing on this computer
  app-folder.mjs        finds an app's folder and says what's missing in it
  bundle.mjs            the app as one script and one style file, in memory
  changed.mjs           which screens a save really changed. Only those load again
  coming.mjs            which file a screen is drawn in, and which screens aren't drawn yet (`<Coming>`)
  requests.mjs          what was asked, done and undone. Kept in the computer's temporary folder
  desks.mjs             every request's desk: a copy of the app's folder, in docs/design/.desks/ (git never sees it)
  merge.mjs             puts two changes of one file together, and says where only a person or an agent can
  notes.mjs             the notes on the screens, the designer's and the owner's (notes.json in the app's folder)
  browser.mjs           the Chrome, Edge or Chromium that's already here, driven without any package
  shots.mjs             the board's pictures: one of every screen, small and large, taken in the background and kept under what it was made of
  screens.mjs           pictures of the screens, and trying every screen and link
  format.mjs            FORMAT.md and the list of parts, for the agent that draws
  confirm.mjs           the yes: ready/, style.json and the rule
  move.mjs              after the yes: the screens, parts and data into a Next.js project, with its imports and links. moved.json says what was moved, so a file somebody worked on is never overwritten
  compare.mjs           every screen here and in the app, on seven sizes: the pixels and the words
  png.mjs               reads a picture and finds what differs between two
  chosen-css.mjs        leaves only the chosen ways in the styles
  style-guide.mjs       the look in the format of the workflow's design-check
look/                   the look as numbers. The server, the page and the screens all read these five. sizes.mjs has the seven sizes and what grows with the window
app/                    Studio's own page: plain JavaScript, no build step, the Close up look
  questions.html, questions/   planning's questions. words.js has everything the page says, in English and Serbian. steps.js says which of the five steps it is, screens.js draws the left side, wall.js the board, scenes.js and city.js the places it stands in and the crew, talks.js what they say. services.js finds a service by its name, brands.js has the icons (written by scripts/brands.mjs, never by hand)
  pictures.js           takes the server's pictures and puts them under the screens. frames.js decides which screen has to be the real one
  voice.js, css/voice.css      the microphone, for both pages
frame/                  what runs inside every screen: the look, loading, pointing, the style guide (guide/)
parts/                  shadcn/ui, changed. The only parts an app has, and what a project gets
  styles/kinds.css      every way a part can be drawn, as [data-card="line"]
sample/                 Stalls, the app that ships with Studio
examples/bisque/        Bisque, an invented app drawn by agents from half a page, to try the workflow's step 5b. Not shipped
examples/jeti/          Jeti, the owner's app. Only on their computer (ignored by git): the origin of its photographs isn't known. Open it with `node bin/loxper-studio.mjs --app examples/jeti`
```

## Decisions (the owner's; don't reopen)

- **The design first, the style guide after it.** No wireframes.
- **One question on a screen,** three at most, and nothing extra on the page.
- **Every design is unique.** An app brings its own ways and its own idea; Studio has no templates.
- **Studio's own page is Close up:** Schibsted Grotesk, square corners, filled Phosphor icons, neutral grays, light and dark.
- **Questions are tapped, not typed** (2026-12-29): one on a screen, and nobody is sent on by a tap. What isn't answered is seen all at once with what we recommend, before it can be taken at once. What we recommend has its reason, their own words typed or spoken, and an explanation for every one. How technical somebody is isn't asked.
- **Planning is five steps** (2026-12-29): your idea, how it works, the plan, the design, the build. The board beside it shows **only what the open step is about**; what's needed from them stands apart. The bar on top is plum by day and by night, the board stands in another place for every step, and Pause stops everything that moves. No dividers.
- **The build doesn't start until everything needed from them is done and checked** (2026-12-29), by a separate agent, step by step. The last step is called **the build**: a map of the milestones, a table of the open one's tasks, and one button that builds as much as possible at the same time in a session of its own.
- **Real services have their real icons,** from a source that can be checked (`scripts/brands.mjs --check`). Never draw one or take it from a site that collects logos.
- **A microphone in every place to type,** on both pages: `voiced(place)` from `app/voice.js`, and every place has a name of its own.
- **Seven sizes** (2026-12-29): 1920, 1440, 1240, 991, 768, 486, 360, in one menu with icons and pixels, never a row of buttons. The design is checked by the person's own eye on them, not by an agent.
- **Sizes are fluid:** a `clamp()` for each (`fluid()` in `look/sizes.mjs`), never by growing `html`. An email gets the largest, in pixels.
- **The laptop leads.** The phone works, but nothing is decided for it first.
- **What people see is what gets built.** The finished styles draw the same pixels as the board.
- **After the yes nobody draws a screen again** (2026-12-29): `move` copies them, `compare` checks them. No agent judges a design the owner has approved.
- **Asking gets an answer at once** (2026-12-29), on every screen of planning and from Bojan, never only "tell your agent to listen". Whoever answers can only read. A change goes on after a press, or into Bojan's queue.
- **A yes is a button** (2026-12-29): the plan, the tasks, the design, the build. Every press answers where it was pressed.
- **A screen that isn't drawn yet, or is being changed, is a skeleton** (2026-12-29): in the app's own look and frame, never a general gray box. Half a screen is never shown.
- **Everybody sees when Bojan draws** (2026-12-29), and the design isn't opened before it's finished. He keeps his colors, also next to the app.
- **Several Bojans** (2026-12-31): one conversation is one Bojan, three at most, side by side, each in his own color and seen on the screen he's changing. Helpers inside one conversation are the agent's business; the page doesn't show them.
- **Every change is made at a desk** (2026-12-31), and reaches the board only when it's finished and everything builds. Lines two of them changed are never decided by a program. One undo takes back one change.
- **One Studio for an app** (2026-12-31).
- **Pictures from a distance, the real page up close** (2027-01-02), and a screen Bojan changes always says so, wherever it was asked for.
- **The agent only listens while Studio is open,** changes only the app's folder, and every change can be undone.

## Rules

- `../workflow/packs/core/files/.claude/rules/general/interface.md` holds for Studio's page and for every part.
- **A new color or shadow gets a name** in `look/look.mjs` or `look/values.mjs`, and words in `server/style-guide.mjs`. Otherwise the project's own check calls it a mistake.
- **What somebody says never leaves the computer.** The recording is deleted as soon as it's written down, and the model is downloaded only after a press on a button that says its size and where it goes. First Studio looks whether another app already keeps it here (`APPS` in `voice.mjs`): used where it is, never changed or copied, and no other folder is looked into.
- **The build is started in auto mode** (the owner, 2026-12-29), so nobody is asked before every step, and never with `bypassPermissions`. Studio never accepts a folder's trust question for somebody, and never reads an env file.
- **The helper in `ask-ai.mjs` only reads:** five tools, no env files, no servers or hooks of the person's own. Never give it a tool that writes or runs something. No test talks to the real Claude Code (`LOXPER_CLAUDE` in `test/help.mjs`).
- **Nothing blinks.** What's seen stays until the new one is painted over it: never set the `src` of a frame somebody looks at, and never put the same HTML there twice. A save loads only the screens it changed (`changed.mjs`). `test/coming.test.mjs` watches every picture the browser paints.
- **An agent that knows no desks still works:** it changes the board's folder and says `done`. `test/several.test.mjs` tries it. Projects with an older workflow get a newer Studio by themselves.
- **New styles load no screen again** (`frame/restyle.ts`): the fonts are in a file of their own, so they don't blink either.
- **Speed:** with a hundred screens and more, the time goes to Chrome putting the layers together, not to scripts, so WebAssembly has nothing to win. Fewer layers and fewer screens loading again is what helps, so from a distance the board shows pictures and at most 12 screens are real.
- **A picture and its screen are the same pixel for pixel,** or people see a jump. The picture is taken of the same page, at the same size, without loss, and opened from the start every time: what one screen changed in the app's data must not be seen in the next. The switch is made only while the board stands still. `test/pictures.test.mjs` compares them; after a change there, compare every screen of all three apps, more than once, because some differences come only now and then.
- **On the board `100vh` is one window** (`oneWindow` in `bundle.mjs`), though the frame is as tall as its page. `compare` uses the browser's own unit, because the app knows no other.
- **The pictures come two ways, the full answer and the news,** and the older one can come second. That's why they're numbered. The board must work without any pictures too: `LOXPER_BROWSER=no-browser-here`.
- **A new sentence on the questions' page** goes into both languages in `app/questions/words.js`; a test compares them.
- **`compare` never forgives a difference to get to green.** It leaves out only what Chrome draws differently by itself (a quarter of a pixel at the edge of a letter). After a change in it, plant a few mistakes in the app (1 px, a paler color, one word) and see it find them all.
- **Nothing about one app outside its folder.** Try every change on both apps, and on Jeti where it exists: Stalls is dark, Bisque draws its own thing in every screen, Jeti is light with photographs.
- `app/` and an app's folder are read fresh. After a change anywhere else (`server/`, `look/`, `frame/`, `parts/`), start Studio again.

## Tests

```sh
pnpm test                                       # types and everything without a browser
LOXPER_PLAYWRIGHT=<node_modules with it> pnpm test    # also every link and every screen in a browser
LOXPER_UI_CHECK=<node_modules with @playwright/test and @axe-core/playwright> pnpm test    # also the build's own page check on both apps
```

`test/confirm.test.mjs` holds Studio and the workflow together: it takes the workflow's own `design-check.mjs` and `style.md`. Never leave a server running after a test, and leave one you didn't start alone.

## Release

A line under `## Unreleased` in `CHANGELOG.md` for every change people notice. The owner publishes; tags are `studio-vx.y.z`.
