# Tasks

The owner's list from 2026-12-23, for whoever picks one up (the owner or an agent). Not shipped. Tick a box when it's done and checked, and write what was decided in the same place.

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
| **17** | Game: one connected world | the owner walks through it | 0.7.0 |
| **8** | Game: test everything, then join `main` | 3–7, 14–17 | 0.7.0 |
| **9** | Design module: web apps first, then websites | the owner's principles | 0.8.0 |
| **10** | Loxper fits how technical the owner is | – | 0.8.0 |
| **11** | Any agent, mixed crews, local models | – | **1.0.0** |
| **12** | Website with everyone's achievements | 1, 7 | later, an extension |
| **13** | Weekly version refresh can open its pull request | the push to `main` | now |
| **17** | Existing projects (`/adopt-project`) | a large real project | 0.6.0 |
| **18** | Workflow checked on sample projects | – | before 1.0.0 |

The release column is a proposal. Fixed by the owner: task 11 comes before 1.0.0.

---

## Release

### 1. Loxper's own GitHub repo and npm package

**Why:** the package is still `create-specpilot` 0.5.0 for everyone, and the repo is still `reaptheshift/specpilot`. `create-loxper` isn't on npm yet.

- [ ] Rename the repo on GitHub. **Owner decides the name** (★ `reaptheshift/loxper`).
- [ ] Put the new address in `install.ps1`, `README.md`, `CHANGELOG.md` (the Windows line), `CLAUDE.md`, `package.json`, `forwarder/package.json` and `packs/web-app/scaffold/README.md`.
- [ ] Push `main` and check the results on GitHub, Windows included. (2026-12-23: [pull request 1](https://github.com/reaptheshift/specpilot/pull/1) runs the tests before `main` changes. The Windows installer passed; two tests failed on Windows and are fixed, not pushed yet.)
- [ ] Release 0.6.0 by `CLAUDE.md` → Release. **The owner publishes:** `create-loxper`, then `forwarder/`, then deprecates the old `create-specpilot` versions (never unpublishes them).
- [ ] Try it from npm on a clean Mac folder and on Windows, then tag the commit and write the GitHub release.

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

## Game

Works on the branch `game` (`../loxper-game`); how it's built is in `notes/game.md` there.

### 3. Full screen

**Why:** you should be inside the world, not looking at a picture of it on a web page. Today it's always 16:9: other window shapes get empty bars, and up to a fifth of the window can stay empty.

- [x] The world fills the whole window at any size and shape: a wider window shows more city, not bars.
- [x] **Walk in** goes to the browser's full screen; a key and a button switch it on and off. Mind that Esc always leaves full screen, and today it also closes windows.
- [x] The chat, the character card, the panel and the blueprint look like parts of the game, not of a web page.
- [x] The game is the first thing the server opens, and `create-loxper game` starts it with one link. The Plan overview is in its menu (in its own tab: it's a web page, so full screen ends there and the game waits). The 3D view is removed.

**Done when** there are no empty bars and all text is sharp at 1280×720, 1440×900, 1920×1080, 3440×1440 and in a tall, narrow window, and everything can be reached without leaving full screen.

### 4. Sounds

**Why:** today there are nine short beeps (pick up, place, crane…). Walking, driving, voices and the environments are silent.

**Decided (2026-12-23):** effects, voices and the air of each environment are made in code; the songs come from Suno. The owner makes them with the prompts in `notes/music.md`.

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
- [ ] **Check the old list too** (`notes/loxper-world.md`): robots small and easy to miss, bubbles covering what's above them, robots fading out instead of walking, a robot's number changing during a run.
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

**Decided by measuring:** the game can draw hundreds; the default is up to 130, so the streets stay clear. Between themselves people say written lines, with real facts from the project. A small model on your computer answers only when you talk to someone, and only when you turn it on. The measurements are in `notes/game.md`.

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

**Why:** "it doesn't make a lot of sense to travel to the moon with a motorbike" (the owner, 2026-12-23). The places become one world, much larger, each with a life of its own. Rules and contracts: `notes/connected-world.md`.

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

**Why:** "we need to inject more life and add day and night as well" (the owner, 2026-12-23): a clock that shows when it gets dark, daily schedules, only a few people at night, new creatures and things. Rules and contracts: `notes/day-and-night.md`.

- [x] One clock, saved with the game: a day takes 24 minutes. Every place has its own sun.
- [x] The dial: the day, the time, how long until dark or light.
- [x] Lamps, windows and signs light up; each place has its own night.
- [x] People sleep, work and walk home; traffic follows the hour.
- [x] Animals and sights that only come at night (24 species), and the sounds of the night.
- [ ] **The owner listens** to the bells, the sirens and the night air: nobody has heard them yet.
- [ ] **The owner stays up one night** in a few places and says whether 24 minutes is the right length.
- [ ] **Only an idea:** a bed to sleep in until morning (ask the owner first).

**Done when** the owner has seen a whole day go by and nothing looks out of place.

### 8. Test everything, then join `main`

- [ ] Play one real project from an empty field to the finished build, with a real `/plan-project` that draws the blueprint and a real `/autopilot`.
- [ ] Chrome, Safari and Firefox on a Mac; Chrome and Edge on Windows.
- [ ] A plan with more than 120 tasks stays smooth.
- [ ] The game's tests on Windows: most load files with `import(join(…))`, which needs `pathToFileURL` there.
- [ ] Codex in Work, Cursor in Talk and Work, attachments of every allowed kind.
- [ ] Check whether Codex in Talk can read `.env` files and files outside the project; close it or say it clearly in the chat.
- [ ] The main flows as an automatic browser test in `test/`, so they're checked on every change.
- [ ] Merge into `main`, all tests, release 0.7.0.

**Done when** every flow from task 5 works in every browser above, no known fault loses the player's work, and the game is on `main`.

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

**Why:** its code is tested, the conversation and the building never were (`notes/website-template.md` → Not proven yet).

- [ ] Choose a real small site: Astro, one form, two languages. (The landing page from task 12 would fit, once its content is decided.)
- [ ] `/plan-project` from the first message to an approved plan: note every question that was unclear, missing or unnecessary.
- [ ] Build it with `/autopilot`, deploy to staging, send the form, check the email arrives.
- [ ] Do it once without a design and once with one.
- [ ] Fix what was found in `packs/website/`, then plan the same idea again and compare.
- [ ] Try the rest of the "Not proven yet" list: Next.js on Cloudflare, the admin, `/site-checkup`.

**Done when** a site made only through Loxper runs on staging with a working form, two languages and 90 or more in Unlighthouse, and nobody fixed its code by hand.

### 9. Design module: web apps first, then websites

**Why:** many people start without a design, and the result then looks generated. (Heard as "node design" in the dictation; read as **no design**, the open topic in `notes/design.md`.)

**Needs from the owner:** the design principles, in your own words. You decided on 2026-12-22 that you write them, so nobody invents them. For web apps a short list is enough.

- [ ] **Web apps** (first): a design skill in `packs/web-app/` with your principles, a theme for shadcn/ui chosen from the answers in planning, and a visual check after the first screens. Built on 2026-12-24 (`app-design`), not tried on a real app yet; four of its choices are suggestions you haven't confirmed (density from use, what opens where, dark only when asked, short motion).
- [x] **Websites:** change `site-design` and the core's `design-quality` list the way you want them. With `copywriting` and `marketing`, 2026-12-24.
- [ ] **When there is a design** (Figma, HTML, pictures): web apps get the same path websites already have, with the design system before any screen.
- [ ] Build the same small app and the same small site before and after, and compare the pictures.

**Done when** an app and a site made without a design follow your principles and you'd show them to a client.

### 10. Loxper fits how technical the owner is

**Why:** someone who knows nothing about code should be able to build a project correctly. Today Loxper talks plainly in places, but doesn't know who it's talking to.

- [ ] Go through a whole project as someone non-technical and write down every place where they'd stop: words, choices, accounts, the terminal, errors.
- [ ] Find out the level in the first conversation (★ one plain question with three answers: I don't write code · I know a little · I'm a developer), save it in the project, and let it be changed later.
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

### 17. Existing projects (`/adopt-project`)

**Why:** it was never run on real code, and planning after it treated the project as a new one.

- [x] A way back, what is live, and what each command touches, before anything runs.
- [x] A working branch when a push goes live; the owner's own `CLAUDE.md` merged; the backup first in the plan.
- [x] `/plan-project` after it: only what comes next, nothing the docs already answer.
- [x] Tried on a sample: a live booking site whose tests erase the live database.
- [ ] **A copy of a large, old project of the owner's,** from `/adopt-project` to one built milestone.

**Done when** that milestone is built, everything that worked before still works, and the real data was never touched.

### 18. Workflow checked on sample projects

**Why:** the commands and skills are text, and no test covers them. `/adopt-project` was checked by hand on 2026-12-23.

- [ ] Keep a few small sample projects in `test/`: the booking site from task 17, a Rust command-line tool, a Python tool, an idea with no code.
- [ ] A script that runs a command on each and checks facts, not wording: the data is untouched, the questions that must be asked are asked, the files are there.
- [ ] Run by hand before each release that changes a command or a skill. It costs a few dollars, so never on every push.
- [ ] The Rust and Python ones are also the stress test for projects without a template.

**Done when** a release can't go out with a command that got worse without anybody noticing.

---

## What the owner needs to give

| For | What |
|-----|------|
| 1 | The repo's new name; publishing on npm |
| 4 | Your ears on the nine places, the new steps and engines first |
| 14 | An hour in the city: how many people, what they say, whether free talk stays |
| 15 | The first two minutes with Sveta, as if you had never seen the game |
| 9 | The design principles, web apps first |
| 11 | A yes to the proposed way to connect them |
| 17 | A copy of an old, larger project to try it on |
| 12 | The domain, and what's public |
