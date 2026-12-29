# An app without a design

The method is `design-quality` → `brand.md`: a short conversation, the personality, a brand sheet approved with the plan, then the first screens. An app needs other questions than a website, and fewer of them. **An app in a browser:** after these questions the plan is drafted, and then its screens are drawn in Studio (`design-quality` → `studio.md`), which replaces the rest. **Otherwise** the map of screens (`map.md`) comes between the conversation and the brand sheet: what's where is agreed before how it looks.

## The questions

One at a time, in the owner's language, each with why it's asked and examples from other trades. What the brief already says isn't asked again. "I don't know" is an answer: guess, and mark it.

| | Ask | What it decides |
|---|---|---|
| 1 | **Who uses it, and what were they doing a minute before they opened it?** "A receptionist with a client on the phone." "An owner in the evening, on the couch." | Calm or fast, how much on one screen |
| 2 | **How often, and for how long?** all day · a few times a day · once a week · once a year | Density, shortcuts, how much explaining |
| 3 | **On what?** a big screen · a laptop · a tablet at the counter · a phone in one hand | Which size is designed first |
| 4 | **What do they do most, and what do they do it in today?** Ask for a screenshot of today's tool, or a photo of the notebook | The first screen, the words, what must not get slower |
| 5 | **Which apps do you like using, and which one annoys you? What exactly?** | Taste, and habits to follow |
| 6 | **What happens when they make a mistake?** nothing much · money · somebody's health | Confirmations, undo, how serious it looks, how loud the taste layer is |
| 7 | **What exists of the brand?** and question 6 from `brand-questions.md`: what does everybody in your line do that you'd never do? | Colors, character |

**On a phone or a computer, not in a browser,** one more: "Should it feel like the apps that came with the device, or like your brand everywhere?" ★ the first: people already know how it works (`platforms/`).

**Photographs: yes or no,** before anything is drawn (`design-quality` → `look.md`, **With photographs, or without**). Read it from what they said, and ask only to confirm: "People leave their bikes with you and you sell parts. Both are easier to recognize in a photograph, so I'd show real ones. Do you agree?"

For an app customers use, not only staff, add two more from `brand-questions.md`: 3 (how they feel before) and 5 (what they'd tell a friend).

## From the answers to the screen

| Used | Density | On the screen |
|---|---|---|
| **All day** | Dense | Rows 36 to 40 px, 14 px text, tables, keyboard shortcuts, filters that are remembered |
| **A few times a day or week** | Middle | Rows 44 to 48, 14 to 16 px, one thing explained where it's needed |
| **Rarely, or by customers** | Loose | 16 px, one question at a time, big targets, every step explained |

**Nobody knows how often: middle.** Whatever the density, people find what they need by scanning: compact beats empty.

A phone or a tablet at the counter is always loose, whatever the frequency. Sizes are for the web; a native app takes its text sizes from its platform's file and only the density from here.

**The brand shows in a few places:** the font, the accent, the corners, the sign-in and the empty screens, the moment something is finished. Tables and forms stay quiet. A tool used all day with a loud look gets tiring by noon.

## The font

**Usually one sans-serif family for the whole app,** headings, labels and numbers: people read an app at small sizes for a long time, and one family keeps it calm. **Two at most.** A second one is for large headings only, never in labels, buttons, tables or anything under 20 px, and only when one of these is true:

- the brand already uses it, or the owner asks for it;
- the app is playful or loud (`taste.md`, 1), its headings are few and large, and the second font carries the one idea of the look. It's sans serif too.

Say the reason in one line when you show it. A tool people work in all day has one.

- **Web:** from `design-quality` → `fonts.md`, the line for apps, by the traits that lead. It has to read well at 14 px, have `tabular-nums`, tell `1`, `l` and `I` apart, and have every letter the languages need.
- **Native:** the system's own font. It's sans serif everywhere, and it follows the text size people set.
- **The owner sees it before choosing:** the brand sheet shows the same five table rows in the recommended font ★ and in two others, side by side, with the reason in one line. Never a list of names.

## The brand sheet for an app

`design-quality` → `brand-sheet.html`, with two parts changed: instead of the large headline, **one real piece of the main screen** from the approved map (five rows of a table with real-looking data, a filter, the main button), in the three fonts, and **one small form with an error**. The second button is an outline (`SKILL.md`). The part about pictures shows one drawing for an empty screen and, when the app has photographs, three of them as they'll stand in it, and *Signature* is the idea from the look they chose. The whole sheet is made from **that choice, `docs/design/taste-ideas.html`:** three complete dashboards of their app, shown before the plan (`taste.md`, 7). The buttons, a progress bar and a tick on the sheet already move the way the app will.

**On the web, ask with it: "Do you want a dark version too?"** They've already seen their look in the dark (`taste-ideas.html`). Every screen is then designed and checked twice, photographs included. ★ Not in the first version, unless people use it at night or all day.

## The first screens

The last tasks of M01: the main screen with real-looking data, one form, one empty state with its own drawing, on a desktop and on a phone. They already move and answer the way the app will. The run waits for the owner's yes, then everything else follows them.
