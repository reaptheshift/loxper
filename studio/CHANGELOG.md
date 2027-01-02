# Changelog

What changed in each version of `loxper-studio`.

## 0.2.3 · 2027-01-02

- **Up to three Bojans at once.** Open another conversation next to the first and ask for something else: each has a Bojan of its own, in his own color, and they work at the same time. A wish that waits can be given to another one with a press. You see each of them on the screen he's changing, with what he's doing.
- **Nobody spoils anybody's work.** Every change is made in a copy and comes to the board only when it's finished and everything still opens. Two changes on one screen are put together, and each can be undone alone.
- **One Studio for an app.** Starting it a second time gives you the link of the one that's open. Before, the second one took the agent away from the first, and nothing on that page got an answer anymore.
- **Large apps are much faster.** With 141 screens, a new color or space is on all of them in 1.4 seconds instead of 51, and all of them are on the board in 6 instead of 19. No screen loads again for it, so what you opened or typed stays.
- **The board doesn't flicker or stay empty, however many screens there are.** From a distance it shows a picture of every screen, and the real one comes in when you get closer, point at something or ask for a change. With 137 screens everything is there in half a second instead of four and a half, and moving over the board never shows an empty place. Studio takes the pictures by itself, with the Chrome, Edge or Chromium that's already on your computer. They stay on it, and without one of these the board works as before.
- **You see every screen that's being changed,** also when you asked for it in the terminal and not in Studio, and also on a screen you've opened.
- **Fixed:** a page with a list as tall as the window grew by itself on the board. Window units (`100vh`) now mean one window there, as in the real app. And on some screens the gray shapes of loading disappeared too early.
- For agents: `wait` gives every request a `desk`, and is started again right away. An agent that doesn't know about desks works as before, one request at a time.

## 0.2.2 · 2026-12-29

- **You see what's still to come.** A screen that isn't drawn yet stands on the board in gray, in your app's own colors and with its real bars, and comes up by itself when it's drawn. A screen that's being changed turns gray until the change is in. The planning page shows which screens are drawn, and nothing can be confirmed before they all are.
- **Nothing flickers while your agent works.** Every saved file made all screens blink, and the screen you were using went blank. Now only what really changed loads again, over the old picture, and what you typed in another screen stays.
- **The board stands still when it opens.** The arrows moved for seconds in a large app. Now they're drawn once and remembered.
- **Fixed:** the whole page started again when a screen used a new part or got a new arrow, and planning drew its left side again at every saved file.

## 0.2.1 · 2026-12-29

- **Ask AI, on every screen of planning.** Ask about a question, the plan or a milestone and get the answer right there in seconds, also while your agent is busy. It knows your answers, looks things up on the web (is this internet address free?), and can't change anything. When you decide something, one press passes it on. It runs Claude Code on your computer, with your own plan.
- **Talk to Bojan.** He answers by himself now, on the design's page and while he's still drawing, without "Listen to the Studio". A question gets an answer. A change gets his word on how he'll do it, and goes into his queue.
- **Approve the plan with a button,** and the tasks too.
- **You see that Bojan has started,** how far he is and which screens are on his list. The design opens when it's finished, and if you're already looking at it, it says that he's still drawing.
- **Confirm says what it did,** and while something is being changed the button says that instead of doing nothing.
- **Fixed:** no space between a checkbox, a radio button or a switch and its words. The colors for one part of a button or a card were shrunk to tiny dots. The chosen part stays marked in the list. Something asked on the design's page didn't reach an agent that listened only to the questions.
- **Bojan has his colors** next to your app too.
- **Speaking works at once when the model is already on your computer.** Studio first looks whether another app for speaking keeps Whisper Large V3 Turbo here (SpeakType, Handy, VoiceInk, MacWhisper, superwhisper), and uses it where it is. Nothing is downloaded or copied.
- **When a download is needed, it says where it goes:** `~/.loxper/voice`, once for all your projects. `LOXPER_VOICE=<folder>` puts it somewhere else.

## 0.2.0 · 2026-12-29

**Planning's questions, answered with a tap.** One question on a screen, in the browser, instead of typing `1: a` in a chat.

- **Tap an answer,** or press its letter, and go on when you're ready. Nothing fits? Something else, in your own words.
- **All questions on one page:** what isn't answered yet comes first, each with what we recommend and why. Read through them, take one, or take them all.
- **Five steps, one after the other:** your idea, how it works, the plan, the design, the build. You always see where you are, and a finished step opens again with a press.
- **A board beside you shows only what the step is about:** your answers on the four papers the plan is written from, then the plan itself in plain words, the design, and the milestones with their tasks. What's new comes up as soon as your agent has written it.
- **Something's wrong?** Say it right there, about an answer, a document or a milestone, and your agent corrects it.
- **Needed from you** is a list of its own: accounts, keys and decisions only you can take care of, with the service's real icon. Every step says what you see when it worked. Press "I did it, check it" and a separate agent goes through the steps, and shows which are done and what's still missing.
- **The build as a map:** every milestone, what comes after what, and what's built at the same time. Press one and its tasks open as a table: what each says, what it builds on, and where it is.
- **Start the build with one button.** It works once your plan has your yes and everything needed from you is checked. Claude Code then builds in a session of its own, in auto mode, which goes on when you close the page. Open it in your terminal any time, or start it in VS Code. The page says when it waits for you.
- **The board stands in a small living city,** another place for every step, with the crew at work. Pause stops everything that moves.
- `loxper-studio plan` opens it any time, with a way to the design, and to the game when your project has it.
- **What does this mean?** explains every question in plain words, and you can ask Sveta more about it right there.
- **Speak instead of typing,** in your own language, everywhere there's a place to type: your answers, what you tell Bojan, a note that isn't quite right, and your own rules in the style guide. Whisper Large V3 Turbo writes it down on your computer, and nothing you say leaves it. It needs one download, 574 MB, and asks first.
- Your answers are kept after every tap, and saved word for word into your project. The page speaks English and Serbian.
- **Seven sizes instead of three:** 1920, 1440, 1240, 991, 768, 486 and 360 px, in one menu with their icons, or all of them side by side. `check` and `pictures` know the same seven.
- **Letters and spaces grow with the window,** from the smallest phone to a desktop, instead of jumping at one width. The browser's zoom works as before.
- **The design moves into your app by itself.** `loxper-studio move` puts the confirmed screens into a Next.js project, with their parts, drawings, letters and words, in seconds. No agent draws them a second time.
- **And it stays what you said yes to.** `loxper-studio compare` opens every screen here and in your app, on all seven sizes, and names every pixel and every word that isn't the same.
- **The parts pass the build's own check** on all seven sizes: every button answers a press, everything can be reached with a thumb, and nothing sticks out.
- **Fixed:** a few of the ways a part is drawn got lost at Confirm, when one rule was for two of them.
- For agents: `loxper-studio ask`, and `loxper-studio ask format` for how a round is written.

## 0.1.0 · 2026-12-29

**The first version.** Your whole app before it's built: every screen next to each other, usable, on a computer, a tablet and a phone.

- One look for all screens: colors, letters, corners, and how each part is drawn, in light and dark.
- A style guide with every part. Confirming it writes the finished parts, the styles, and the rule your agents follow.
- Point at anything and say what you want. Your agent changes it while you watch, and every change can be undone.
- **Notes on the screens,** like in Figma. Point at a part and keep your words there. Your designer leaves notes too, wherever something was assumed, and you say yes or what it should be. All of them go into the plan.
- **Your agent sees what it draws:** pictures of every screen, and a check that opens each one on a computer and a phone and presses every link. It uses the browser you already have.
- Works with your own design as well: your screens, on every size, and a style guide taken from them.
- How it loads: gray shapes exactly where the content will be, and a slow connection to try it on.
- Emails as they arrive, next to the screens.
- A sample to try it on: Stalls, a box office for small cinemas.
