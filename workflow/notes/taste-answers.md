# The taste layer: what the owner wants

Answers from 2026-12-25 to the 46 questions in `taste-questions.html`, shortened. They're the base of `packs/core/files/.claude/skills/app-design/references/taste.md`. Web apps first; websites get their own round.

**In one sentence:** everything fits one personality, from the button and the progress bar to the big animation, and it's not overdone.

**The six example apps** (invoicing, dog daycare, rowing club, plant nursery, restaurant kitchen, law office): "Yes, this is it" for all six. With one condition, "extremely important": every animation has to match the style of what it's in.

**What I had left out:** the design itself. The overall look, buttons, progress bars, cards, all the small assets are the taste layer too, "not overdoing it, doing it just fine".

| # | Question | The owner's answer | In the rules |
|---|---|---|---|
| 7 | Character of movement | Mostly soft; springy or quick by the app's soul. Not everything animated | Three levels. Soft, but still short (answer 38 of the first round) |
| 8 | A panel opens | Slides in with a small spring | |
| 9, 10, 11 | To one client; content loaded; numbers | Picture and name travel; one after another; digits roll | |
| 12 | Charts | The line you ride along, and the bars that grow | By level |
| 13 | Tabs | The mark slides; stretches in a relaxed app | By level |
| 14 | Main button | Goes down like a key, or sinks a little | By level |
| 15, 17 | Working and done; a switch | A small circle, then "Sent"; the knob stretches | |
| 16 | A tick | Drawn, with a small burst. Crossing out only in a to-do app | |
| 18 | A card under the pointer | Shadow, tilt or both, by what the card is (a bank card tilts) | |
| 19 | The app feels the pointer | No | |
| 20, 21, 22 | Deleted; a mistake; dragging | Fades; the message unfolds; the others make room. Playful: dust; the field says no or the character notices; it swings | By level |
| 23 | Messages | The small picture does what happened | |
| 24 | Parallax | Sign-in, and the header of the first screen. Not every app | |
| 25, 26 | Top of the first screen; overview | Title and today's work; one big thing | |
| 27 | Depth | **Flat, no shadows.** Soft ones when the app's look asks for them | Changes answer 8 of the first round (8% shadow) |
| 28, 29 | Behind everything; glass | One quiet color; only a bar with content under it | |
| 30 | Color that changes | Only for something really big, where people should feel they've done something great | |
| 31 | Style of drawings | No rule, it follows the personality | |
| 32, 38 | Empty screens; 404 | Alive: looks, blinks, answers. A good drawing, a sentence, a way back | |
| 33 | A character | If the brand has one: easy to play with, asks, shows, near the support chat, in variations on different screens. If not: things from this world and out of it | |
| 34, 35 | Sign-in | The character looks away; half the screen is a living picture | |
| 36 | Film | Asked again in plain words: only when the app is updated, or to show how to use it | What's new and how-to, never decoration |
| 37 | Long waits | What's being done, step by step, with a drawing that's built (the walls, the roof). Serious: a list of ticks | |
| 39, 40 | Something big is done | A creature crosses and the thing itself changes, now and then. Serious: quiet | |
| 41 | Progress over weeks | Something that grows; badges when there's something to collect; a plain bar for a very serious app | |
| 42, 43 | Sound; hidden things | Small, off until turned on; things that come with the season | |
| 44, 45 | An accountant's app; where the effort goes | About half; where people arrive, wait and finish | |
| 46 | How the app's owner chooses | Loxper shows two or three small live ideas, they pick one. After seeing three small cards: too little difference, unclear. **Three different dashboards, with different animations, from the personality they gave** | Three complete dashboards that play by themselves |

## After trying the real workshop app (2026-12-25)

| The owner said | Now |
|---|---|
| The chains aren't well designed or animated: what we draw and move has to look correct | `taste.md`, 5: a drawing of a real thing is right, worked out with numbers, checked large and during the movement |
| The parallax caught the check marks | Only the layers of the scene move at different speeds, never a control |
| Ask strictly: "We have three styles. Take your guess, which one is the best?" | They guess first, our suggestion is told after (`taste.md`, 7; `taste-ideas.html`; step 4d) |
| When the app deals with things people look at, show them. Ask whether there will be real photographs, and have two ways | `look.md`, **With photographs, or without**; asked in planning, for apps and websites |
| Dark mode on all three | Each look is shown in light and dark |
| Social sign-in with realistic icons, and the password's eye must toggle, in every app whatever the style | `screens.md`, **Sign-in**; `signs.md`; `shadcn.md` |

## After trying the app in three personalities (2026-12-25)

Built into the trial app (`workshop-app/`), **not in the pack yet**: the rules there change once the owner has tried the five styles. Where this differs from anything above, this wins.

| The owner said | What it means |
|---|---|
| No art in the background as a standard, not even on sign-in | Styles differ in layout, placement, buttons, shapes and movement. A scene only in the artistic style. Replaces answers 24 and 35 |
| The colors are wrong and would make people leave; mostly white; use the same colors in every version | One palette for every style, so only the look and feel is compared. White page, the color where it matters. Dark has to look as good |
| Let the person choose a palette or make their own | Colors come first, then pictures, then the style |
| Real pictures, 3D or drawings, switched in any style | Three kinds of pictures, each works in every style |
| Four or five styles | Precise, Homely, Cheeky, Artistic (playful, 3D, a button like a real key) and Startup (B2B: divided by lines, few grays, a button of its own, its own empty screens) |
| Tables with borders on the sides | The default for tables |
| One logo in all versions | The logo belongs to the brand, not to the style |
| No shadows | The rest goes darker behind a panel. (Pushing the content was dropped on 2026-12-28.) Replaces the soft shadows of answers 18 and 27 |
| A real picture for the profile | A photograph by default, initials when there is none |
| Pictures were cropped | A picture of a thing is always shown whole |
| Test things like notifications at the side | The trial has a side panel for every choice, message and state |

## After trying the five styles (2026-12-25)

Built into the trial app, **not in the pack yet**. Where this differs from anything above, this wins. "Now" is my solution where the owner named only the problem.

| The owner said | Now in the trial |
|---|---|
| Startup is a favorite: keep the grid and the button, drop the small squares, add a sidebar | A side menu made of the same cells, no squares |
| No empty white space, above all on Today between the page and what's at the bottom | **Taken back by the owner later the same day** (below): one size, nothing stretched |
| Some colors may change in dark mode | The main color gets its own dark version, worked out from the palette; the person can set it |
| Precise: what opens comes from the side and darkens the rest | The default there; the other styles keep their own way, and it can be switched |
| Precise: a skeleton between Today and Repairs | On every change of page, in the shape of the page that's coming |
| Precise: profile and notifications apart | Profile at the bottom of the side menu, notifications in the top bar |
| Precise: the popover's dark border is bad, the focus isn't good | A soft border; focus is a ring in the brand color |
| Selected text in the brand's color, in all five | Done, with the text color that reads on it |
| The logo has to be realistic and minimal. Take the person's own, show it back, offer a redesign when it's too detailed | A logo step comes first: shown in the menu, in the dark, in a browser tab and on a phone; what we noticed; cleaner versions to choose from. The trial can only redraw its own sample logo |
| Charts with different colors and a legend | Three colors that also differ for color-blind people, a legend, exact numbers on hover, the same data as a table |

The owner gave two articles as chart rules (uxdesign.cc, "Designing charts: principles every designer should know"; medium.com/design-bootcamp, "Choosing the right chart"). Both sites refused to be read, so **they aren't used yet**: the owner can paste the text.

### Precise, second look (2026-12-25)

| The owner said | Now in the trial |
|---|---|
| The gray line crosses over the red one | "Now" is one piece, on top of everything, with the time on it. Dark instead of red when the app's own color is red |
| The timeline is broken on phones | On a phone the day runs down, like a calendar, one column per stand. Nothing is pulled sideways |
| Skeletons must match the design exactly | The skeleton is made from the page itself, never drawn separately: known words stay, what comes from the server is a gray shape of its own size. In all five styles |
| On phones the plus belongs near the right thumb, support somewhere else | Replaced by the next look: see the plus and the support button below |

### Startup and phones, third look (2026-12-25)

| The owner said | Now in the trial |
|---|---|
| Keep the support button where it is. The plus in the middle when the action is really important, at the top right with a menu when there are several | Both exist and can be switched. The support button steps aside while people scroll down |
| A logo without a name, a menu that always closes, red circles with numbers in every style | Done in the styles that have a side menu; Cheeky and Artistic have none to close |
| Sign-in: no lines above and below, a picture with a testimonial | Done. The testimonials are invented for the trial: in a real app only real ones |
| Pictures in "Next" too small, too much white, no hierarchy | 56 px pictures in rows of 88, name, state and time in one glance, and a way to all 14 |
| Initials blend into the hover color | They have their own, darker step |
| A strange shadow around the owner's menu | A see-through band of 6 px. Gone from every menu |
| **No lines around things that have a color,** least of all in another color | Gone in all five styles |
| **A table that can't be filled isn't stretched. One size, always that size.** Forget the earlier note about white space | Rows, parts and cells have one size; the summary follows right after the last one |
| Startup: details open like in Precise, the most native and useful way | From the side, the rest darker, also for the delete question |

### Panels, windows and the plus, fourth look (2026-12-28)

**In the pack too** (`app-design` → `screens.md`, `dashboard.md`), because it holds in every style.

| The owner said | Now in the trial and the pack |
|---|---|
| Details open at the side in every style, sliding, the page dark behind, **nothing pushed** | Yes. The page behind is off, and focus goes back to what opened the panel |
| A second kind in the middle, for little content like a confirmation | A question and two buttons. With fields or a list it's a side panel. **Replaces** the delete question from the side |
| Added while building it | A filled form asks before it closes; the page is never darkened twice |
| Homely needs no button that opens the menu: its words stand under the icons | Gone there. Styles with words next to the icons keep it |
| On phones support goes to the top bar, and the plus takes its corner | In four: the corner. **In Startup the middle of the bar** (the same day), 48 px with room around it. A switch in the trial changes it for each style. **Replaces** the third look's places |
| Several actions: no popover, something creative, separate ideas | Each comes out as its own picture with a line that's true now. Rows, joined fields, pills with round pictures in an arc, tilted cards or small windows, by style |
| On phones nothing that opens touches the edges | 12 px for everything small. Details and forms **fill the whole screen** (their next message, the same day) |
| **Small things on phones: a drawer from the bottom,** in the middle only what's really small | A deletion, notifications, the account, "more" and help come from the bottom and go with a pull down. "Throw away this repair?" stands in the middle, because the keyboard may be open |
| Customer and Phone are too far apart, in every style | An empty line was kept for errors. Now 14 px inside a group and 32 between groups, with headings; errors stand next to the label. Details regrouped too: the phone number is with the customer |
| "New repair" is too large | 15 px instead of 17, the button 52 px high instead of 58. It wasn't on purpose |
| Cheeky: the bar and notifications have a border that's too dark; one solid color, the whole width | The bar is one light color from edge to edge, the open page solid blue, no line. Dark lines are gone from its menus, help and sign-in too |
| No see-through cards | All solid. Homely's words stood on the dark page, now they're on white. In dark mode what opens is a step lighter than the page |
| What does it look like with one action? | The button says it: "New repair +". After scrolling only the plus stays. A tap opens the form at once |
| The red number on Repairs only when something new exists | It counts repairs nobody opened here yet, with a dot after the name in the list. In the pack too (`dashboard.md`, rule 19). To try it: "A new repair comes in" in the studio |
| Cheeky's bar in neutral colors, the open page too. **The brand's color is for buttons,** so the eye goes there first | A light gray bar, the open page white. **Replaces** the blue bar above. Open: does the same hold for Artistic, Precise and Homely, where the open page is still blue? |

### The thirty rules (2026-12-25): in the pack

The owner gave two handoffs, ten rules for feeling fast and twenty for animation (`rules/`, the originals), "always important, whichever design you choose". **These are in the pack already,** they don't wait for the five styles:

- `packs/core/files/.claude/rules/general/interface.md`: the core, loaded in every session and by every agent.
- `design-quality` → `references/motion.md` (M1–M20) and `references/speed.md` (S1–S10): how, and when it's done.
- The implementer, the reworker and two verifiers get `design-quality` at start; the report has `### Interface rules`; a breach is Major; check 10 of the UI check measures what a tool can see.

**What they change in earlier answers:** movement up to 400 ms is now under 300; swinging labels, a dock that grows and a wipe between pages are gone (they happen all day); content fades in instead of arriving piece by piece. Kept out on purpose: the shadow under what flies (M18), because the look has no shadows.

## The sites the owner loves, and what I saw there

Looked at on 2026-12-25, for the websites round. Ideas to learn from, never to copy.

- **Moj Ćata, the home page** (the owner's): each card acts out what its text says, on a small piece of the product (a cursor picks a client, a ring fills with the year's income). The limit is a row of ticks, the ring a circle of dots. One mascot in one line, in another pose in every section, eyes that follow. A thin line around the page and its containers; soft leaf shadows and grain on the pictures.
- **hermesagent.com:** one idea in everything: a saturated blue on near black, tall thin letters, and every picture an old engraving in two colors with print grain. The logo becomes a wing on scroll. Parallax inside the cards.
- **bymonolog.com:** a strict layout with one narrow and one wide column, the name enormous and pale behind it. Grain over everything. Letters appear as people scroll; a small picture grows in the middle of a sentence and keeps changing.
- **attio.com:** a real app. Small type, thin lines, a lot on one screen and still calm. One blue. The product itself is the picture.

**What they share:** one idea held through type, color, pictures and movement; the product or a drawing of its own instead of stock; texture; calm around one strong thing.

**For the websites round:** the owner likes thin borders around containers on websites, and dislikes them on cards in apps. `design-quality` has to say where each holds.
