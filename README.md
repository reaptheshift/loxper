# Loxper

Spec-driven agentic development in Claude Code, by a crew of five robots: Sveta plans it with you, Rade builds, Toma checks, Vida tries to break it, Spasa mends.

<img src="workflow/assets/loxper.png" alt="Loxper in 8-bit: the crew at work on a half-built machine" width="100%">

Two parts, each a package of its own:

| | What it is | Start | |
|---|---|---|---|
| **[workflow/](workflow/README.md)** | Sets a project up with the agents, commands, rules and templates, from the first conversation to a checked build | `npx create-loxper@latest` | [Changelog](workflow/CHANGELOG.md) |
| **[game/](game/README.md)** | Your project as an 8-bit city, with the crew at work in it and one big thing you build piece by piece | `npx create-loxper game` | [Changelog](game/CHANGELOG.md) |

**The workflow works without the game.** At setup you choose how to follow a build, in the terminal or in the game, and you can switch any time.

## Work on Loxper itself

```sh
pnpm install
pnpm test        # both parts
pnpm game        # the game, from this folder
```

[CLAUDE.md](CLAUDE.md) says how the two parts fit together. By [Miksadev](https://github.com/reaptheshift), MIT.
