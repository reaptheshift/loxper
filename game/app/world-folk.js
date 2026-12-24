// Loxper world: the townspeople on the screen: drawn, heard, spoken to. How they live is townsfolk.js, what they say is
// folk-voice.js; this joins both to the page. When the owner has switched it on and Ollama runs on this computer, a
// person can also answer freely (game-folk.mjs); whatever goes wrong there, a written line answers.

import * as art from "./world-art.js";
import { paintCharacter } from "./player-art.js";
import { cheer, createTown, doorNear, fadeOf, findPerson, hold, knock, liftOf, lineSeconds, poseOf, release, stepTown } from "./townsfolk.js";
import { behindDoor } from "./folk-day.js";
import { HELD_LIGHT, ROD, forBed, forNightShift, glowsOf, paintHeld, paintHeldLight, paintRod } from "./folk-wear.js";
import { shining } from "./city-lights.js";
import { answer, callOut, exchange, factLines, farewell, landOf, topicLabel, whoIs } from "./folk-voice.js";
import { folkVoice } from "./sound-recipes.js";

const HEARD = 150; // px: a conversation closer than this can be read, one further away is only seen
const READ = 2; // conversations written out at once
const NEAR = 24; // px: close enough to speak to
const SHOUT = 1.9; // seconds
const COLOR = "#8fc7e8";
const LAMPS = 9; // lanterns, torches and headlamps that light the ground at once: the nearest ones
const BED = new Set(["night", "siesta", "shift"]); // woken up, and not just called to the door
const DOOR = { night: "A door, everybody is asleep", siesta: "A door, everybody is asleep", shift: "A door, somebody sleeps by day", home: "A door, somebody is at home", office: "A door, people are working" };

// Everyone sounds like who they are: a woman or a man, a child, somebody old, somebody from here.
const voiceOf = ({ seed, woman, years, age, biome, job, nature }) => folkVoice({ seed, woman, age: years ?? age, biome, job, nature });

// hooks: { player() moving() vehicle() traffic() facts() sound api toast(text, tone) reduced() still() demo() }
export function createFolk(hooks, { on = false } = {}) {
  let town = null;
  let land = null; // what they know about the world around them
  let shouts = []; // { person, text, born }
  let nextHello = 6;
  let talking = null; // { person, history, asked, door: the one the owner knocked at }
  let world = null;
  const model = { on, name: null, gb: 0, reason: null };

  const facts = () => ({ ...hooks.facts(), land, time: world?.time ?? null });
  const distance = (p) => (hooks.player() ? Math.hypot(p.x - hooks.player().x, p.y - hooks.player().y) : Infinity);

  function settle(next, count = null) {
    world = next;
    talking = null;
    shouts = [];
    land = landOf(world);
    town = count === 0 ? null : createTown(world, { count, voice: (a, b) => exchange(a, b, facts()) });
    return town;
  }

  function shout(person, text, loud = 0.8) {
    shouts = [...shouts.filter((s) => s.person !== person), { person, text, born: town.t }].slice(-4);
    hooks.sound.talk(voiceOf(person), text, { at: person, loud });
  }

  function step(dt) {
    if (!town) return;
    const player = hooks.player();
    for (const event of stepTown(town, dt, { player, vehicle: hooks.vehicle(), traffic: hooks.traffic?.() ?? null, still: hooks.reduced(), time: world.time })) {
      if (event.type === "say" && distance(event.person) < HEARD) hooks.sound.talk(voiceOf(event.person), event.text, { at: event.person, loud: 0.5 });
      if (event.type === "jump") {
        if (talking?.person === event.person) talking = null;
        if (!shouts.some((s) => town.t - s.born < 0.8)) shout(event.person, callOut("jump", facts(), Math.random(), event.person));
      }
    }
    shouts = shouts.filter((s) => town.t - s.born < SHOUT);
    // now and then someone says hello as the owner walks by
    if (town.t > nextHello && hooks.moving() && !hooks.vehicle() && !hooks.still()) {
      const person = town.people.find((p) => !p.chat && !p.held && distance(p) < 34 && !(town.t - (p.greeted ?? -999) < 120));
      if (person) {
        person.greeted = town.t;
        nextHello = town.t + 9 + Math.random() * 14;
        shout(person, callOut("hello", facts(), Math.random(), person));
      }
    }
  }

  // ---------------------------------------------------------------- on the screen

  // Where somebody is drawn: on the bench and not in front of it, and off the ground where they float.
  const seen = (p) => ({ x: Math.round(p.x) + (p.seat?.x ?? 0), y: Math.round(p.y) + (p.seat?.y ?? 0) - liftOf(town, p, { still: hooks.reduced() }) });
  const TOP = (p) => (p.age === "child" ? 30 : 34); // px from the feet to above the head

  // How they look right now: whoever was got out of bed looks like it, and the foundry's night shift has lamps on.
  const abed = (p) => BED.has(p.woken) || p.what === "asleep";
  const lampOn = (p) => p.biome === "rust" && p.what === "work" && (world?.time?.dark ?? 0) > 0.6;
  const looks = (p) => (abed(p) ? forBed(p.character, p.seed) : lampOn(p) ? forNightShift(p.character) : p.character);
  const nameOf = (p) => (p.what === "shade" ? `${p.name}'s shadow` : p.name);
  // And what they carry: a lantern in the dark, every third one; a mug in front of the pub.
  const LIT = new Set(["neon", "orbit"]); // where there's light enough, or a suit in the way
  function carried(p, dark) {
    if (abed(p) || p.what === "shade") return null;
    if (dark > 0.6 && !p.night && p.age !== "child" && !LIT.has(p.biome) && p.seed % 3 === 0 && looks(p).hat.style !== "headlamp") return "lantern";
    return p.what === "pub" && p.state !== "walk" && p.seed % 4 ? "mug" : p.holds;
  }

  // A shadow that has stood up: dark, with a thin light around it and two lit eyes. glow: only what shines of it.
  function paintShade(s, p, look, x, glow = false) {
    // the eyes are where two of them with different eyes differ
    const [body, other] = ["#101010", "#f0f0f0"].map((eyes) => {
      const g = art.gridSurface(s.w, s.h);
      paintCharacter(g, { ...p.character, eyes }, look, x, 8);
      return g.data;
    });
    const there = (px, y) => px >= 0 && px < s.w && y >= 0 && y < s.h && body[y * s.w + px] >>> 24 > 200;
    for (let y = 0; y < s.h; y += 1) for (let px = 0; px < s.w; px += 1) {
      if (!there(px, y)) continue;
      const eye = body[y * s.w + px] !== other[y * s.w + px];
      const edge = !there(px - 1, y) || !there(px + 1, y) || !there(px, y - 1) || !there(px, y + 1);
      if (eye || edge || !glow) s.px(px, y, eye ? "#f4eeff" : edge ? "#c4b2fa" : (px + y * 2) % 7 === 0 ? "#4a3d78" : "#33295a");
    }
  }

  function drawables(near) {
    const out = [];
    const dark = world?.time?.dark ?? 0;
    const lamps = [];
    const still = hooks.reduced();
    const floats = Boolean(town?.manners.float || town?.manners.hover);
    for (const p of town?.people ?? []) {
      if (!near({ x: p.x - 34, y: p.y - 40, w: 68, h: 64 })) continue;
      const look = poseOf(town, p, { still });
      const at = seen(p);
      const { tool } = look;
      const shade = p.what === "shade";
      const who = looks(p);
      const holds = tool ?? carried(p, dark);
      const alpha = Math.round(fadeOf(town, p) * 4) / 4;
      if (alpha === 0) continue;
      const side = tool && tool !== "rod" ? 12 : 4; // a broom needs more room than a letter
      const shadow = (s, x, y) => s.rect(x + (p.age === "child" ? 4 : 3), y, p.age === "child" ? 8 : 10, 2, art.withAlpha(art.OUTLINE, 0.35));
      // who floats leaves the shadow on the ground
      if (floats && !p.seat && !shade) out.push({ key: `folk-shadow:${p.age === "child"}`, x: Math.round(p.x) - 12, y: Math.round(p.y) - 2, w: 24, h: 4, sortY: p.y - 0.1, layer: 1, paint: (s) => shadow(s, 4, 1) });
      const child = p.age === "child";
      const d = { key: `folk:${p.look}:${look.pose}:${look.dir}:${look.step}:${shade ? "shade" : `${tool ?? (holds === p.holds ? "" : holds)}${who === p.character ? "" : abed(p) ? ":bed" : ":lamp"}`}`, x: at.x - 8 - side, y: at.y - 32, w: 16 + side * 2, h: 34, sortY: p.y, layer: 1, ...(alpha < 1 && { alpha }), paint: (s) => {
        if (shade) return paintShade(s, p, look, side);
        if (!floats && !p.seat) shadow(s, side, 31);
        paintCharacter(s, who, look, side, 8);
        if (tool !== "rod") paintHeld(s, holds, { ...look, child }, side, 8);
      } };
      if (dark > 0) light(d, p, { who, look, holds: look.pose === "stand" || look.pose === "walk" ? holds : null, shade, side, child }, lamps);
      out.push(d);
      if (tool === "rod") {
        const beat = still ? 0 : Math.floor((town.t + (p.seed % 17)) * 1.6);
        const cast = { dir: p.dir, bite: beat % 23 === 0, dip: beat % 23 === 0 ? 2 : beat % 4 === 1 ? 1 : 0 };
        out.push({ key: `folk-rod:${cast.dir}:${cast.bite}:${cast.dip}`, x: at.x - ROD.w, y: at.y - ROD.up, w: ROD.w * 2, h: ROD.up + ROD.down, sortY: p.y + (p.dir === "up" ? -0.1 : 0.1), layer: 1, paint: (s) => paintRod(s, cast, ROD.w, ROD.up) });
      }
    }
    // a pool on the ground only for the nearest: a crowd of them would be one big stain of light
    lamps.sort((a, b) => a.far - b.far);
    for (const { d, pool } of lamps.slice(0, LAMPS)) d.light = [pool];
    for (const fire of town?.fires ?? []) {
      if (!near({ x: fire.x - 8, y: fire.y - 30, w: 16, h: 30 })) continue;
      const step = still ? 0 : Math.floor(town.t * 7 + fire.x) % 4;
      out.push({ key: `folk-fire:${step}`, x: Math.round(fire.x) - 8, y: Math.round(fire.y) - 29, w: 16, h: 20, sortY: fire.y + 0.1, layer: 1, paint: (s) => paintFire(s, step), ...(dark > 0 && { glow: { key: `folk-fire:${step}`, paint: (s) => paintFire(s, step) }, light: [{ x: fire.x, y: fire.y, r: 46 + (step % 2), color: "#ff9a4a", power: 0.8 }] }) });
    }
    return out;
  }

  // What shines of somebody in the dark: the lantern's glass, the lamp on the head, the strips on a jacket.
  function light(d, p, { who, look, holds, shade, side, child }, lamps) {
    const held = HELD_LIGHT[holds] ?? null;
    const worn = shade ? null : glowsOf(who);
    if (!held && !worn && !shade) return;
    d.glow = { key: d.key, paint: (s) => {
      if (shade) return paintShade(s, p, look, side, true);
      const lit = worn && shining(s.w, s.h, (g) => paintCharacter(g, who, look, side, 8), p.biome, { colors: worn, reach: 34 });
      if (lit) s.data.set(lit.data);
      if (held) paintHeldLight(s, holds, { ...look, child }, side, 8);
    } };
    const lamp = held?.pool ?? (who.hat.style === "headlamp" ? { r: 30, color: "#fff0c0", power: 0.65 } : null);
    if (!lamp) return;
    // a headlamp lights what they look at
    const [dx, dy] = held ? [p.dir === "left" ? -4 : 4, 0] : { left: [-16, 2], right: [16, 2], up: [0, -10], down: [0, 10] }[p.dir];
    lamps.push({ d, far: distance(p), pool: { x: Math.round(p.x) + dx, y: Math.round(p.y) + dy, ...lamp } });
  }

  // The flames over a barrel, 16×20: the barrel's rim is at the bottom.
  function paintFire(s, step) {
    const tongues = [[8, 11, 6, 9], [7, 12, 7, 8], [9, 10, 5, 10], [6, 11, 8, 9]][step];
    [["#c9402a", 0], ["#ff8a2e", 1], ["#ffd24a", 3], ["#fff6d0", 6]].forEach(([color, less]) => {
      [4, 6, 8, 10].forEach((x, k) => {
        const high = tongues[k] - less * 1.5;
        if (high > 1) s.rect(x, Math.round(18 - high), 2, Math.round(high), color);
      });
    });
    s.rect(3, 17, 10, 2, "#3a2a2e");
    s.rect(5, 17, 6, 1, "#ff8a2e");
    s.rect([5, 11, 8, 4][step], [4, 7, 2, 6][step], 1, 1, "#ffb84a"); // a spark
  }

  // Names of whoever stands close, and what is said: the nearest conversations in words, the others as three dots.
  function overlays(s, { x, y, w, h }) {
    if (!town) return;
    const shown = (p) => p.x > x - 10 && p.x < x + w + 10 && p.y > y && p.y < y + h + 30;
    if (town.manners.breath && !hooks.reduced()) for (const p of town.people) if (shown(p)) paintBreath(s, p, town.t);
    const said = town.chats.filter((c) => c.says && town.t - c.says.born < lineSeconds(c.says.text) - 0.15).map((c) => ({ person: c.says.id === c.a.id ? c.a : c.b, text: c.says.text })).filter((c) => shown(c.person));
    said.sort((a, b) => distance(a.person) - distance(b.person));
    const nearest = town.people.filter((p) => shown(p) && distance(p) < NEAR + 8).sort((a, b) => distance(a) - distance(b))[0];
    if (nearest && !said.some((c) => c.person === nearest) && !shouts.some((c) => c.person === nearest)) art.paintTag(s, seen(nearest).x, seen(nearest).y - TOP(nearest), nameOf(nearest).toUpperCase(), COLOR);
    const within = { x: x + 4, y: y + 24, w: w - 8 };
    said.forEach(({ person, text }, i) => {
      if (shouts.some((c) => c.person === person)) return;
      if (i < READ && distance(person) < HEARD) art.paintBubble(s, seen(person).x, seen(person).y - TOP(person) + 9, text, COLOR, { within, maxWidth: 130 });
      else paintDots(s, seen(person).x, seen(person).y - TOP(person) - 1, town.t);
    });
    for (const { person, text } of shouts) if (shown(person)) art.paintBubble(s, seen(person).x, seen(person).y - TOP(person) + 9, text, "#fff1a8", { within, maxWidth: 130 });
  }

  // A little cloud in the cold, every few seconds, in front of the mouth.
  function paintBreath(s, p, t) {
    const age = (t + (p.seed % 37) / 10) % 3.7;
    if (age > 1.1 || p.dir === "up" || p.state === "cheer" || p.state === "hop") return;
    const out = Math.floor(age * 5);
    const bx = Math.round(p.x) + (p.dir === "left" ? -8 - out : 5 + out);
    const by = Math.round(p.y) + (p.seat?.y ?? 0) - (p.age === "child" ? 11 : 15) - Math.floor(age * 3);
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
      if (p.state === "hop" || p.state === "into") continue;
      const d = Math.hypot(p.x - px, p.y - 8 - py) - 4;
      if (d < NEAR) consider({ type: "folk", id: p.id, name: nameOf(p), job: p.job, ...(p.what === "shade" && { label: nameOf(p) }) }, d + 3);
    }
    // at a door with somebody behind it: knock
    const player = hooks.player();
    const door = player && !talking && doorNear(town, player);
    if (!door) return;
    const [p] = town.indoors.filter((q) => q.inside === door);
    const label = DOOR[behindDoor(p, town.biome, town.day.hour)];
    consider({ type: "folk", id: `knock:${door.id}`, name: "A door", job: "somebody is in", label, verb: "knock" }, 14);
  }

  // Who is meant: somebody outside, or whoever came to the door the owner has knocked at.
  const atDoor = (id) => (talking?.door === id ? talking.person : null);

  // What the dialogue box shows. target: { type: "folk", id, topic }.
  function talk(target) {
    const door = String(target.id).startsWith("knock:") ? target.id : null;
    const known = door && atDoor(door);
    const person = door && !known ? knock(town, door.slice(6), hooks.player()) : hold(town, known?.id ?? target.id, hooks.player());
    if (!person) return null;
    if (talking?.person !== person) talking = { person, history: [], asked: new Set(), door };
    if (target.topic) talking.asked.add(target.topic);
    const { lines, topics } = answer(person, target.topic ?? null, facts());
    if (target.topic === "news" && hooks.demo()) lines.push("Mind you, this is the demo. Nobody is really working.");
    const options = topics.filter((topic) => !talking.asked.has(topic)).slice(0, 3).map((topic) => ({ label: topicLabel(topic, facts()), next: topic }));
    if (model.on && model.name) options.push({ label: "Say something yourself", action: "say" });
    return { speaker: person.what === "shade" ? nameOf(person) : `${person.name}, ${person.job}`, color: COLOR, robot: null, portrait: null, thing: null, lines, options: [...options, { label: "Bye", action: "bye" }] };
  }

  function speak(sentence, options) {
    if (talking) hooks.sound.talk(voiceOf(talking.person), sentence, options);
  }

  function close(sayBye) {
    if (!talking) return;
    const { person } = talking;
    const bye = farewell(person, facts());
    talking = null;
    release(town, person.id);
    if (sayBye) shout(person, bye);
  }

  // What someone says about their work, with the words filled in.
  const aboutIn = (person) => answer(person, "job", facts()).lines[0];

  // The owner's own words. Always answers: with the model, or with what this person would say anyway.
  async function reply(text) {
    const turn = talking;
    if (!turn) return null;
    const { person, history } = turn;
    const result = await hooks.api.folkTalk({ text, person: { name: person.name, who: whoIs(person), job: person.job, nature: person.nature, about: aboutIn(person) }, facts: factLines(facts()), owner: facts().owner, history: history.slice(-6) }).catch((error) => ({ line: null, why: "off", reason: error?.message }));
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
    // As they look now: the page draws the face from it.
    person(id) {
      const p = atDoor(id) ?? findPerson(town, id);
      return p && looks(p) !== p.character ? { ...p, character: looks(p) } : p;
    },
    // A piece went in: whoever sees it cheers.
    cheer(at) {
      if (!town || hooks.reduced()) return;
      const seen = cheer(town, at);
      for (const p of seen.sort((a, b) => distance(a) - distance(b)).slice(0, 2)) shout(p, callOut("cheer", facts(), Math.random(), p), 0.6);
    },
    status() {
      if (!model.on) return "They say written lines, with what's true in your project.";
      if (model.name) return `When you talk to someone, ${model.name} (${model.gb} GB) answers. It runs on this computer, in Ollama: nothing leaves it.`;
      return `${model.reason ?? "Looking for a small model…"} Until then they say written lines.`;
    },
    town: () => town,
  };
}
