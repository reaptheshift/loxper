# Changelog

What changed in each version of the Loxper game (`loxper-game`). The workflow has its own: `create-loxper`.

## 0.1.0 · 2026-12-29

**The first version of the game as a package of its own.** It used to be built into `create-loxper`.

- **`npx loxper-game` starts the game,** in the project you're in or with a sample one, and prints one link. `loxper game` does the same.
- **The world:** your project as an 8-bit map seen from above: make your character, walk with the arrow keys, talk to the crew. The plan appears as you write it (a yard per milestone, a lot per task), the big build fills in as tasks finish, and the crew stands where the work is. Three views: milestones, objectives, tasks.
- **The world is a game.** Every project builds one big thing, designed by the crew from your plan (`B` shows the blueprint; `/plan-project` draws it after setup when you follow builds in the game).
  - **Carry the pieces:** when a task is finished, pick its piece up with Space and set it in place, or haul many with the tractor and trailer. There's a motorbike too.
  - **Write to the crew** with `T`, with pictures and documents. **Talk** only reads; **Work** may change files. Each robot shows its model, and you can choose Claude Code, Codex or Cursor (not tested yet) for the conversation.
  - **A character from your photo,** drawn by one of your tools.
  - **One connected world** instead of a symmetrical map: nine places, each a whole town with streets, yards and houses that differ, and its own land round it. The river town, the desert bazaar, the mountain village, the night city, the foundry town, the port, the moon base, the underworld, where people live in caves, and one place nobody will tell you the way to.
  - **Every way is travelled in its own way:** the highway and the desert road, the mountain path, boats and the ferry, the night train, the ice cave, the mine lift, and the rocket from the night city, with the Earth getting smaller below you. The scenery changes on the way. `M` shows the map, and `Z` brings it nearer.
  - **Day and night.** A day takes 24 minutes, and the dial at the bottom left shows which day it is, what time, and how long until dark or light. In the evening windows light up one by one and people walk home to sleep; you can knock on their doors. At night only a few are out, with 24 kinds of night animals, night buses and headlights, an aurora in the mountains, a lighthouse that turns and lanterns in the bazaar. Every place does it in its own way, with its own sounds, and the map shows where it's dark now.
  - **Vehicles for each place:** 19 to find and ride, from the dune buggy and the dog sled to the hover car, the moon rover and a giant beetle. On the moon you hop.
  - **Animals:** 74 species, only where they'd really live, each awake at its own hours. A few come only every few nights.
  - **Places to find:** farms, woods, graveyards, pyramids and tombs, a frozen lake, a night stadium, a crashed ship. Nothing to win there yet.
  - **Building sites in the night city:** help put up a monument, one load at a time or eight on the trailer. When it stands, the next one begins.
  - **People live in the city:** up to 380 of them walk the streets, talk to each other, jump out of the way of your bike and cheer when a piece goes in. They fit the place: coats and fur hats in the snow, robes in the desert, glowing jackets in the neon city, spacesuits on the moon, each with their own jobs, stories and a voice that's a little different. Your own character dresses for the place too (the menu has a switch). Walk up to anyone and press Space. With [Ollama](https://ollama.com) and a small model on your computer you can also say your own words to them (turn on **Free talk** in the menu); nothing leaves your computer.
  - **You choose where your project is built.** The game asks before your first walk in, and shows which places your other projects took. You can move for good later. When you visit another place your build stays at home, and so does everything you left there; `P` asks where to from anywhere.
  - **Sveta shows you how to play** on your first visit: about two minutes, one thing at a time, and each ends when you've done it. With no finished task yet you practise with something. `H` hides him and brings him back.
  - **Your collection** (`C`): every build you've finished, across all your projects, as a picture on the wall, with who built it and on which models. Unfinished projects hang there as blueprints. It stays when a project is deleted, and you can save any picture as a file. Kept on your computer in `~/.loxper/builds/`; the Demo adds nothing.
  - **Footsteps and engines:** nine different steps for every kind of ground, in time with your feet, and an engine of its own for every vehicle, with gears, throttle and slowing down.
  - **Full screen:** the city fills a window of any shape, `F` switches full screen, and the game opens with its own title. Following the work is `G` now.
  - **Sound:** steps, engines, pieces, a voice for each robot and the air of each environment, with their own volumes in the menu. `N` turns it all off. Songs you put in `~/.loxper/music/` play by place, calm or busy like the crew.
  - **Open the link as it's printed, with its `#k=…` part:** that's your key. Without it you can look around, but nothing is saved and the crew doesn't answer.
