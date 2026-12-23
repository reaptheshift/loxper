// Loxper world: the townspeople on the screen: drawn, heard, spoken to. How they live is townsfolk.js, what they say is
// folk-voice.js; this joins both to the page. When the owner has switched it on and Ollama runs on this computer, a
// person can also answer freely (game-folk.mjs); whatever goes wrong there, a written line answers.

import * as art from "./world-art.js";
import { paintCharacter } from "./player-art.js";
import { cheer, createTown, findPerson, hold, liftOf, lineSeconds, poseOf, release, stepTown } from "./townsfolk.js";
import { paintHeld } from "./folk-wear.js";
import { answer, callOut, exchange, factLines, farewell, topicLabel } from "./folk-voice.js";
import { folkVoice } from "./sound-recipes.js";

const HEARD = 150; // px: a conversation closer than this can be read, one further away is only seen
const READ = 2; // conversations written out at once
const NEAR = 24; // px: close enough to speak to
const SHOUT = 1.9; // seconds
const COLOR = "#8fc7e8";

// hooks: { player() moving() vehicle() facts() sound api toast(text, tone) reduced() still() demo() }
export function createFolk(hooks, { on = false } = {}) {
  let town = null;
  let shouts = []; // { person, text, born }
  let nextHello = 6;
  let talking = null; // { person, history, asked }
  const model = { on, name: null, gb: 0, reason: null };

  const facts = () => hooks.facts();
  const distance = (p) => (hooks.player() ? Math.hypot(p.x - hooks.player().x, p.y - hooks.player().y) : Infinity);

  function settle(world, count = null) {
    talking = null;
    shouts = [];
    town = count === 0 ? null : createTown(world, { count, voice: (a, b) => exchange(a, b, facts()) });
    return town;
  }

  function shout(person, text, loud = 0.8) {
    shouts = [...shouts.filter((s) => s.person !== person), { person, text, born: town.t }].slice(-4);
    hooks.sound.talk(folkVoice(person.seed), text, { at: person, loud });
  }

  function step(dt) {
    if (!town) return;
    const player = hooks.player();
    for (const event of stepTown(town, dt, { player, vehicle: hooks.vehicle(), still: hooks.reduced() })) {
      if (event.type === "say" && distance(event.person) < HEARD) hooks.sound.talk(folkVoice(event.person.seed), event.text, { at: event.person, loud: 0.5 });
      if (event.type === "jump") {
        if (talking?.person === event.person) talking = null;
        if (!shouts.some((s) => town.t - s.born < 0.8)) shout(event.person, callOut("jump", facts()));
      }
    }
    shouts = shouts.filter((s) => town.t - s.born < SHOUT);
    // now and then someone says hello as the owner walks by
    if (town.t > nextHello && hooks.moving() && !hooks.vehicle() && !hooks.still()) {
      const person = town.people.find((p) => !p.chat && !p.held && distance(p) < 34 && !(town.t - (p.greeted ?? -999) < 120));
      if (person) {
        person.greeted = town.t;
        nextHello = town.t + 9 + Math.random() * 14;
        shout(person, callOut("hello", facts()));
      }
    }
  }

  // ---------------------------------------------------------------- on the screen

  function drawables(near) {
    const out = [];
    for (const p of town?.people ?? []) {
      const [x, y] = [Math.round(p.x) - 12, Math.round(p.y) - 32];
      if (!near({ x, y, w: 24, h: 34 })) continue;
      const look = poseOf(town, p, { still: hooks.reduced() });
      const shadow = (s, sy) => s.rect(7, sy, 10, 2, art.withAlpha(art.OUTLINE, 0.35));
      // who floats leaves the shadow on the ground
      const floats = Boolean(town.manners.float);
      if (floats) out.push({ key: "folk-shadow", x, y: y + 30, w: 24, h: 4, sortY: p.y - 0.1, layer: 1, paint: (s) => shadow(s, 1) });
      out.push({ key: `folk:${p.look}:${look.pose}:${look.dir}:${look.step}`, x, y: y - liftOf(town, p, { still: hooks.reduced() }), w: 24, h: 34, sortY: p.y, layer: 1, paint: (s) => {
        if (!floats) shadow(s, 31);
        paintCharacter(s, p.character, look, 4, 8);
        paintHeld(s, p.holds, look, 4, 8);
      } });
    }
    return out;
  }

  // Names of whoever stands close, and what is said: the nearest conversations in words, the others as three dots.
  function overlays(s, { x, y, w, h }) {
    if (!town) return;
    const seen = (p) => p.x > x - 10 && p.x < x + w + 10 && p.y > y && p.y < y + h + 30;
    if (town.manners.breath && !hooks.reduced()) for (const p of town.people) if (seen(p)) paintBreath(s, p, town.t);
    const said = town.chats.filter((c) => c.says && town.t - c.says.born < lineSeconds(c.says.text) - 0.15).map((c) => ({ person: c.says.id === c.a.id ? c.a : c.b, text: c.says.text })).filter((c) => seen(c.person));
    said.sort((a, b) => distance(a.person) - distance(b.person));
    const nearest = town.people.filter((p) => seen(p) && distance(p) < NEAR + 8).sort((a, b) => distance(a) - distance(b))[0];
    if (nearest && !said.some((c) => c.person === nearest) && !shouts.some((c) => c.person === nearest)) art.paintTag(s, Math.round(nearest.x), Math.round(nearest.y) - 34, nearest.name.toUpperCase(), COLOR);
    const within = { x: x + 4, y: y + 24, w: w - 8 };
    said.forEach(({ person, text }, i) => {
      if (shouts.some((c) => c.person === person)) return;
      if (i < READ && distance(person) < HEARD) art.paintBubble(s, Math.round(person.x), Math.round(person.y) - 25, text, COLOR, { within, maxWidth: 130 });
      else paintDots(s, Math.round(person.x), Math.round(person.y) - 35, town.t);
    });
    for (const { person, text } of shouts) if (seen(person)) art.paintBubble(s, Math.round(person.x), Math.round(person.y) - 25, text, "#fff1a8", { within, maxWidth: 130 });
  }

  // A little cloud in the cold, every few seconds, in front of the mouth.
  function paintBreath(s, p, t) {
    const age = (t + (p.seed % 37) / 10) % 3.7;
    if (age > 1.1 || p.dir === "up" || p.state === "cheer" || p.state === "hop") return;
    const out = Math.floor(age * 5);
    const bx = Math.round(p.x) + (p.dir === "left" ? -8 - out : 5 + out);
    const by = Math.round(p.y) - 15 - Math.floor(age * 3);
    const size = age < 0.25 ? 2 : 3;
    // white with a blue edge, or it wouldn't show against the snow
    const fade = 1 - age / 1.25;
    s.rect(bx, by + 1, size + 2, size, art.withAlpha("#5f8cb0", 0.6 * fade));
    s.rect(bx + 1, by, size, size + 1, art.withAlpha("#ffffff", 0.95 * fade));
  }

  function paintDots(s, x, y, t) {
    art.box(s, x - 7, y, 15, 8, "#fff6e4");
    for (let i = 0; i < 3; i += 1) s.rect(x - 4 + i * 4, y + 3 - (!hooks.reduced() && Math.floor(t * 4) % 4 === i ? 1 : 0), 2, 2, "#6b7079");
  }

  // ---------------------------------------------------------------- talking

  // Who can be spoken to from (px, py).
  function near(px, py, consider) {
    for (const p of town?.people ?? []) {
      if (p.state === "hop") continue;
      const d = Math.hypot(p.x - px, p.y - 8 - py) - 4;
      if (d < NEAR) consider({ type: "folk", id: p.id, name: p.name, job: p.job }, d + 3);
    }
  }

  // What the dialogue box shows. target: { type: "folk", id, topic }.
  function talk(target) {
    const person = hold(town, target.id, hooks.player());
    if (!person) return null;
    if (talking?.person !== person) talking = { person, history: [], asked: new Set() };
    if (target.topic) talking.asked.add(target.topic);
    const { lines, topics } = answer(person, target.topic ?? null, facts());
    if (target.topic === "news" && hooks.demo()) lines.push("Mind you, this is the demo. Nobody is really working.");
    const options = topics.filter((topic) => !talking.asked.has(topic)).slice(0, 3).map((topic) => ({ label: topicLabel(topic, facts()), next: topic }));
    if (model.on && model.name) options.push({ label: "Say something yourself", action: "say" });
    return { speaker: `${person.name}, ${person.job}`, color: COLOR, robot: null, portrait: null, thing: null, lines, options: [...options, { label: "Bye", action: "bye" }] };
  }

  function speak(sentence, options) {
    if (talking) hooks.sound.talk(folkVoice(talking.person.seed), sentence, options);
  }

  function close(sayBye) {
    if (!talking) return;
    const { person } = talking;
    talking = null;
    release(town, person.id);
    if (sayBye) shout(person, farewell(person, facts()));
  }

  // The owner's own words. Always answers: with the model, or with what this person would say anyway.
  async function reply(text) {
    const turn = talking;
    if (!turn) return null;
    const { person, history } = turn;
    const result = await hooks.api.folkTalk({ text, person: { name: person.name, job: person.job, nature: person.nature, about: person.about }, facts: factLines(facts()), owner: facts().owner, history: history.slice(-6) }).catch((error) => ({ line: null, why: "off", reason: error?.message }));
    let line = result?.line;
    if (!line) {
      line = answer(person, "crew", facts()).lines[0];
      if (result?.why === "off") {
        Object.assign(model, { name: null, reason: result.reason || "The small model stopped answering." });
        hooks.toast(`${model.reason} Written answers again.`, "warn");
      }
    } else history.push({ from: "you", text }, { from: "them", text: line });
    return talking === turn ? line : null;
  }

  // Is there a small model on this computer?
  async function look() {
    const found = await hooks.api.folk().catch(() => null);
    Object.assign(model, { name: found?.model?.name ?? null, gb: found?.model?.gb ?? 0, reason: found ? found.reason : "The server didn't answer." });
    return model;
  }

  return {
    settle,
    step,
    drawables,
    overlays,
    near,
    talk,
    speak,
    close,
    reply,
    look,
    model,
    person: (id) => findPerson(town, id),
    // A piece went in: whoever sees it cheers.
    cheer(at) {
      if (!town || hooks.reduced()) return;
      const seen = cheer(town, at);
      for (const p of seen.sort((a, b) => distance(a) - distance(b)).slice(0, 2)) shout(p, callOut("cheer", facts()), 0.6);
    },
    status() {
      if (!model.on) return "They say written lines, with what's true in your project.";
      if (model.name) return `When you talk to someone, ${model.name} (${model.gb} GB) answers. It runs on this computer, in Ollama: nothing leaves it.`;
      return `${model.reason ?? "Looking for a small model…"} Until then they say written lines.`;
    },
    town: () => town,
  };
}
