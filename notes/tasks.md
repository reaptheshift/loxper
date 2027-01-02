# Tasks

The owner's list from 2026-12-23, for whoever picks one up (the owner or an agent), for both parts: the workflow (`workflow/`) and the game (`game/`). Not shipped. Tick a box when it's done and checked, and write what was decided in the same place. **Choices nobody has made yet** are at the end.

**Scope of the game:** the idea is complete. Tasks 3 to 8 and 14 to 17 finish and polish it; new game ideas go to the owner first (14 to 17 are the owner's, from 2026-12-23).

| # | Task | Waits for | Release |
|---|------|-----------|---------|
| **1** | Loxper's own GitHub repo and npm package | the owner (name, publishing) | 0.6.0 |
| **2** | Try the website template from idea to launch | – | before 0.6.0 is published |
| **3** | Game: full screen | – | 0.7.0 |
| **4** | Game: sounds | – | 0.7.0 |
| **5** | Game: every visual flow checked, then improved | 3 | 0.7.0 |
| **6** | Game: builds that really differ | – | 0.7.0 |
| **7** | Game: achievements screen | the owner looks at it | 0.7.0 |
| **14** | Game: townspeople | the owner tries them | 0.7.0 |
| **15** | Game: how to play | the owner plays it through | 0.7.0 |
| **16** | Game: choosing the place | the owner tries the road | 0.7.0 |
| **17** | Game: one connected world | the owner walks through it | 0.7.0 |
| **18** | Game: day and night | the owner listens and stays up one night | 0.7.0 |
| **8** | Game: test everything | 3–7, 14–17 | 0.7.0 |
| **9** | Design module: web apps first, then websites | the owner's principles | 0.8.0 |
| **10** | Loxper fits how technical the owner is | – | 0.8.0 |
| **11** | Any agent, mixed crews, local models | – | **1.0.0** |
| **12** | Website with everyone's achievements | 1, 7 | later, an extension |
| **13** | Weekly version refresh can open its pull request | the push to `main` | now |
| **21** | The workflow and the game as two separate parts | the owner tries it | before 0.6.0 is published |
| **19** | Existing projects (`/adopt-project`) | a large real project | 0.6.0 |
| **20** | Workflow checked on sample projects | – | before 1.0.0 |

The release column is a proposal, from before the split: 0.6.0 and later are versions of the workflow, and the game now has its own, starting at 0.1.0. Fixed by the owner: task 11 comes before 1.0.0.

---

## Release

### 1. Loxper's own GitHub repo and npm package

**The owner said go on 2026-12-29:** a new repository, everything merged into `main`, the packages on npm, and the old one forwarding to the new.

**Why:** the package is still `create-specpilot` 0.5.0 for everyone, and the repo is still `reaptheshift/specpilot`. `create-loxper` isn't on npm yet.

- [x] A new repository, not a renamed one (the owner, 2026-12-29): `reaptheshift/loxper`. It starts private, and goes public with the owner's yes, before the packages.
- [x] Put the new address in the workflow's `install.ps1`, `README.md`, `CHANGELOG.md` (the Windows line), `CLAUDE.md`, `package.json`, `forwarder/package.json` and `packs/web-app/scaffold/README.md`, and the game's `package.json` and `README.md`.
- [x] The picture at the top of the READMEs moves (the owner, 2026-12-29): 18 seconds of the real game and the real Studio, recorded with `pnpm film`. Whoever wants no motion gets the still one.
- [x] `main` is pushed to `reaptheshift/loxper`, and every check passes on Mac, Linux and Windows (2026-12-29). The first run found two real mistakes, both fixed: Studio called good screens broken on a slow computer, and on Windows the game left Codex running.
- [x] Make the repository public (2026-12-29, the owner's yes).
- [x] Publish the four packages (the owner, 2026-12-29). Checked from npm in empty folders: a new project, the game, Studio's command, and the old `create-specpilot`, which leads to Loxper. Tags, releases and the note in the old repository are done.
- [x] A note in the old repository that points here (2026-12-29).
- [ ] Close its two pull requests (1 and 2).
- [x] Release 0.6.0 by `workflow/CLAUDE.md` → Release. **The owner publishes:** `loxper-game` and `loxper-studio` first (without them, choosing the game ends in "couldn't get it", and planning goes on without Studio), then `create-loxper`, then `forwarder/`, then deprecates the old `create-specpilot` versions (never unpublishes them).
- [x] Try it from npm in a clean Mac folder, tag the commit and write the GitHub releases (2026-12-29).
- [ ] Try it from npm on Windows, with the one-line install too.

**Done when**
- `npx create-loxper@latest` makes a project on Mac and on Windows.
- `npx create-specpilot@latest` leads to Loxper.
- The one-line Windows install works from the new address.
- `git grep reaptheshift/specpilot` finds nothing except history.

### 13. Weekly version refresh can open its pull request

**Why:** it failed on December 14 and 21. The tests in it passed; GitHub refused the pull request.

- [x] GitHub → the repo's Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests" is on (2026-12-23).
- [ ] After Loxper is on `main`, run "Refresh pinned versions" by hand and check that the pull request appears.

---

### 21. The workflow and the game as two separate parts

**Why:** they are two different things, and not everyone wants a game (the owner, 2026-12-24).

- [x] One folder, `loxper/`, with `workflow/` and `game/`, the whole history of both, one `main`.
- [x] Two packages: `create-loxper` and `loxper-game`. Projects no longer hold a copy of the game (the workflow's package went from 6.1 to 1.9 MB unpacked).
- [x] A question at setup: follow the build in the game or in the terminal. `update --follow` switches it, `loxper game` always works.
- [x] A test that fails when one side changes the plan files' format without the other.
- [ ] **The owner tries it** and says the split is right.
- [ ] Then, with the owner's yes: point the `loxper` command on their Mac to this folder (`npm link` in `workflow/` and in `game/`), and delete the old folders (`../specpilot`, `../loxper-game`, `../loxper-world`) and the branches that are already in `main` (`game`, `connected-world`, `planning-flow`).
- [ ] A copy somewhere other than this Mac: the commits since 2026-12-22 exist nowhere else.

**Done when** the owner works only in this folder.

---

## Game

Everything is in `game/`; how it's built is in `game/notes/game.md`.

### 3. Full screen

**Why:** you should be inside the world, not looking at a picture of it on a web page. Today it's always 16:9: other window shapes get empty bars, and up to a fifth of the window can stay empty.

- [x] The world fills the whole window at any size and shape: a wider window shows more city, not bars.
- [x] **Walk in** goes to the browser's full screen; a key and a button switch it on and off. Mind that Esc always leaves full screen, and today it also closes windows.
- [x] The chat, the character card, the panel and the blueprint look like parts of the game, not of a web page.
- [x] The game is the first thing the server opens, and `create-loxper game` starts it with one link. The Plan overview is in its menu (in its own tab: it's a web page, so full screen ends there and the game waits). The 3D view is removed.

**Done when** there are no empty bars and all text is sharp at 1280×720, 1440×900, 1920×1080, 3440×1440 and in a tall, narrow window, and everything can be reached without leaving full screen.

### 4. Sounds

**Why:** today there are nine short beeps (pick up, place, crane…). Walking, driving, voices and the environments are silent.

**Decided (2026-12-23):** effects, voices and the air of each environment are made in code; the songs come from Suno. The owner makes them with the prompts in `game/notes/music.md`.

- [x] **Base:** separate volumes for effects, voices and ambience, one switch for everything, silence when the tab is hidden.
- [x] **Walking:** steps by surface. Redone 2026-12-23 after the owner listened: nine different ones for each surface, heard exactly when a foot comes down, heavier with something in the hands.
- [x] **Driving:** redone 2026-12-23 after the owner listened: every vehicle has its own engine that starts, idles, pulls away through its gears, holds, slows down and stops; the trailer rattles, more when it's loaded.
- [x] **Pieces:** pick up, put down, load, unload, crane, set in place; a bigger one for a finished part, a finished milestone and the whole build.
- [x] **Robots talking:** each of the five has its own voice, in time with the text.
- [x] **Ambience:** one for each environment: meadow, sand, snow, neon, rust, harbor, orbit.
- [x] **The rest:** opening the blueprint and the map, a task that landed, a finding, a robot calling you.
- [x] **Songs, the player:** plays what's in `~/.loxper/music/` by place and by whether the crew works, with a finale.
- [x] **Songs, the first 16:** title, finale, one calm and one work song for each environment (made in Suno 2026-12-23).
- [ ] **A second calm song** for each environment: already made in Suno, not downloaded (7 downloads).
- [ ] **The owner listens** to all nine places, the new steps and engines first; what's too loud, too quiet or annoying is changed.
- [ ] **A music pack** other people can get: attached to a GitHub release, downloaded once per computer after a yes. First ask Suno whether that's allowed.

**Done when**
- Every action above is heard, and the settings are remembered.
- Nothing plays before the first key press, nothing clicks or cuts off, and the game stays smooth.
- The owner has listened to all nine places and approved them.

### 5. Every visual flow checked, then improved

**Why:** the parts were checked one by one, never all of it as one experience.

- [ ] **List** every flow: first visit, character by hand and from a photo, walking, talking and writing with attachments, a piece by hand, by trailer and by crane, blueprint, map, yard, a piece returned to rework, a finished milestone, the finished build, a plan that grows, a lost server, a missing key.
- [ ] **Go through each one** in all nine places, with pictures. Write down what's unclear, ugly or slow, worst first.
- [ ] **Check the old list too** (`game/notes/loxper-world.md`): robots small and easy to miss, bubbles covering what's above them, robots fading out instead of walking, a robot's number changing during a run.
- [ ] **Show the owner the findings,** then improve: look, movement, feedback, what's clickable.
- [ ] Take the same pictures again and put them side by side.

**Done when** every finding is fixed or the owner chose to leave it, and someone who has never seen the game places their first piece without help.

### 6. Builds that really differ

**Why:** everyone's build should be their own. Today there are 29 kinds, and each one varies by project. Nothing checks how alike two builds are, and nothing knows what you built before.

- [ ] Draw 100 random builds on one sheet and mark the ones that look alike.
- [ ] More kinds, and bigger differences inside a kind: proportions, silhouette, materials, extras.
- [ ] Never the same kind twice in a row for the same person (uses the achievements from task 7).
- [ ] The crew's own designs come from what the project is for, and are compared with your earlier builds before they're accepted.
- [ ] A test that fails when two builds are too alike.

**Done when** the owner looks at 50 builds and finds no two that feel the same, and ten projects in a row by one person give ten different things.

### 7. Achievements screen

**Why:** what you build should stay. Today a build lives only inside its project's folder; delete the project and it's gone.

- [x] Save every finished build on the computer, outside the project: the picture, the blueprint, the project's name, the dates, how many milestones and tasks, who built it and on which models.
- [x] A screen in the game that shows all of them, across projects, with a closer look at each.
- [x] Unfinished projects appear as blueprints with how far they are.
- [x] Finishing a build shows it going into the collection.
- [x] Save the picture as a file.
- [ ] **The owner looks at it** with a real finished project.

**Done when** a finished build appears by itself, is there from another project and after its own project is deleted, never appears twice, and Demo adds nothing.

### 14. Townspeople

**Why:** the owner wants the city to be full of people who walk about, talk to each other and to you (2026-12-23).

**Decided by measuring:** the game can draw hundreds; the default is up to 130, so the streets stay clear. Between themselves people say written lines, with real facts from the project. A small model on your computer answers only when you talk to someone, and only when you turn it on. The measurements are in `game/notes/game.md`.

- [x] People with their own look, name, job and character, 17 jobs in each environment.
- [x] **They change with the environment** (the owner, 2026-12-23): clothes, what they carry, how they move and what they talk about.
- [x] They keep to the pavements, meet and talk, jump aside, cheer, and say hello.
- [x] Talking to anyone with Space, with questions to pick from.
- [x] **Free talk** through Ollama on the same computer, off until it's turned on.
- [ ] **The owner tries it:** enough people or too many, what they say, whether free talk is worth having.
- [x] The owner's own character dresses for the place too, with a switch in the menu.
- [ ] Lines in Serbian, when the game gets Serbian.
- [ ] Ideas for later, only if the owner wants them: people who remember you, sitting on benches, going home at night, small errands for you.

**Done when** the owner has walked through a few cities and says the town feels alive.

### 15. How to play

**Why:** a new player doesn't know what there is to do (the owner, 2026-12-23).

- [x] Sveta shows it one thing at a time on the first visit; each step ends by doing it.
- [x] Works before any task is finished (something to practise with, another one in each environment), without a plan, and in the Demo.
- [x] `H` hides it and brings it back; it goes on where it was, also another day.
- [ ] **The owner plays it through once,** as someone who has never seen the game: what's unclear, too long or missing.

**Done when** someone who has never seen the game places a piece without asking anybody.

### 16. Choosing the place

**Why:** the owner wants to visit the other environments, and to choose where a project is built (2026-12-23).

- [x] A window with the places, each with your build in it, from the menu and with `P`.
- [x] Visit one: a ride there, the same pieces, and home exactly as you left it.
- [x] Build there from now on; asked once, before the first walk in.
- [x] A road out of every place, on the map too, with a signpost that asks where to; cars, buses and motorbikes on it and in the ride, each place its own (the owner, 2026-12-23).
- [x] The build shows only in the place it's built in; a visited town has a free plot instead.
- [x] The ride's length: "perfectly good" (the owner, 2026-12-23).
- [ ] **The owner tries the road,** and says whether the build should change with the place when a project moves.
- [ ] **Later, only an idea (the owner's):** start another build in another place. To decide first: which project or plan it belongs to, and what the free plot on a visit does until then.

**Done when** the owner has moved a project and gone on building in the new place.

### 17. One connected world

**Why:** "it doesn't make a lot of sense to travel to the moon with a motorbike" (the owner, 2026-12-23). The places become one world, much larger, each with a life of its own. Rules and contracts: `game/notes/connected-world.md`.

- [x] Nine places on one map: the underworld and the other side are new. Two hidden portals.
- [x] Each way in its own way: road, mountain path, sea, night train, rocket, ice cave, mine lift, portals, each with its own scenery on the trip.
- [x] Every place more than four times as big: a town with streets, yards and houses that differ, walls that stop you where you see them, and land round it.
- [x] Places to find in every one: graveyards, woods, pyramids and tombs, stadium, wrecks, temples.
- [x] 50 species of animals, each only where it would live.
- [x] Vehicles of each place, and other ways of moving in orbit and on the other side.
- [x] The night city: up to 380 people, more traffic, and three monuments one helps to build.
- [x] A voice for everybody, names that fit the person, from many languages.
- [ ] **Songs** for the underworld and the other side are in; the trip's song and the night city's third wait in Suno until 2027-01-09 (no downloads left).
- [ ] **The owner walks through all nine** and says what's missing or wrong.
- [ ] **Later:** mini games in the places to find (the owner's idea; to be chosen with them first).

**Done when** the owner has travelled every way once and says it's one world.

### 18. Day and night

**Why:** "we need to inject more life and add day and night as well" (the owner, 2026-12-23): a clock that shows when it gets dark, daily schedules, only a few people at night, new creatures and things. Rules and contracts: `game/notes/day-and-night.md`.

- [x] One clock, saved with the game: a day takes 24 minutes. Every place has its own sun.
- [x] The dial: the day, the time, how long until dark or light.
- [x] Lamps, windows and signs light up; each place has its own night.
- [x] People sleep, work and walk home; traffic follows the hour.
- [x] Animals and sights that only come at night (24 species), and the sounds of the night.
- [ ] **The owner listens** to the bells, the sirens and the night air: nobody has heard them yet.
- [ ] **The owner stays up one night** in a few places and says whether 24 minutes is the right length.
- [ ] **Only an idea:** a bed to sleep in until morning (ask the owner first).

**Done when** the owner has seen a whole day go by and nothing looks out of place.

### 8. Test everything

- [ ] Play one real project from an empty field to the finished build, with a real `/plan-project` that draws the blueprint and a real `/autopilot`.
- [ ] Chrome, Safari and Firefox on a Mac; Chrome and Edge on Windows.
- [ ] A plan with more than 120 tasks stays smooth.
- [ ] The game's tests on Windows. They load files the way Windows needs since 2026-12-24, but have never run there.
- [ ] Codex in Work, Cursor in Talk and Work, attachments of every allowed kind.
- [ ] Check whether Codex in Talk can read `.env` files and files outside the project; close it or say it clearly in the chat.
- [ ] The main flows as an automatic browser test in `game/test/`, so they're checked on every change.
- [x] On `main` (2026-12-24, as its own part).
- [ ] Release it as `loxper-game`.

**Done when** every flow from task 5 works in every browser above and no known fault loses the player's work.

### 12. Website with everyone's achievements (later, an extension)

**The idea:** a simple landing page that lists what people built with Loxper, by their GitHub account. When your build is finished, you choose to submit it.

**Owner decides first:** the domain; what's public (★ the picture, the build's name, the GitHub name and the date; the project's name only if you turn it on); whether you look at submissions before they appear.

- [ ] **Submit** from the achievements screen: sign in with GitHub, see exactly what will be public, confirm. Nothing is ever sent by itself.
- [ ] **The service:** takes a submission, checks it, and draws the picture from the blueprint itself instead of accepting anyone's image.
- [ ] **The page:** what Loxper is, the newest builds, a page for each person.
- [ ] Remove your own build; report someone else's.

**Done when** a build finished on one computer is on the page after one confirmation, under the right GitHub account, and its owner can remove it.

---

## Structure

### 2. Try the website template from idea to launch

**Why:** its code is tested, the conversation and the building never were (`workflow/notes/website-template.md` → Not proven yet).

- [ ] Choose a real small site: Astro, one form, two languages. (The landing page from task 12 would fit, once its content is decided.)
- [ ] `/plan-project` from the first message to an approved plan: note every question that was unclear, missing or unnecessary.
- [ ] Build it with `/autopilot`, deploy to staging, send the form, check the email arrives.
- [ ] Do it once without a design and once with one.
- [ ] Fix what was found in `workflow/packs/website/`, then plan the same idea again and compare.
- [ ] Try the rest of the "Not proven yet" list: Next.js on Cloudflare, the admin, `/site-checkup`.

**Done when** a site made only through Loxper runs on staging with a working form, two languages and 90 or more in Unlighthouse, and nobody fixed its code by hand.

### 9. Design module: web apps first, then websites

**Why:** many people start without a design, and the result then looks generated. (Heard as "node design" in the dictation; read as **no design**, the open topic in `workflow/notes/design.md`.)

**Needs from the owner:** the design principles, in your own words. You decided on 2026-12-22 that you write them, so nobody invents them. For web apps a short list is enough.

- [ ] **Web apps** (first): a design skill with your principles, a theme for shadcn/ui chosen from the answers in planning, and a visual check after the first screens. Built on 2026-12-24 (`app-design`), not tried on a real app yet.
- [x] **Every app, not only web** (the owner, 2026-12-25): the general rules moved to the core, one sans-serif font, shadcn/ui kept with changed values, a short note for each of six platforms, from the official guidelines (the owner doesn't know them well: they are Claude's, checked on 2026-12-25).
- [x] **The map of screens** (the owner, 2026-12-25): jobs, screens and navigation in gray, clicked through before the plan, `docs/design/app-map.html`.
- [x] **The owner answered the 40 questions** about web apps (2026-12-25, `workflow/notes/app-answers.md`), and the answers are the defaults in `app-design`, with a new part about the taste layer (`taste.md`).
- [x] **The taste layer for web apps** (the owner, 2026-12-25): 46 answers in `workflow/notes/taste-answers.md`, `app-design` → `taste.md` rewritten from them: one idea through everything, three levels (quiet, warm, playful) read from the personality.
- [x] **How the person whose app it is chooses it** (the owner, 2026-12-25): from three complete dashboards of their own app that play by themselves, `docs/design/taste-ideas.html`, after the map and before the plan. A first version with three small cards was refused: the difference couldn't be seen. The example to start from is `app-design` → `taste-ideas.html` (a bicycle workshop).
- [ ] The owner tries that page as if they were the customer, and says what's unclear.
- [x] **What the owner found in the real app** (2026-12-25), fixed there and written into the rules: drawings that are right, parallax only in the scene, the person guesses first, with photographs or without, light and dark, real logos and a password eye that changes.
- [x] **The owner tried it in three personalities** (2026-12-25) and wants five styles on one palette. What was decided: `workflow/notes/taste-answers.md`, **After trying the app in three personalities**.
- [x] **The owner's first look at the five styles** (2026-12-25): a side menu in Startup, details from the side in Precise, a logo step, charts with a legend, no empty space. All built into the trial; the list is in `workflow/notes/taste-answers.md`, **After trying the five styles**.
- [x] **The owner's second look at Precise** (2026-12-25): the day on a phone, the line for now, skeletons made from the page, plus under the thumb. In the trial; details in `workflow/notes/taste-answers.md`.
- [x] **The thirty rules for movement and speed, and the owner's rules for lines and sizes** (2026-12-25): in every style of the trial and in the pack (`rules/general/interface.md`, `design-quality` → `motion.md`, `speed.md`, check 10 of the UI check). The list: `workflow/notes/taste-answers.md`, **The thirty rules**.
- [x] **Do agents really have them?** Tried on 2026-12-25: in a trusted folder the main session and the implementer both quote the rule without opening a file (in a folder nobody trusted yet, Claude Code gives them only the preloaded skill). The implementer then built a small screen from a task that didn't mention the rules, read all the references by itself and reported on about twenty rules; check 10 and a slow, a double and a failed request passed. The only miss: 14 px text on a phone, which check 6 finds.
- [ ] **See them in a whole build** with verifiers, on the first real `/plan-project` run.
- [x] **Panels, windows and the plus** (the owner, 2026-12-28): one way in every style, in the trial and in `app-design`. Details: `workflow/notes/taste-answers.md`, **fourth look**.
- [x] **The plus on phones** (the owner, 2026-12-28): in the middle of the bar in Startup, in the corner in the others. Details fill the screen, small things come from the bottom, nothing is see-through.
- [x] **The five styles are approved** (the owner, 2026-12-28), after trying them in `workflow/notes/workshop-app/index.html` (a trial that isn't shipped). Each is the bare bones of a look that carries an emotion, not a big template: people see their own app in all five, and the app's other screens are made in the style they chose.
- [ ] **The visual builder** (the owner, 2026-12-28): a guided, interactive way for people without a design to find their look, in Loxper's own branding, which has to be defined too. For web apps first, then websites, then the rest. It replaces the question whether an agent in step 4d draws screens this real. Notes: `workflow/notes/visual-builder.md`, the owner's answers to 40 questions: `workflow/notes/builder-answers.md`, and it starts with `/visual-builder` in the root of the repository.
  - [x] What was left to settle: 11 answers, all as suggested (2026-12-28, `builder-answers.md`, **Settled**).
  - [x] The first gray flow: too much, the owner didn't understand it (2026-12-28, their words in `builder-answers.md`).
  - [x] The short flow (three questions, five looks): easier to use, but the looks are too rough and too much of a template (2026-12-28).
  - [x] How it works when the agent designs the app instead of five ready looks: agreed with the owner (2026-12-28, `builder-answers.md`, **Agreed, and tried on a real app**).
  - [x] The trial on Yeti, five working screens: the right direction, but too few to understand the app (the owner, 2026-12-28).
  - [ ] **The board:** 45 screens of Yeti, emails and loading included, next to each other on desktop, tablet and phone, each one usable, with arrows from every button to the screen it opens, and the look always open, `workflow/notes/jeti-look/index.html`. Waits for the owner's judgement.
  - [ ] **The style guide, the chat and the design agent** (same folder): every part of the app on one page, one type scale, pieces inside a part, shadcn's Select, a chat that reaches the agent in VS Code. The guide comes first, and confirming it writes the app's design rule. Waits for the owner's judgement. Open: whether the agent may listen to the Studio page.
  - [x] The design agent is **Bojan, a robot** (the owner, 2026-12-28).
  - [x] Can the parts come from shadcn? Yes, tried on the hardest screen: `workflow/notes/jeti-shadcn/`.
  - [x] **When to ask about the design:** after the milestones are drafted and before they're approved, for websites lighter (the owner, 2026-12-28, `builder-answers.md`). First how we understood the app, then what we recommend, then the board.
  - [ ] On the board: people say what we understood wrong, and change what's on a screen, not only its look. Needs the agent to answer.
  - [ ] New screens drawn by several agents at once, from the finished ones: do they hold the same quality? (All 45 were drawn by one.)
  - [ ] One of the screens moved into the real app: how much is reused as it is?
  - [ ] Voice in the page with Whisper Large V3 Turbo, tried with the owner's own voice.
  - [x] The owner's seven answers (28 December 2026): Close up, a wave, yes to the plan, fix it and ask at the end, Studio on its own, Bojan may answer, start with step 1. In `builder-answers.md`.
  - [ ] **Step 1: the rule, the script and the judge** is built in the workflow's own files and its tests pass. Waits for the owner's look, before step 2. Not tried yet: a real build with agents, and whether the judge's scores help.
  - [x] Jeti's screens are clean: 38 screens in light and dark, on a phone and a computer, and the script finds nothing (28 December 2026). The schools' own colors are marked with their reason.
  - [x] No wireframes: a short list per role and the real screens instead (the owner, 28 December 2026).
  - [x] **Step 2: Loxper Studio as a package** (`studio/`), approved by the owner on 28 December 2026. **Built, seen and liked by the owner the same day:** `pnpm studio` opens the sample, `pnpm --filter loxper-studio jeti` opens Jeti.
  - [ ] **Step 3: Bojan, notes on the screens, and the new order in `/plan-project`.** Built on 29 December 2026 and tried on an invented app, Bisque: `pnpm --filter loxper-studio bisque`. Waits for the owner's look, before step 4. What Claude decided alone is in `workflow/notes/builder-answers.md`, **Step 3 is built**.
  - [x] **One font or two?** Two at most. Apps mostly one, websites one or two, whichever suits (the owner, 29 December 2026). Written into the rules; Bisque keeps its two.
  - [ ] Bojan in the game and in the CLI's intro picture. Until then both show five robots.
  - [ ] **What comes next (the owner, 29 December 2026):** publish, then Yeti again from the very start, as a user would, without a design. After it the design module for websites. The owner has no app design to try \"I have a design\" on, only a website's, about 90% done, so step 4 waits.
  - [x] **From the owner's first real test** (2026-12-29): the setup says what it will do, and Studio uses a voice model that's already on the computer. `create-loxper` 0.7.1 and `loxper-studio` 0.2.1.
  - [x] **Skeletons, and nothing flickers** (2026-12-29): a screen that isn't drawn yet or is being changed stands in gray, and a saved file moves only what it changed. `loxper-studio` 0.2.2 and `create-loxper` 0.7.2. Not tried yet: a real Bojan drawing a whole app with `<Coming>`.
  - [x] **The same evening** (2026-12-29): Ask AI on every screen, Bojan answers by himself, Approve as a button, a clear sign that he's drawing, Confirm answers, and the mistakes in the style guide (checkbox space, colors).
  - [ ] **Several Bojans, one Studio, and what Bojan draws** (the owner, 2026-12-31): in `main` as Studio 0.2.3 and create-loxper 0.7.3, not on npm yet. Up to three conversations at once, each request at a desk of its own; large boards much faster; the website, the sign and "no more than the plan" in Bojan's and the judge's rules; `/qa` names the account. Waits for the owner's look, and for a real app drawn with the new rules.
  - [x] Studio's memory with a hundred screens and more, and the flicker while moving: pictures from a distance, the real page up close (2027-01-02, Studio 0.2.3).
  - [ ] The pictures on Windows and Linux, and Studio looked at in Safari and Firefox: not tried yet.
  - [ ] A new color with a hundred screens and more: the ones far away get their new pictures after 8 to 14 seconds.
  - [ ] Where the voice model is downloaded: `~/.loxper/voice` for now. The owner would prefer somewhere else; ask where. Of the five apps it looks into, only SpeakType was tried for real.
  - [ ] A real `/plan-project` with Studio, from the first question to the approval. Tried so far: the drawing, the judge, the notes, and the listening, each on its own.
  - [ ] `loxper-studio check` doesn't check types, so a wrong name for a button's size goes through. Adding TypeScript makes the package much larger.
  - [x] **Before the first push** (2026-12-29): the trials, Jeti, the photographs of unknown origin and the two rule handoffs are out of the history. They're on the owner's computer, ignored by git. The tests use Bisque instead of Jeti.
  - [ ] Before Studio is published: is the name `loxper-studio` free on npm, and does the owner want a picture for its README?
  - [ ] Studio on Windows and Linux, Firefox, a real phone and with a screen reader. On this Mac: Chrome and WebKit.
  - [ ] The seven emails (`workflow/notes/jeti-look/mails/*.eml`) opened in real mail programs: Gmail, Outlook, Apple Mail.
  - [x] **Loxper's look:** three directions, `workflow/notes/studio-look/index.html`. **Close up** (the owner, 28 December 2026).
  - [x] **The plan for building it:** `workflow/notes/studio-plan.md`. Yes on 28 December 2026. Then the builder, then one complete app made with it.
- [ ] **Write the five styles into the pack,** together with the visual builder, because it decides how they're used: `app-design` (`SKILL.md`, `taste.md`, `screens.md`, `start.md`, `taste-ideas.html`), `design-quality` → `look.md`, `plan-project` step 4d, and the line about three dashboards in `workflow/CLAUDE.md`. Until then those still say three looks with their own colors, a living picture on sign-in and soft shadows.
- [ ] Try it in a real `/plan-project`: are three new dashboards, drawn by the agent, as good as the example?
- [ ] **The taste layer for websites:** its own round of questions. The owner's four example sites and what's in them: `workflow/notes/taste-answers.md`. Settle there: thin borders around containers (yes on websites, no on cards in apps).
- [x] **Film inside an app** (the owner, 2026-12-25): only what's new after an update, and how to use something.
- [ ] **Try the map in a real `/plan-project`:** are the sketches good enough to decide from, and is the stop worth it?
- [x] **Websites:** change `site-design` and the core's `design-quality` list the way you want them. With `copywriting` and `marketing`, 2026-12-24.
- [ ] **When there is a design** (Figma, HTML, pictures): web apps get the same path websites already have, with the design system before any screen.
- [ ] Build the same small app and the same small site before and after, and compare the pictures.

**Done when** an app and a site made without a design follow your principles and you'd show them to a client.

### 10. Loxper fits how technical the owner is

**Why:** someone who knows nothing about code should be able to build a project correctly. Today Loxper talks plainly in places, but doesn't know who it's talking to.

- [ ] Go through a whole project as someone non-technical and write down every place where they'd stop: words, choices, accounts, the terminal, errors.
- [x] Find out the level: it isn't asked, it's read from the conversation and written into the brief (the owner, 2026-12-29). In `discovery-questions`, for planning.
- [ ] The same after planning: prerequisites, `/qa`, errors and reports read it from the brief.
- [ ] **Questions in Studio:** the owner tries a real `/plan-project` in it, and speaks an answer in their own voice. Built 2026-12-29 on `both/questions-in-studio`, as five steps with a board beside them and a microphone in every place to type; `loxper-studio` 0.2.0 goes out before the next `create-loxper`. Voice wasn't tried on Windows or Linux.
- [x] **The build in Studio** (the owner, 2026-12-29, `workflow/notes/builder-answers.md`): real icons of services, steps that say what you see when they worked, a separate agent that checks them, the milestones as a map with a table of tasks, and one button that starts the build once nothing is missing.
- [x] **A faster build for web apps** (the owner, 2026-12-29, `workflow/notes/builder-answers.md`): screens moved from Studio, programs instead of agents that compare, the drawing and the words locked, a verifier for everything that calls the backend. Measured on Bisque.
- [ ] **A whole app built this way, with its backend,** and timed from the yes to the last milestone. Only one screen was connected so far, by hand.
- [ ] **Screens drawn ready to connect:** they take their data as props from the start, and the kinds stand apart from the made-up data, so connecting is even less work.
- [ ] **Studio's `check` runs the build's page check** before the owner's yes, so nothing comes back after it.
- [x] **Websites in Astro: all pages first,** in plain Astro, on seven sizes, then locked.
- [ ] **A website in Studio:** point at a part of an Astro page and say what you'd change, like with an app. Idea: Studio shows the running site and adds its pointing script.
- [ ] **The build in Studio, for real:** a whole `/autopilot all` started with the button, the terminal window it opens, and the way through VS Code. Only tried with a stand-in for `/autopilot` and with small sessions. Windows and Linux too.
- [ ] **What it changes for a non-technical owner:** a smaller first version, fewer outside services, technical decisions made for them with the reason in plain words, guides with every click, errors that say what to do next, one next step at a time.
- [ ] **What it never changes:** the checks, the verifiers, the proof and security.
- [ ] A developer gets the opposite: shorter messages, more choices, the technical detail.
- [ ] Try it with one real non-technical person.

**Done when** that person gets a small app from idea to staging alone, and never meets a technical question or word that isn't explained.

### 11. Any agent, mixed crews, local models (before 1.0.0)

**Why:** Loxper must not depend on Claude. Today the workflow runs only in Claude Code: the commands, agents, skills and permissions are in `.claude/`, all six agent files say `model: opus`, and `/autopilot` starts Claude's own subagents. Only the game's chat already runs other tools (Codex tested, Cursor not).

**Decided by the owner (2026-12-23):** 1.0.0 works with all the well-known cloud models (Kimi and the like included) and with local models. It has to work from a terminal and from an editor; VS Code is the one we recommend.

**Proposed way to connect them** (docs read 2026-12-23, nothing built or tried):
- **A runner, not a plugin per editor:** Loxper starts each robot as a command in the project and reads its report. The same in any terminal and in VS Code's.
- **Claude Code and Codex** directly, as the game already does (`game-agents.mjs`).
- **OpenCode for the rest:** it takes any provider with a key (Kimi, DeepSeek, OpenRouter) and finds Ollama and LM Studio by itself, with a model per agent. It also reads `AGENTS.md` and `.claude/skills`.
- **Later, if needed:** the Agent Client Protocol, one connection that Gemini CLI, Kimi CLI, Cursor, Copilot CLI and OpenCode all speak.
- **Not:** Claude Code pointed at another company's model. Kimi and Ollama document it, but Anthropic doesn't support it, and it changes the whole session instead of one robot.
- **Who runs on what** in one file of the project, asked once in planning. Today it's the `model:` line in `.claude/agents/*.md` (Claude models only), and changing it counts as an edit, so `update` then sets that file aside for merging.

- [ ] **Map it:** what each tool has for commands, agents, skills, permissions and parallel work: Claude Code, Codex, Cursor, Gemini CLI, OpenCode. Confirm with the owner the list for 1.0.0.
- [ ] **One source:** the workflow is written once, and `create-loxper` writes it for the tools you choose. `update` keeps them all current.
- [ ] **A runner for any tool:** `/autopilot` gives a job to Claude, Codex or another tool with the same brief and gets the same report back. Start from `game-agents.mjs`.
- [ ] **A model for each robot:** Rade on one, Toma on another, chosen once per project and shown in the game. When a tool is missing or out of quota, a clear message or the replacement you chose.
- [ ] **One orchestrator per project, enforced:** today nothing stops a second `/autopilot` in the same project, and it would remove the first one's locks. The run writes who it is, and a second one refuses to start.
- [ ] **The same limits everywhere:** what Claude isn't allowed to do, no other tool can do either.
- [ ] **Local models** (Ollama, LM Studio): which jobs they're good enough for, with a short test before one gets a job.
- [ ] **Prove it:** the same small project built with Claude alone, Codex alone and both together; compare the results, the time and the cost.

**Done when** one milestone is built by a mixed Claude and Codex crew with every check passed, one robot works on a local model, a project can be run without Claude installed, and the documentation says so. Then 1.0.0.

### 19. Existing projects (`/adopt-project`)

**Why:** it was never run on real code, and planning after it treated the project as a new one.

- [x] A way back, what is live, and what each command touches, before anything runs.
- [x] A working branch when a push goes live; the owner's own `CLAUDE.md` merged; the backup first in the plan.
- [x] `/plan-project` after it: only what comes next, nothing the docs already answer.
- [x] Tried on a sample: a live booking site whose tests erase the live database.
- [ ] **A copy of a large, old project of the owner's,** from `/adopt-project` to one built milestone.

**Done when** that milestone is built, everything that worked before still works, and the real data was never touched.

### 20. Workflow checked on sample projects

**Why:** the commands and skills are text, and no test covers them. `/adopt-project` was checked by hand on 2026-12-23.

- [ ] Keep a few small sample projects in `test/`: the booking site from task 19, a Rust command-line tool, a Python tool, an idea with no code.
- [ ] A script that runs a command on each and checks facts, not wording: the data is untouched, the questions that must be asked are asked, the files are there.
- [ ] Run by hand before each release that changes a command or a skill. It costs a few dollars, so never on every push.
- [ ] The Rust and Python ones are also the stress test for projects without a template.

**Done when** a release can't go out with a command that got worse without anybody noticing.

---

## What the owner needs to give

| For | What |
|-----|------|
| 1 | The repo's new name; publishing on npm |
| 21 | A look at the split: both ways of following a build |
| 4 | Your ears on the nine places, the new steps and engines first |
| 14 | An hour in the city: how many people, what they say, whether free talk stays |
| 15 | The first two minutes with Sveta, as if you had never seen the game |
| 11 | A yes to the proposed way to connect them |
| 19 | A copy of an old, larger project to try it on |
| 12 | The domain, and what's public |

---

## Choices still open

Gathered 2026-12-24 from the notes, the branches and the conversations. ★ is the recommendation; nothing here is decided. Move a line to its task when it is.

**Repository and publishing**
- Claim the npm names `loxper-game` and `loxper`: both were free on 2026-12-24.
- [Pull request 1](https://github.com/reaptheshift/specpilot/pull/1) (`loxper-0.6.0`) is older than all of this: close it when the new `main` goes up (★).
- The version refresh of 2026-12-21 (branch `refresh-pins/2026-12-21` on GitHub, one file) isn't taken: run the refresh again after the push (★). The one of 2026-12-14 is out of date.
- The domain, and the `loxper` organisation on GitHub.

**Design and planning** (`workflow/notes/design-principles.md`, `workflow/notes/design.md`)
- How many questions somebody without a design gets about their app: seven today (up to ten), or three (★: what they do most and in what today, an app they like and one that annoys them, what exists of the brand), with the rest guessed and corrected on the map and the brand sheet.
- The ten brand questions, tried on somebody who has never ordered a website: where do they stop?
- Which heroes and fonts from the lists the owner would never use, and what's missing.
- Which projects count as having a screen (a terminal program? an admin page on an API?), and whether the design system is part of M01 or a milestone of its own.
- When there is a design: which source comes first (Figma, HTML, pictures).
- Not done: a real `/plan-project` with the new design conversation, and the same small app and site built before and after.

**Projects without a template** (`workflow/notes/no-template-projects.md`)
- May planning install skills and VS Code extensions for the technology it chose, or is that left to the owner?
- 300 lines as the soft limit for a file: confirm after the stress tests.

**Website** (`workflow/notes/website-template.md`, `workflow/notes/website-admin.md`)
- Payload or EmDash as a client's admin: decided by the trial on one of the owner's own sites.
- What was never tried for real: Next.js on Cloudflare, live deploys, the admin, `/site-checkup` on a live site, Firefox and real phones.

**Game**
- Not yet tried or heard by the owner: the road and the trips, the connected world, day and night, the collection, Sveta's round, the townspeople and free talk, all the new sounds and songs.
- Is a 24-minute day the right length?
- When a project moves: the build moves along when it suits the new place or has a piece in it, and changes otherwise. Is that right?
- Only ideas: a bed to sleep in until morning, a second build in another place, small games in the places to find, people who remember you.
- May the Suno songs be handed out to other people? Ask Suno. No downloads until 2027-01-09.
- In the terminal way of working, the game shows no robots for a run in the shared checkout (nobody tells it who works where). Fine (★), or should the workflow always write that file?

**Any agent** (task 11)
- A yes to the proposed way: Loxper starts each robot as a command; Claude Code and Codex directly, OpenCode for the rest.
