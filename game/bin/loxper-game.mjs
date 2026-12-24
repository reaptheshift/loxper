#!/usr/bin/env node
// The `loxper-game` command: the game itself, or its blueprint tool. Everything it does is in app/.
if (process.argv[2] === "blueprint") {
  process.argv.splice(2, 1);
  await import("../app/blueprint.mjs");
} else {
  const { fail, main } = await import("../app/server.mjs");
  await main().catch(fail);
}
