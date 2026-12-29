# Loxper

Spec-driven agentic development in Claude Code, by a crew of six robots: Sveta plans it with you, Bojan draws every screen, Rade builds, Toma checks, Vida tries to break it, Spasa mends.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="workflow/assets/loxper.png">
  <img src="workflow/assets/loxper.webp" alt="Loxper: a steam locomotive is put together piece by piece in a neon city, one piece for every finished task. The town cheers, trips go by train, rocket and boat to other worlds, and Loxper Studio shows every screen of an app while its color changes" width="100%">
</picture>

Three parts, each a package of its own:

| | What it is | Start | |
|---|---|---|---|
| **[workflow/](workflow/README.md)** | Sets a project up with the agents, commands, rules and templates, from the first conversation to a checked build | `npx create-loxper@latest` | [Changelog](workflow/CHANGELOG.md) |
| **[game/](game/README.md)** | Your project as an 8-bit city, with the crew at work in it and one big thing you build piece by piece | `npx create-loxper game` | [Changelog](game/CHANGELOG.md) |
| **[studio/](studio/README.md)** | Your whole app before it's built: every screen, one look, and a style guide your agents follow | `loxper-studio` | [Changelog](studio/CHANGELOG.md) |

**The workflow works without the other two.** At setup you choose how to follow a build, in the terminal or in the game, and you can switch any time.

## Work on Loxper itself

```sh
pnpm install
pnpm test        # all three parts
pnpm game        # the game, from this folder
pnpm studio      # Studio, with its sample app
```

[CLAUDE.md](CLAUDE.md) says how the parts fit together. By [Miksadev](https://github.com/reaptheshift), MIT.
