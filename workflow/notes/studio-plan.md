# Loxper Studio in the workflow: the plan

**Status: the owner said yes on 28 December 2026,** with one change: people see the design first, the style guide after it. Step 1 is built and shown. Step 2 is built too (`studio/`), and the owner likes both apps. Step 3 is built too, with the design asked for at the start, and tried on a made-up app; it waits for the owner's look. There are no wireframes. Every next step is shown before the one after it starts. The trial this is based on: `jeti-look/` (Jeti's board, style guide and Bojan).

What it has to do, in the owner's words: "I really do need a concrete way. How can we apply all the design rules and skills and everything that we talked about anti-AI slop design and all the other things? How can we implement it in our own workflow? So it's actually there, so it actually can help us build better apps during the design phase."

**The idea in one line:** people see their whole app, then confirm its style guide. That becomes a rule every agent always has, and from then on a script and a second agent check every screen against it.

## 1. What the person goes through

**The order changed on 28 December 2026** (the owner, in `builder-answers.md`): the design comes first when there is one, and the plan is approved from the screens.

```
"Do you have a design?"
   │ yes or part of it: they give it. We read it, and write down how it looks, feels and works
   │ no: they explain the app
   ▼
the conversation → what it is → two rounds of questions (never what the design already shows)
   ▼
the milestones, a draft
   ▼
Studio opens:  no design    "Let's design your app together."        every screen, drawn by Bojan
               a design     "Here's your design, as a whole app."    their screens, responsive, and the missing ones
   ▼
they look, ask for changes, leave notes, answer Bojan's notes → the style guide, confirmed → the rule is written
   ▼
the milestones, corrected by the screens and the notes → one yes for the whole plan → building
```

1. **One question at the start:** "Do you have a design for this?" Three answers: **Yes** · **Part of it** · **No**. If they mentioned one in their first words, we only ask for it.
2. **A design is read before anything else is asked:** its screens, what each one does and where it leads, its values, and how it feels. It's kept in `docs/design/given/`.
3. **What they already have** (logo, colors, font, photographs) is asked in both cases. What they want to keep is locked.
4. **The milestones are drafted,** not approved: the list of screens comes from them.
5. **How we understood the app,** then **what we recommend and why,** or what we read from their design. One direction, others only when they ask.
6. **Their whole app,** for every role: every screen, with the arrows, the emails, and the empty, waiting and failed states. Large, tablet, phone, and **Expand**: only their app, filling the window. **How it loads** is shown too.
7. **Notes, as in Figma.** They leave one on any part, and it goes into the plan. Bojan leaves one where he assumed something, and they say "Yes" or correct him.
8. **The style guide,** on one page, with every part of their app. They change it, ask Bojan, add their own rules ("no dividers"), and confirm. The values exist before the first screen, as a draft for the agents, so changing one here changes every screen.
9. **One yes for the plan.** The milestones are corrected if the screens or the notes changed them, and then approved.

**A website** gets today's way until Studio can show websites. **A tool without screens** skips all of it. **An existing app** starts from the "yes" side: its own code is the design.

## 2. When they have a design, but not all of it

1. **We read it:** Figma through its connector, code and web pages directly, pictures by looking. Out of it comes the same style guide, with their values.
2. **We say what we couldn't be sure of** ("your buttons have two different corners, 8 and 10. Which one?"), one question at a time.
3. **The list of what's missing** is made against two lists: every screen the milestones need, and the small parts every app needs:

   > pop-ups, side panels, tooltips, menus, messages that come and go, questions before deleting, empty, waiting and failed states, field errors, the phone's menu, sign-in, a lost password, the lost page, emails, the dark version if they want one

4. **We make the missing ones only from what's theirs.** A tooltip takes its corner, color and letters from their closest part. No new color, size or shape.
5. **Each one is marked "We made this, from your …"** and has to get their yes. Their own screens are never changed without asking.
6. **If something of theirs doesn't work** (letters nobody can read), we say so once, show the smallest fix next to it, and they decide.

## 3. How the rules really reach the work

Today the design rules are good, but they're general and long, and an agent can miss them. No file says how *this* app looks. So there are four layers, and each one catches what the one before it missed:

| Layer | What it is | When |
|---|---|---|
| **1. The rule** | `.claude/rules/project/design.md`: always, never, their own rules, and every value by its name. Short, loaded for every agent by itself. Written when they confirm the style guide | From the first screen on |
| **2. The knowledge** | The skills we have (`design-quality`, `app-design`, the signs of generated design), read by Bojan before he draws | Planning |
| **3. The script** | `design-check`: finds a color, size, corner or shadow that isn't in the style guide, a divider where they aren't allowed, a gradient, a part drawn by the browser, and in emails anything mail programs don't show. It reads the code *and* the finished page | After every task with a screen |
| **4. The judge** | A second agent who didn't draw it, with a sheet of ten questions and a screenshot for every score. Anything under 4 goes back, at most three rounds, then they see what's left | Style guide, screens, end of a milestone |

**What wins when they disagree:** the thirty rules (`interface.md`) → the app's own rule → the template → general advice. So a person can turn off anything about taste, and never what keeps the app readable and fast.

**When a screen needs something new,** the agent doesn't invent it. It makes it from existing parts and adds it to the style guide first. During a build nobody is asked: it's marked, and it waits for a yes at the end of the milestone. A new color is never added that way.

**Who gets what:** Bojan draws. Rade builds from the rule and the confirmed screens. Toma checks with the script. Vida, who today doesn't load the design rules, gets the app's rule and looks at the finished milestone. Spasa fixes.

## 4. What people see is what gets built

- **Every part comes from shadcn,** dressed in the app's look. It's proven on Jeti's hardest screen (`jeti-shadcn/`): at most 0.01% of the picture differs clearly, light and dark, large and on a phone, and the keyboard works everywhere.
- **What's missing there:** color, font, sizes, spacing and corners carry over. The other choices (kinds of buttons, tabs, tables, tags, messages) and the changes to pieces inside a part don't yet. Each needs its own version of the component. This is the largest single piece of work.
- **Three things aren't in shadcn** the way we need them: the side menu, the text editor and a row with a file. We make them once, for everybody.
- **The build takes the same component files.** The screens get real data instead of made-up data, and aren't drawn again.
- **Pictures:** free photographs, with a list of where each one came from. If the brand has a character, it gets its own poses drawn from the logo, and the logo stays a logo.
- **Loading is part of every screen,** not something added later. The shapes are measured on the finished screen, so nothing moves when the content arrives. They appear only after 0.3 seconds, and a pressed button answers at once.
- **Emails are shown only as they can really be sent:** tables, written-out colors, pictures instead of SVG, ordinary letters, a separate button for old Outlook. They're checked against caniemail.com's data, and the person gets files to open in their own mail program.

## 5. What changes in the workflow

| Today | With Studio |
|---|---|
| Intake asks about the design among other things | It's the first question, and a design is read before the others |
| 4b The look, a conversation | What they already have, and how the app should feel. Short |
| 4c The map: gray sketches, with its own yes | The list of screens stays, made by the agent, because the milestones come from it. **No wireframes of any kind and no separate yes:** they judge real screens, and what the app does is checked by clicking through them |
| 4d Three dashboards | Gone. One recommendation, every screen, then the style guide |
| First screens at the end of M01, waiting for a yes | They're already confirmed. M01 checks that the built ones look the same |
| Five agents | Six: **Bojan**, the designer |

**In the project:**

```
docs/design/studio/                 the screens, the parts and the values, in the project's own git
docs/design/given/                  what they gave us
.claude/rules/project/design.md     the rule, written when the style guide is confirmed
```

## 6. Where it lives

**I suggest a third folder, `studio/`, with a package of its own** (`loxper-studio`), like the game. Studio needs React, shadcn and a small server, and the workflow's core has to stay without packages. The project only gets its own screens.

- **The workflow doesn't need the game** for any of it.
- **If Studio can't start** (no network, a server without a screen), planning goes the way it went before Studio: the map of screens, three dashboards, the brand sheet. The rule, the script and the judge work the same. *(First planned: Bojan makes the same screens as a page from the folder. Changed while building step 3: it would be a second, worse Studio to keep up.)*
- **Bojan listens only while Studio is open,** only to that page on that computer, and may change only `docs/design/studio/`. Every change can be undone.

## 7. In which order we build it

Each step works on its own, and is tried before the next one starts.

1. **The rule, the script and the judge.** They help every project at once, even without Studio. **Built on 28 December 2026,** shown to the owner. In the core: `tooling/design-check.mjs`, `design-quality` → `style.md` and `judge.md`, and one line each where agents plan, build, check and fix. Until step 3 the values come from today's brand sheet.
2. **Studio as a package:** Jeti's trial, without Jeti in it. The app comes from files, all parts from shadcn. **Built on 28 December 2026** (`studio/`), and waits for the owner's look. It was tried on two apps that share nothing: Jeti (45 screens, light, photographs) and Stalls (18 screens, dark, only drawings), the sample that ships with it. The finished styles draw the same pixels as the board, and the script from step 1 finds nothing on any screen of either.
3. **Bojan, and the new steps in `/plan-project`.** **Built on 28 and 29 December 2026,** waits for the owner's look. In the core: `agents/designer.md`, `design-quality` → `given.md` and `studio.md`, `tooling/studio.mjs`, step 5b of `/plan-project`, and the build held to the pictures of the approved screens. In Studio: notes, pictures and a check for the one who draws. Tried on Bisque (`studio/examples/bisque`), drawn from a brief alone.
4. **"I have a design":** its steps are written in step 3, because the order needs them. Here it's tried on real, half-finished designs: Figma, pictures, code.
5. **One complete app,** from the first question to the finished build. Then a second one, very different, before anything ships.

Later: voice, websites from the same Studio, phone apps.

## 8. How we know it works

- **The script catches planted mistakes:** one page with a strange color, a divider, a gradient and a wrong size, and it finds all four. A clean page passes.
- **The same app is built twice,** once with today's workflow and once with this. You judge without knowing which is which.
- **Half of a design:** Jeti with ten screens and no pop-ups. Do the added ones look like the same hand drew them?
- **Two different apps next to each other** must not look related.
- **Several agents draw at once:** does the tenth screen hold the quality of the first? Tried on Bisque: one drew the base and the main flow, three more drew the rest at the same time. The hand is the same; what came apart were facts two flows share (a firing's day), so somebody joins the ends afterwards.
- **Two or three people who don't know design** go through it alone, and we watch where they stop.
- **`pnpm test`** gets checks that the rule is written, that every agent has it, and that everything works without the game and without Studio.

## 9. What the yes includes

1. The question about the design comes after the draft milestones, and only there. *(Changed the same day: it comes first.)*
2. The gray map loses its own yes, and the three dashboards go. *(For an app in a browser. They stay for native apps, and when Studio doesn't start.)*
3. Bojan becomes the sixth agent.
4. Studio is a package of its own.
5. The work starts with the rule, the script and the judge.
