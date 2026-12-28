# The taste layer

Everything that makes an app feel made by somebody who cared, and made for these people: the buttons and progress bars, the layout, color, movement, pictures, and one thing no other app has. **They all come from one idea and look like one hand.** A great animation in the wrong style is worse than none.

It's planned like any other work, with tasks of its own, never "if there's time". It never hides a slow or confusing screen: first the job is quick and clear, then this.

## 1. One idea, and how loud it is

**The idea** comes from the app's world (the brand sheet): what these people handle, see and say. An invoice folds into a paper plane because it's being sent. In a rowing club the season's goal is a river that rises. The same plane in the rowing club would be decoration.

**The level** is read from the personality (`design-quality` → `brand.md`), nobody is asked to choose a number:

| Level | When |
|---|---|
| **Quiet** | Serious leads, or a mistake costs money or health: accounting, medicine, law. About half of what's below: movement and answers, no characters |
| **Warm** ★ | Most apps. Also when nobody knows |
| **Playful** | Playful or Energetic leads, and people come because they like to: hobbies, children, sport, food |

The level sets the start, not a law: one row of the tables may go up or down when the app's idea asks for it. **On one screen, one thing is loud.** When everything is special, nothing is.

## 2. The small parts are designed too

People see a button a thousand times and the big animation once a week. So before any animation:

- **These get the app's own look, together on one page** (`SKILL.md`, the theme): buttons in all states, fields, tabs, switches, cards, tables, states, progress bars and rings, charts, skeletons, messages, tooltips.
- **One motif from the idea repeats in two or three of them,** never in all: a limit drawn as a row of thin ticks, and the ring on the overview made of the same ticks as dots. The rest stay plain.
- **Progress is the easiest place to be yourself:** a bar, a ring, steps, something that fills. It still reads in one second, with the number next to it.
- **A card shows what it's about** with a small piece of the real thing (the last invoice, the ring, the route), not with an icon.
- The parts of a kit keep their behavior: only the look changes.

**Depth:** flat, parts differ by steps of light. A soft shadow only on what floats (a menu, a dialog, something being dragged), or when the look is built on it. **Behind everything** is one quiet color. **Glass** only on a bar that content passes under. **An overview** has one big thing and the rest around it, not equal boxes.

## 3. It answers at once

How each of these is built and checked: `design-quality` → `references/speed.md`.

- **Every action has an answer people can see,** within a tenth of a second: pressed, working, done, failed.
- **Simple things show the result before the server answers** (rename, move, tick, switch, add a row, a confirmed delete with Undo). If it fails, the old state comes back and a message says so. Not for money, signing in, a delete with no way back, or what only the server can decide.
- **Loading is a skeleton of the real layout,** part by part, never a layer that blocks the screen. The content then fades in over it, in the same place. Nothing shifts, and nothing comes one after another.
- **What other people change shows up by itself** where people work on the same things.

## 4. It moves

**The twenty rules come first,** in every level: `design-quality` → `references/motion.md`. The keyboard and what people do all day get no movement, nothing takes over 300 ms, what appears uses ease-out. **The table below only chooses the character inside those limits.** 120 ms to press, 180 to appear, 280 to travel. A small spring on what lands, in the warm and the playful level, in the same time.

| | Quiet | Warm ★ | Playful |
|---|---|---|---|
| **A panel opens** | Slides in from its side and stops, the rest goes darker | The same, with a small spring | The same |
| **A page opens** | It fades in where it stands: people do it all day | The same | The same |
| **What's selected** (tabs) | The content changes at once; the mark may slide, never by keyboard | The same | It stretches and lands |
| **The main button** | Shrinks to 97% | The same, or has an edge and goes down like a key | Like a key |
| **While it works** | A small circle in it, then the word: "Sent" | The same | The same |
| **A tick** | It's drawn | Drawn, with a small burst of color | The same |
| **A switch** | The knob stretches a little | The same | The same |
| **A row under the pointer** | One step of light, at once | The same | The same |
| **A card under the pointer** | One step of light, or its shadow a little deeper when the look has shadows | The same; a card that is a real object (a bank card, a ticket) tilts, inside a parent that stays still | Tilts, with light on it |
| **A number changes** because of what people did | The digits roll, like on a meter | The same | The same |
| **A chart, the first time** | The bars grow | The bars grow, or the line is drawn | The line is drawn and people ride along it |
| **Something is deleted** | Fades, the others move up | The same | It turns to dust, crumples, whatever fits the idea |
| **A mistake in a field** | The message appears next to the label | The same | The field shakes its head, or the character notices; then the message |
| **Something is dragged** | Snaps to the grid | It lifts, the others make room | It hangs from the pointer and swings |
| **A message** | Its small picture does what happened: the envelope closes, the bin shuts | The same | The same |

Words are crossed out only in a list of things to do. Elsewhere a tick is enough.

- **The more often it happens, the smaller it is.** What people do forty times a day doesn't move at all, and nothing ever makes them wait: they can press the next thing while something still moves.
- Only what's under the pointer reacts. No light or button that follows it.
- **It must never stutter:** move and fade things, don't resize them. What's out of view stands still.
- **"Reduce motion" on:** things fade or change at once, and nothing is lost. Nothing flashes.

## 5. Pictures and characters

**The style follows the personality,** there's no house style: a line in one color, flat shapes, soft clay, cut paper, a hand-drawn gesture. One per app, everywhere the same line, corners and colors. No stock illustrations, no set that other apps use. One that could stand in any app is drawn again.

- **Empty screens, 404, no access, the first run:** a good drawing, one sentence, a way on. The drawing is alive: it looks at people, blinks, answers a touch. Quiet: it arrives once and rests.
- **The brand has a character:** it's met where it helps, and it's easy to play with: beside the chat support, in empty screens, in the first run, when something is done. In a different pose each time, doing what the screen is about. It can ask or show something, and it's never in the way of work.
- **It has none:** don't invent one for a serious app. An object from its world does the same job, or something out of this world when the app can carry it.
- **Sign-in:** half of the screen is a living picture of the app's world, and its layers may move at different speeds (parallax). With a character, it looks away while people type the password. Quiet: only the brand, or a still picture.
- **The top of the first screen:** the title and today's work. The same scene may live there, low and behind it, in an app that has one. **Nowhere else inside do layers move at different speeds,** and only the layers of the scene do: never a tick, a button, a card or a text. Name the scene in the style that moves them, so it can't catch anything else.
- **Film has two uses in an app:** what's new after an update, and how to do something (a tutorial, help). Silent, 10 to 20 seconds, with the same in one or two sentences next to it. Played when people press it, and easy to close. Never as decoration, also not beside the sign-in form.
- **A drawing of a real thing is right.** People who work with it see a mistake at once, and then they trust nothing else on the screen. Look at how it's built before drawing: what touches what, what holds it, which way it turns. A chain lies on the teeth of both wheels and moves with them; a wheel turns round its own center; a hand holds the thing, not the air beside it. **Work it out with numbers, not by eye,** then look at it large, still and at five moments of the movement. If it isn't right after two tries, take a simpler object or a photograph.
- **How:** SVG with CSS. A richer format (Lottie, Rive) or a generated picture when SVG can't do it; for a generated one, show the prompt and the price first. Decorative ones are hidden from screen readers. Small icons come from one ready pack.

## 6. Waiting and finishing

- **Longer than five seconds** (an import, setting up an account): say what's being done now, step by step, in the app's own words: "Adding your services… Opening the calendar…" Warm and playful: a drawing is built as the steps go, first the walls, then the roof. Quiet: a list where each step gets its tick, or says what's wrong. The steps are the real ones, never a made-up bar.
- **Something big is done** (the day is over, a project is closed, the first sale): this is where people should feel it. The thing itself changes (paper becomes a plane), and now and then a creature from the app's world crosses the screen. A wash of the brand's color may pass once, only for the biggest. Quiet: one big tick and one good sentence.
- **Not every time.** The surprise comes now and then. The biggest things, once a month or less, always get it.
- **Progress over weeks** is something that grows from what the app is about. Badges when there's really something to collect. Quiet: a plain bar in the app's own look.
- **Sound:** a few small ones for big moments, off until people turn them on.
- **A small thing with the season,** where it fits the idea: snow on the roof in December. It goes away by itself, and follows the customers' calendar and holidays, not ours.

## 7. The one thing people remember

One per app, and **most of the effort goes where people arrive, wait and finish.** Rows, fields and tables get sections 2 to 4 and nothing more.

In Studio the owner sees it on their own screens (`design-quality` → `studio.md`). Without Studio it comes from the look they chose:

### Three dashboards to choose from

People can't say how an app should feel, but they know it when they see it. So once the map is approved, and before the plan, they're asked plainly: **"We have three styles for your app. Which one is the best for your customers?"** They get three complete main screens of their own app, side by side, playing by themselves. Copy `taste-ideas.html` (next to this file) to `docs/design/taste-ideas.html`. Its first comment says what changes and what stays; its example is a bicycle workshop.

1. **The same content, three personalities.** The words, numbers and rows are the same, from the approved map, so only the feeling differs. Each look is one honest reading of what they told us, and quotes the sentence it comes from. Never the same screen in three colors.
2. **Different at first sight, before anything moves:** the layout, the navigation, the colors, the letters, the shape of cards and buttons, the chart, how progress is shown, the pictures. If somebody has to look for the difference, make them again.
3. **Different in how they move:** what happens when one job is done, and when the day is done (sections 4 and 6). It plays that by itself in a loop; opened large, they press it themselves.
4. **Around the level of this app** (section 1): one at it, one quieter, one louder. For a serious app that means two quiet ones and a warm one, never a cat for a court.
5. **One idea each,** drawn for them: a road that is the day, a wheel a cat has to run on. Nothing from the example is used again. A brand that exists keeps its colors and font in all three.
6. **They guess first.** We have a suggestion too, the look that fits their customers, but the page tells it only after they chose, with the reason. If it differs, their choice counts. Nothing on the page or in the chat gives it away before.
7. **With photographs or without:** settled before this page is made (`design-quality` → `look.md`). With them, all three show the same photographs, each on its own plate. Without them, drawings.
8. **Each in light and in dark,** with one button. In the dark a look keeps its character: a day becomes an evening, not a gray copy. Look for dark things on dark ground.
9. **Before showing it:** watch every look to the end of its day, open each one large and on a phone width, in light and in dark, press Escape, and look at it with "reduce motion" on.

They press *Copy my choice* and paste it into the chat. A mix is a good answer ("the second one, with the numbers from the first"): build it and show it once more. None of them: ask what felt wrong, and make new ones.

**The choice is the direction of the whole look.** Write the name, the level, the idea and what they'd change into `docs/discovery/brand.md`. The brand sheet is then made from it: its colors, font, corners, buttons and movement, with the idea under *Signature*. The page is a sketch: the app is built properly from the brand sheet, and there the big moment comes now and then, not every time. What comes often can be switched off, and the app is complete without it.

## Check

- Cover the logo and the name: do a button, a progress bar and an empty screen still say whose app it is?
- Every drawn thing, large: would somebody who works with it say it's right? Also halfway through its movement?
- Put the moving things next to each other: one idea, one hand? Which one would nobody miss? Take it out.
- Click everything on the main screen: did each click answer within a tenth of a second? Can you work faster than it moves? Now with the keyboard: did anything move?
- On a slow connection and on an ordinary phone: does anything block, jump or stutter?
- "Reduce motion" on: does everything still work and make sense?
