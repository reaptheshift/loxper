# The map: which screens there are and how they connect

Before colors and fonts, the owner sees **the whole app in gray, and clicks through it.** The same order a designer works in: what people come to do, the screens it takes, how they connect, a rough sketch of each, and only then the look. Moving a box here takes a minute. After ten built screens it takes a day.

It's one page, `docs/design/app-map.html`: every screen as a sketch, lines from the button that's pressed to the screen it opens, each main job as a path to follow step by step, and any sketch opened large and clickable.

**An app in a browser doesn't need it:** there the owner sees the real screens in Studio (`design-quality` → `studio.md`). Section 1 below, the main jobs, holds there too. The map is for native apps, and for when Studio doesn't start.

**When:** `/plan-project`, after the conversation about the look and before the plan is written. **Not** for a website people only read (its sitemap does this), an app with one or two screens, or a command-line tool.

| Start | What the map does |
|---|---|
| **No design** | Everything below |
| **A design** | Made from the design's own screens. It shows how they connect and which ones are missing. The missing ones are sketched, the rest isn't rearranged |
| **An app that exists** | Only what changes: the new screens and the ones they touch |

## 1. The main jobs

From the brief, the rounds and `start.md`: three to seven things people come to do, each in their words, with who does it and how often: *"Book a client who's on the phone. The receptionist, thirty times a day."* Not features ("calendar module"), not pages.

**The most frequent one decides the first screen.** Write its shortest path first and design the app around it.

## 2. The screens

For each job, walk through it: what does the person see, what do they press, what do they see then? Every stop is a screen, a panel or a dialog (`screens.md`, **What opens where**). Then:

- **The same thing is one screen,** however many jobs use it.
- Add what no job names but every app needs, when this one does: sign-in, the first run, settings, people and their rights, a lost password.
- A screen that no job goes through needs a reason, or it goes.
- Each screen gets a purpose in one line. Two purposes: two screens, or one of them is a panel.
- Different people with different jobs (staff and customers) get areas of their own, each with its own navigation.

## 3. The navigation

- Only the places people return to, by how often they need them, with the words they use. **Five on a phone, seven or so on a desktop.** Settings and the account stand apart.
- Where it stands: the platform's file, and for a sidebar `dashboard.md`.
- Everything else is reached from its content: a client from the list of clients, not from the menu.

## 4. The sketches

Gray on purpose: with colors people talk about colors. Real words and believable data, never lorem ipsum: half of what's wrong shows in the words.

- What the person came for is first and largest. One main button.
- As many parts as the screen needs, in their order. No decoration.
- Every button and row that leads somewhere has its `to`. That's what makes the lines.
- For the main job, also the screen on its first day, empty.

## Making it

1. Copy `app-map.html` (next to this file) to `docs/design/app-map.html` and fill in only the block between `MAP` and `END MAP`. The comment above it lists every part. The page's own words are under `WORDS`: in the owner's language, like the sketches.
2. **Check it:** `node .claude/tooling/app-map.mjs docs/design/app-map.html`. It names a button that leads nowhere, a screen nobody can reach, a step of a job without a way to it. Fix all of them. A screen no job uses is a warning: explain it or take it out.
3. Look at a picture of it when you have a browser tool, then open it for the owner.

## The owner's yes

Say how to use it in two lines: choose a job on the left and press Next; click any sketch to open it, then click its buttons. Then ask, one at a time:

1. "Do your most frequent job from start to finish, as if it were Monday morning. **Where did you stop?**"
2. "What do you do every week that isn't here?"
3. "Is anything here that nobody would use?"

Change the map and show it again until they say yes, then write the date in `approved`. "It looks boring" is a good sign: the look comes next, as three dashboards to choose from (`taste.md`, 7).

## After the yes

- **PRD:** the jobs and the screens, by the names from the map. The plan's coverage: every screen belongs to a milestone.
- **The brand sheet** shows a piece of the main screen from here, now in color.
- **Tasks** name the screen they build (`docs/design/app-map.html`, screen `clients`). What's on it, where it leads and what the job's path is come from the map; how it looks comes from the theme.
- **It stays true:** a change that adds, removes or reconnects a screen changes the map in the same task.
