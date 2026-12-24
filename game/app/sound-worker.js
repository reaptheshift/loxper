// Loxper world: computes what takes longer than a frame should wait (engines, passing vehicles, animals, people far away) next
// to the game, so it never stutters. world-sound.js asks for it and does the same work itself when the browser has no workers.

import { makeSound } from "./sound-recipes.js";

addEventListener("message", ({ data: { key, what, args } }) => {
  const samples = makeSound(what, args);
  postMessage({ key, samples }, [samples.buffer]);
});
