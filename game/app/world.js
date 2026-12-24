// Loxper world: the plan as a city the owner walks and drives through, and the game in it: finished tasks give pieces,
// the pieces go on the project's big build. Its data: /state.json and /docs.json. Boot, input, camera,
// the crew, talk, the views and the panel live here; the rules are game-state.js, what Space does is world-play.js, the
// layout world-model.js and city-plan.js, the painting city-*.js and world-art.js, the chat world-chat.js.

import { buildOverviewModel } from "./plan/overview-model.js";
import * as art from "./world-art.js";
import { LOT, RIDES, SITE, CHUNK, SURFACE, VEHICLE_RADIUS } from "./city-kit.js";
import { blockedAt, buildWorld, worldSignature, ownPlace, seedOf, waitingForYou, nextCommand, crewNames, displayStatus, findLot, findTask, progressOf, workSpot, lookSpot, TILE, ROBOT_BY_ROLE, WORKER_ROLES } from "./world-model.js";
import { createSim, withDemoTasks } from "./world-sim.js";
import { conversation, line, summonLine, CREW, callLine } from "./world-voice.js";
import { paintCityChunk } from "./city-ground.js";
import { lampsAt } from "./ground-edge.js";
import { propDrawable } from "./city-props.js";
import { buildingDrawable } from "./city-houses.js";
import { mapNext, mapSpot, mapStops, paintCityMap } from "./city-map.js";
import { thingDrawable, lotDrawables, siteDrawables, paintThingIcon } from "./city-things.js";
import { kindFor, randomBlueprint } from "./build-library.js";
import { paintBuild, paintBuildOverlay, buildKey, paintBlueprintSheet, paintBlueprintTable, SHEET } from "./build-blueprint.js";
import { normalizeCharacter, randomCharacter, characterFromLook, paintCharacter, paintCharacterPortrait, idleStep } from "./player-art.js";
import { newSave, readSave, setAside, bringBack, buildOrigin, SNAP, placeDistance } from "./game-state.js";
import { DRIVE, trailerCentre } from "./vehicles.js";
import { createTraffic } from "./traffic.js";
import { dressFor } from "./folk-wear.js";
import { createPlay } from "./world-play.js";
import { movesIn, settle, stepOnFoot } from "./world-walk.js";
import { asksByItself, comesIn, endsOn, exitAt, ferryAt, foundNear, labelOf, legBy, legsTo, spotAt, offTheIsland } from "./world-ways.js";
import { routeOf } from "./world-map.js";
import { createAnimals } from "./animals.js";
import { createMonuments } from "./monument.js";
import { createFolk } from "./world-folk.js";
import { createCollection, drawingOf } from "./world-collection.js";
import { guestOn, neighboursOf, standsOn } from "./world-guest.js";
import { DAY, HOUR, PACE, gradeAt, momentOf } from "./world-day.js";
import { createLight } from "./world-light.js";
import { DIAL, paintDial } from "./world-dial.js";
import { createNight } from "./night-art.js";
import { createJourney } from "./journey.js";
import { createPlaces, inPlace, placeName, placeTitle } from "./world-places.js";
import { createHowTo, readKept } from "./world-howto.js";
import { createSound } from "./world-sound.js";
import { animalSound, engineOf, footing, hornOf, journeySound, passing } from "./sound-recipes.js";
import { paintYardView } from "./world-yard.js";
import { paintHud, paintGuide, paintNotes, paintBanner, paintPlace } from "./world-hud.js";
import { fitView, createFullScreen, paintTitle } from "./world-screen.js";
import { modelOf, paintModelTag } from "./model-badges.js";
import { createApi, createChat, pixelText } from "./world-chat.js";
import { createCard, createCrewSettings } from "./world-card.js";

const { VIEW } = art;
const POLL_STATE_MS = 3000;
const POLL_DOCS_MS = 6000;
const SAVE_AFTER_MS = 900;
const NO_CARD_KEY = "loxper.world.no-card"; // the first card was closed without choosing
const OLD_PLAYER_KEY = "loxper.world.player"; // where the character lived before the server kept it
const SOUND_KEY = "loxper.world.sound";
const LEVELS_KEY = "loxper.world.levels"; // how loud each kind of sound is
const FOLK_KEY = "loxper.world.folk"; // "on" when the townspeople may use the small model on this computer
const DRESS_KEY = "loxper.world.dress"; // "off" when the owner wears the same clothes everywhere
const HOWTO_KEY = "loxper.world.howto"; // how far the owner is with learning the game, and whether they hid it
const FULL_KEY = "loxper.world.full"; // "off" when the owner plays in a window
const FOUND_KEY = "loxper.world.found"; // the hidden ways between places the owner has come upon
const MONUMENT_KEY = "loxper.world.monument"; // how far the monument in the night city is
const TALK = { seconds: 2.5, max: 6 };
const ROBOT_SPEED = 48;
const BEAM_SECONDS = 1.6;
const CALL_DISTANCE = 6 * TILE;
const NAME_AGAIN = 90; // s before a place says its name again
const CHUNKS_PER_FRAME = 1;
const CHUNKS_KEPT = 120; // by day and by lamplight
const WORK_SOUND = { bram: ["hammer", 2.6, 2], toma: ["scan", 0.8, 2], mendel: ["wrench", 3.5, 6], nixie: ["poke", 1.4, 4] }; // sound, pictures a second, every how many

const params = new URLSearchParams(location.search);
const canvas = document.getElementById("world-canvas");
const ctx = canvas.getContext("2d");
const uiCanvas = document.createElement("canvas");
const uiCtx = uiCanvas.getContext("2d");
let ui; // what lies over the picture; as big as the view, made in fit()
let uiImage;
const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

const $ = (id) => document.getElementById(id);
const el = {
  message: $("world-message"),
  live: $("world-live"),
  panel: $("panel"),
  planLine: $("plan-line"),
  connection: $("connection"),
  buildLine: $("build-line"),
  placeLine: $("place-line"),
  placeOpen: $("place-open"),
  placeHome: $("place-home"),
  waiting: $("waiting"),
  next: $("next-command"),
  inFlight: $("in-flight"),
  modeLive: $("mode-live"),
  modeDemo: $("mode-demo"),
  demoControls: $("demo-controls"),
  agents: $("agents-range"),
  agentsOut: $("agents-output"),
  speed: $("speed-select"),
  restart: $("demo-restart"),
  youLine: $("you-line"),
  youChange: $("you-change"),
  dress: $("dress-toggle"),
  howto: $("howto-toggle"),
  howtoLine: $("howto-line"),
  crew: $("crew-settings"),
  sound: $("sound-toggle"),
  full: $("full-toggle"),
  songs: $("songs-line"),
  levels: [...document.querySelectorAll("[data-level]")],
  folk: $("folk-toggle"),
  folkLine: $("folk-line"),
  sayBar: $("say-bar"),
  sayText: $("say-text"),
  warnings: $("warnings-list"),
  warningsSummary: $("warnings-summary"),
  askBar: $("ask-bar"),
  askPrompt: $("ask-prompt"),
  askCopy: $("ask-copy"),
  windows: $("windows"),
};

// The menu's headings, in the game's own letters.
for (const heading of document.querySelectorAll(".panel h1, .panel h2")) heading.replaceChildren(pixelText(heading.textContent, { scale: heading.tagName === "H1" ? 3 : 2 }));

const app = {
  real: null, // the server's last answer
  plan: null, // what the city is drawn from: the real plan, or the Demo's (with stand-in tasks)
  docs: null,
  model: null,
  drawn: null, // the project's own blueprint (docs/plan/blueprint.json)
  drawingErrors: [], // what's wrong with it, when it can't be drawn
  blueprint: null, // the one being built: the drawn one, or one picked for this project
  world: null,
  worldKey: null,
  visit: null, // { place }: looking round somewhere else than where the project is built
  home: null, // { save, places }: where everything stands at home, while the owner is on a visit
  journey: null, // the way between two places
  trips: 0, // journeys so far: every one meets somebody else
  traffic: null, // who drives, sails and flies here
  animals: null,
  monument: null, // the one that grows in the night city
  night: null, // what's only there in the dark
  hour: params.has("hour") || params.has("pace") ? Math.max(0, Math.min(23.99, Number(params.get("hour") ?? 8) || 0)) : null, // for a look: it stays that late,
  day: Math.max(1, Math.floor(Number(params.get("day")) || 1)), // which day that is
  pace: Math.max(0, Math.min(120, Number(params.get("pace")) || 0)), // or the day goes by this many times faster from there
  saveAnyway: false,
  phase: null, // dawn, day, dusk or night: what it was a moment ago
  guest: null, // on a visit: another project's build, on the plot in the middle: { build, picture }
  neighbours: new Map(), // place → the newest build of another project there
  found: new Set(readFound()), // the hidden ways they know
  asked: null, // the way at whose end they have been asked already
  spot: null, // the place with a name they're in
  named: new Map(), // when each said its name
  place: null, // the name that's shown now: { title, born, life }
  session: null,
  liveSave: null,
  mode: "live",
  sim: null,
  seed: Number(params.get("seed")) || 7,
  speed: 1,
  agents: 10,
  view: 3,
  mapCursor: 0, // what's chosen on the map (among mapStops)
  mapZoom: 1,
  yardCursor: 0,
  laneCursor: 0,
  sheetCursor: 0,
  player: null,
  character: normalizeCharacter(null), // as the owner made it
  worn: normalizeCharacter(null), // as they go out here: the same person, dressed for the place
  wornKey: "",
  name: "friend",
  actors: new Map(),
  bubbles: [],
  notes: [],
  banner: null,
  fx: [],
  dialogue: null,
  title: false, // the title is up: nobody plays yet
  t: 0,
  keys: new Set(),
  reduced: reducedQuery.matches,
  called: new Set(),
  follow: false,
  followAt: null,
  cam: { x: 0, y: 0 },
  cache: new Map(),
  chunks: new Map(),
  buildImage: null,
  routes: new Map(),
  crossAt: new Map(),
  liveSince: new Map(),
  castUntil: 0,
  firstSync: true,
  connection: "connecting",
  script: null,
  mirAt: null,
  lastPanel: 0,
  greeted: false,
  saveTimer: null,
  thinking: new Set(),
};
window.loxperWorld = { app };

const sound = createSound({ enabled: readLocal(SOUND_KEY) !== "off" && !params.has("nosound"), levels: readLevels(), onSongs: () => showSongs() });
for (const name of ["keydown", "pointerdown"]) window.addEventListener(name, () => sound.allow(), { capture: true });
const api = createApi();
function readFound() {
  try {
    const kept = JSON.parse(readLocal(FOUND_KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((id) => routeOf(id)?.hidden) : [];
  } catch {
    return [];
  }
}

const windowOpen = () => chat.isOpen() || card.isOpen() || places.isOpen();

function readLocal(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null; // storage is off: the setting lives for this visit only
  }
}
function writeLocal(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // see readLocal
  }
}

function readLevels() {
  try {
    const kept = JSON.parse(readLocal(LEVELS_KEY) ?? "{}");
    return Object.fromEntries(Object.entries(kept ?? {}).filter(([, value]) => Number.isFinite(value)));
  } catch {
    return {};
  }
}

function toast(text, tone = "good") {
  app.notes = app.notes.filter((n) => n.text !== text && (tone !== "tip" || n.tone !== "tip")).slice(-1); // one tip at a time
  app.notes.push({ text, tone, born: app.t, life: tone === "tip" ? 6 : 3.4 });
  el.live.textContent = text;
}

const play = createPlay({
  world: () => app.world,
  state: () => shown(),
  player: () => app.player,
  character: () => app.worn,
  time: () => app.t,
  reduced: () => app.reduced,
  monument: () => app.monument,
  built: (events) => hearMonument(events),
  blocked: (x, y) => blocked(x, y),
  traffic: (x, y, radius, from) => app.traffic?.hits(x, y, radius, from),
  toast(text, tone) {
    if (tone !== "tip" || !howto.covers()) toast(text, tone); // Sveta is saying it already
  },
  banner(title, sub) {
    app.banner = { title, sub, born: app.t, life: 3.6 };
    el.live.textContent = `${title}: ${sub}.`;
  },
  fx: (f) => app.reduced || app.fx.push({ ...f, born: app.t }),
  sound(name) {
    sound.play(["start", "stop"].includes(name) ? `${name}-${engineOf(app.world?.biome, play.vehicles?.[play.riding]?.kind)}` : name);
    if (name === "complete") sound.music.finale();
    if (name === "complete" && app.mode === "demo") setTimeout(() => toast("That was the Demo, so it isn't kept. Your own build goes into your collection (C) when its last piece is in.", "tip"), 5000);
    if (["place", "part", "assembly", "complete"].includes(name) && app.world?.site) folk.cheer({ x: app.world.site.x + SITE.w / 2, y: app.world.site.y + SITE.h });
  },
  changed: saveSoon,
});

const folk = createFolk({
  player: () => app.player,
  moving: () => app.player?.moving,
  vehicle: () => (play.riding ? play.vehicles?.[play.riding] : null),
  traffic: () => app.traffic?.all ?? null, // people wait at the kerb while something is coming
  facts: folkFacts,
  sound,
  api,
  toast,
  reduced: () => app.reduced,
  still: () => app.title || Boolean(app.dialogue || app.journey) || windowOpen(),
  demo: () => app.mode === "demo",
}, { on: readLocal(FOLK_KEY) === "on" });

const collection = createCollection({
  api,
  biome: () => app.world?.biome,
  time: () => app.t,
  reduced: () => app.reduced,
  sound: (name) => sound.play(name),
  say: (text) => (el.live.textContent = text),
  saveFile: savePicture,
});

// A picture made of the game's pixels, as a PNG file in the downloads, every pixel `scale` big.
async function savePicture(surface, scale, name) {
  const big = document.createElement("canvas");
  Object.assign(big, { width: surface.w * scale, height: surface.h * scale });
  const g = big.getContext("2d");
  g.imageSmoothingEnabled = false;
  g.drawImage(toCanvas(surface), 0, 0, big.width, big.height);
  const blob = await new Promise((resolve) => big.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("no picture");
  const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

// Learning the game: what's true now, for Sveta's card (world-howto.js).
function howToFacts() {
  const { player: p, world } = app;
  if (!p || !world || app.visit) return null; // it's learned at home: on a visit there's no crew and no workshop
  const progress = play.cut ? play.progress() : null;
  return {
    owner: app.name,
    plan: Boolean(app.real?.plan),
    build: progress && app.blueprint ? { name: app.blueprint.name, total: progress.total } : null,
    ready: progress?.ready.length ?? 0,
    save: play.save,
    placed: Object.keys(play.save.placed).length,
    hand: play.save.hand,
    trailer: play.save.trailer.length,
    vehicles: Boolean(play.vehicles),
    riding: play.riding,
    // the ones of this place one can walk to
    rides: () => Object.values(play.vehicles ?? {}).filter((v) => RIDES[v.kind] && RIDES[v.kind].on !== "water").map((v) => ({ x: v.x, y: v.y, name: RIDES[v.kind].name })),
    ways: world.exits.length,
    map: places.isOpen(),
    x: p.x,
    y: p.y,
    view: app.view,
    panel: !el.panel.hidden,
    chat: chat.isOpen(),
    talking: app.dialogue?.target.type ?? null,
    locked: Boolean(app.locked),
    workshops: world.yards.some((yard) => yard.lots.length),
    lots: () => world.yards.flatMap((yard) => yard.lots.map((lot) => ({ x: lot.x + LOT.look.x, y: lot.y + LOT.look.y, ready: play.lotLook(lot.taskId).at === "bench" }))),
    sveta: app.actors.get("mira") ?? { x: world.stand.x, y: world.stand.y },
  };
}
const howto = createHowTo({
  facts: howToFacts,
  world: () => app.world,
  blocked: (x, y) => blocked(x, y),
  time: () => app.t,
  reduced: () => app.reduced,
  sound: (name) => sound.play(name),
  speak: (words) => sound.talk("mira", words, { loud: 0.7 }),
  say: (text) => (el.live.textContent = text),
  note: (text) => toast(text, "tip"),
  fx: (fx) => app.fx.push({ ...fx, born: app.t }),
  keep: (state) => writeLocal(HOWTO_KEY, JSON.stringify(state)),
}, readKept(readLocal(HOWTO_KEY)));

// Tells the server how far this project's build is, once for each change; it keeps the collection (game-builds.mjs).
// Only the real game counts, and only after the save it's based on has arrived.
async function noteBuild() {
  if (app.visit || app.journey || ["build", "seed", "home"].some((name) => params.has(name))) return; // what stands in another place isn't this project's build
  if (app.mode !== "live" || !app.session || app.session.example || !app.blueprint || !play.cut?.taskIds.length || app.saveTimer || app.sending) return;
  const about = JSON.stringify([app.blueprint.name, buildKey(play.cut, { status: play.status() }), app.world.biome, app.name, app.character, (app.real.inFlight ?? []).map((e) => [e.role, e.provider, e.model])]);
  if (about === app.noted) return;
  app.noted = about;
  try {
    const answer = await api.recordBuild({ blueprint: app.blueprint, biome: app.world.biome });
    if (answer?.why) toast(answer.why, "warn");
    if (answer?.fresh) void collection.arrive(answer.id);
  } catch (error) {
    if (error?.kind === "network") app.noted = null; // the server is away: the next look tries again
    else console.warn("collection:", error);
  }
}

// What the townspeople may know: only what is true right now.
function folkFacts() {
  const state = shown();
  const tasks = (state?.milestones ?? []).flatMap((m) => m.tasks ?? []);
  const done = tasks.filter((t) => t.status === "DONE");
  const working = (state?.inFlight ?? []).find((e) => e.taskId && ROBOT_BY_ROLE[e.role]);
  const progress = app.blueprint && play.cut ? play.progress() : null;
  // In another town they have only heard of it.
  const { guest } = app;
  const here = { monument: app.monument?.progress() ?? null, guest: guest && { name: guest.build.name, project: guest.build.project, placed: guest.build.placed, total: guest.build.total, finished: Boolean(guest.build.finishedAt) } };
  if (app.visit) return { ...here, owner: app.name, biome: app.world?.biome, build: null, away: { build: progress ? app.blueprint.name : null, where: inPlace(homePlace()) } };
  return {
    ...here,
    owner: app.name,
    biome: app.world?.biome,
    build: progress ? app.blueprint.name : null,
    what: progress ? app.blueprint.what : null,
    placed: progress?.placed ?? 0,
    total: progress?.total ?? 0,
    done: done.length ? done[Math.floor(app.t / 40) % done.length] : null,
    doing: working ? { robot: CREW[ROBOT_BY_ROLE[working.role]].name, id: working.taskId, title: findTask(state, working.taskId)?.task?.title ?? working.taskId } : null,
    waiting: waitingForYou(app.real, app.model).length,
  };
}

// ---------------------------------------------------------------- the owner's character, and the windows

function useCharacter(name, character) {
  app.name = name || "Owner";
  app.character = normalizeCharacter(character);
  dressUp();
  el.youLine.textContent = `${app.name}.`;
}

// A coat in the snow, a spacesuit in orbit; the face and the hair stay (folk-wear.js).
function dressUp() {
  const on = readLocal(DRESS_KEY) !== "off";
  app.worn = on ? dressFor(app.world?.biome, app.character) : app.character;
  app.wornKey = art.hashString(JSON.stringify(app.worn)).toString(36);
  app.portrait = null;
  el.dress.textContent = on ? "Clothes for the place on" : "Clothes for the place off";
  el.dress.setAttribute("aria-pressed", String(on));
}

// The character the server keeps; one made before that (in this browser only) is moved over.
function storedCharacter() {
  const kept = app.session?.character;
  if (kept?.character ?? kept?.version) return { name: kept.name ?? kept.character?.name ?? "Owner", character: kept.character ?? kept };
  try {
    const old = JSON.parse(readLocal(OLD_PLAYER_KEY) ?? "null");
    if (old?.name) return { name: old.name, character: old.character ?? characterFromLook(old.look) };
  } catch {
    // a broken entry is ignored: the card asks again
  }
  return null;
}

const card = createCard(el.windows, {
  api,
  onSave({ name, character }) {
    writeLocal(OLD_PLAYER_KEY, JSON.stringify({ name, character }));
    useCharacter(name, character);
    canvas.focus();
    if (!app.greeted && mayAskPlace()) places.open({ first: true });
    else arrive();
  },
  // Closed without choosing: somebody walks in anyway, and isn't asked again. The panel has "Change your character".
  onClose() {
    if (places.isOpen()) return; // the next question is up already
    canvas.focus();
    if (app.greeted || !app.world) return;
    writeLocal(NO_CARD_KEY, "1");
    arrive();
  },
});

const crewSettings = createCrewSettings(el.crew, {
  api,
  crew: CREW,
  onChange(crew) {
    if (app.session) app.session.crew = crew;
    chat.setSession(app.session);
  },
});

const chat = createChat(el.windows, {
  api,
  crew: CREW,
  speak: (who, text) => sayAs(who, text),
  busy(who, on) {
    if (on && !app.thinking.has(who)) sound.play("sent");
    if (on) app.thinking.add(who);
    else app.thinking.delete(who);
  },
  inFlight: () => app.real?.inFlight ?? [],
  owner: () => app.name,
  prompt: () => nextCommand(app.real, app.model).command,
  onClose: () => canvas.focus(),
  onCrew(crew) {
    if (app.session) app.session.crew = crew;
    crewSettings.render(app.session);
  },
});

function openChat(who, about = null) {
  app.keys.clear();
  app.dialogue = null;
  el.askBar.hidden = true;
  sound.hush();
  sound.play("open");
  chat.open(who, about ?? whereabouts());
}

// What the owner stands at, for the agent: a task, a milestone, a building. The title is only what the window shows.
function whereabouts() {
  if (play.save.hand) return aboutOf({ taskId: play.save.hand });
  const target = nearestTarget();
  return target ? aboutOf(target) : {};
}

function aboutOf(target) {
  const plan = shown();
  if (target.taskId) return { taskId: target.taskId, title: play.task(target.taskId)?.title };
  const thing = app.world?.things.find((t) => t.id === target.id);
  const milestoneId = target.milestoneId ?? (thing?.kind === "yardsign" ? thing.ref : null);
  if (milestoneId) return { milestoneId, title: plan?.milestones?.find((m) => m.id === milestoneId)?.title };
  if (target.id === "site") return { thing: "site", title: app.blueprint?.name ?? "the project's build" };
  return thing ? { thing: thing.kind, title: thing.title } : {};
}

function sayAs(who, text) {
  const actor = [...app.actors.values()].find((a) => a.robot === who && a.state !== "leave");
  if (actor) say(actor.id, text.length > 90 ? `${text.slice(0, 88).trimEnd()}…` : text);
}

// ---------------------------------------------------------------- data

async function fetchJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  return response.json();
}

async function loadSession() {
  try {
    app.session = await api.session();
    app.liveSave = readSave(app.session.save);
    chat.setSession(app.session);
    crewSettings.render(app.session);
    card.setSession(app.session);
  } catch (error) {
    app.session = null; // the city still works; nothing is saved and nobody can be written to
    app.locked = error?.kind === "locked"; // opened without the key from the printed address
    app.liveSave = newSave();
    chat.setSession(null, { error });
    crewSettings.render(null, { error });
  }
}

async function pollState() {
  try {
    const state = await fetchJson("/state.json");
    app.connection = "ok";
    const first = !app.real;
    const previous = app.real;
    app.real = state;
    if (first) {
      el.message.textContent = "";
      const asked = params.get("mode");
      app.mode = asked === "demo" || asked === "live" ? asked : state.example ? "demo" : "live";
      const place = params.get("biome");
      if (art.BIOME_NAMES.includes(place) && place !== homePlace()) app.visit = { place };
    }
    refreshWorld();
    if (app.saveFailed) saveNow(); // the server is back
    if (app.mode === "live") {
      play.sync(state);
      if (previous && !first) diffLive(previous, state);
      if (!first) void noteBuild();
    }
    if (first) afterFirstLoad();
    renderPanel();
  } catch (error) {
    app.connection = "error";
    if (!app.real) el.message.textContent = `Could not read /state.json (${error.message}). Is the game still running in the terminal?`;
    else console.warn("world:", error);
    renderPanel();
  }
}

async function pollDocs() {
  try {
    const [docs, drawing] = await Promise.all([fetchJson("/docs.json"), fetchJson("/blueprint.json").catch(() => null)]);
    const changed = JSON.stringify(docs.files) !== JSON.stringify(app.docs?.files);
    // A drawing that can't be read right now, or was broken by an edit, doesn't take the one that stands away.
    const usable = drawing && !drawing.errors?.length;
    const redrawn = usable && JSON.stringify(drawing.blueprint ?? null) !== JSON.stringify(app.drawn);
    app.docs = docs;
    if (drawing) {
      if (drawing.errors?.length && !app.drawingErrors.length && app.drawn) toast("docs/plan/blueprint.json has a mistake in it now, so the build stays as it was. The menu (Tab) says what's wrong.", "warn");
      app.drawingErrors = drawing.errors ?? [];
    }
    if (redrawn) app.drawn = drawing.blueprint ?? null;
    if (changed) app.model = buildOverviewModel(docs.files ?? {});
    if ((changed || redrawn) && app.real) refreshWorld();
    if (changed || redrawn) renderPanel();
  } catch {
    // the city still works without the docs: no archive, no checkpoint details
  }
}

// ---------------------------------------------------------------- places: where the project is built, and visits

const shownPlan = () => app.plan ?? app.real;
const ownHome = () => ownPlace(shownPlan(), app.model, app.drawn);
let homeAsked = art.BIOME_NAMES.includes(params.get("home")) ? params.get("home") : null; // only for trying things out
const homePlace = () => homeAsked ?? app.session?.place?.place ?? ownHome();
const placeNow = () => app.visit?.place ?? homePlace();
const buildSeed = () => Number(params.get("seed")) || seedOf(shownPlan(), app.model);
const anyPlaced = () => [play.save, app.liveSave].some((save) => Object.keys(save?.placed ?? {}).length > 0);

// What kind of build stands in a place, when the project has no drawing of its own. Something that belongs there; but
// once a piece is in, the thing itself moves along: nobody's half-built ship turns into a castle.
function kindIn(place) {
  const by = (where) => kindFor(buildSeed(), where, ownHome());
  return place === homePlace() || anyPlaced() ? app.session?.place?.build ?? by(homePlace()) : by(place);
}
const buildIn = (place) => app.drawn ?? randomBlueprint(buildSeed(), { kind: params.get("build") ?? kindIn(place), scene: place });
const worldKeyNow = () => JSON.stringify([worldSignature(app.plan, app.model), placeNow(), Boolean(app.visit), app.session?.place?.build ?? null, app.drawn, app.mode]);

// The build stands in one place only. On a visit the owner is in another city without it; what's in their hands and on
// the trailer comes along. What's saved is always the way it is at home (game-state.js).
const toKeep = (save) => (app.home?.save === save ? bringBack({ ...save }, app.home.places) : save);
function settleHome() {
  if (app.home) bringBack(app.home.save, app.home.places);
  app.home = null;
}
function useHere(save) {
  settleHome();
  if (app.visit) app.home = { save, places: setAside(save) };
  play.useSave(save);
}

// Off to a place: for a look round, or to build there from now on (kept: what the server saved as the project's place).
// legs: the ways they take; by default the shortest known way, each leg only a glimpse. full: they went to where a way
// begins and got in, so it's the whole crossing.
function goTo(place, kept = null, { legs = null, full = false } = {}) {
  if (app.journey || !app.world) return;
  if (kept) homeAsked = null;
  const address = new URL(location.href);
  const old = (kept ? ["biome", "home"] : ["biome"]).filter((name) => address.searchParams.has(name)); // or the next reload would go there again
  for (const name of old) address.searchParams.delete(name);
  if (old.length) history.replaceState(null, "", address);
  const settled = () => {
    if (app.greeted) app.banner = { title: placeTitle(place), sub: `${app.blueprint?.name ?? "your project"} is built here`, born: app.t, life: 3.6 }; // the first time, Sveta's hello is next
    el.live.textContent = `${app.blueprint?.name ?? "Your project"} is built ${inPlace(place)} now.`;
    sound.play("assembly");
    if (app.world.site) folk.cheer({ x: app.world.site.x + SITE.w / 2, y: app.world.site.y + SITE.h });
  };
  if (place === placeNow()) {
    if (!kept) return;
    app.session.place = kept;
    if (app.visit) {
      // The town they looked round in is home now: it's drawn again with the project in it, and they stand at the site.
      Object.assign(app, { visit: null, home: null, notes: [] });
      Object.assign(play, { riding: null, crane: null, flights: [] });
      setAside(play.save);
      refreshWorld({ moved: true });
      placeAt("site");
    } else app.worldKey = worldKeyNow();
    saveSoon();
    settled();
    renderPanel();
    return;
  }
  const back = !kept && place === homePlace();
  const way = legs ?? legsTo(placeNow(), place, app.found);
  const riding = play.riding ? play.vehicles[play.riding].kind : null;
  const change = () => {
    if (!app.visit) play.remember();
    Object.assign(play, { riding: null, crane: null, flights: [] });
    if (back) settleHome();
    else {
      const here = setAside(play.save);
      app.home = kept ? null : { save: play.save, places: app.home?.places ?? here };
    }
    if (kept) app.session.place = kept;
    app.visit = back || kept ? null : { place };
    refreshWorld({ moved: true });
    if (app.greeted && way.length) comeIn(way.at(-1).route.id, endsOn(way, riding));
    saveSoon();
    renderPanel();
  };
  app.keys.clear();
  if (app.dialogue) closeTalk();
  settle(app.player);
  Object.assign(app, { view: 3, follow: false, banner: null, notes: [], bubbles: [] });
  el.panel.hidden = true;
  el.live.textContent = `${placeTitle(place)}: ${back ? "home again" : kept ? "you build here from now on" : "just looking round"}.`;
  app.trips += 1;
  app.journey = {
    ...createJourney({
      legs: way, w: VIEW.w, h: VIEW.h, rider: (at = place) => (readLocal(DRESS_KEY) === "off" ? app.character : dressFor(at, app.character)), // the coat comes off on the way down
      vehicle: riding, load: riding === "hauler" ? play.loaded() : [], seed: app.trips, still: app.reduced, full, time: timeIn,
    }),
    to: place,
    pictures: new Map(), // the scenery, by key, until they're there
    drawn: false,
    change,
    after() {
      if (kept) settled();
      else if (!back && !play.save.seen.visit) {
        play.save.seen.visit = true;
        toast("Look round as long as you like. Every place has its own ways on; P shows the map.", "tip");
      }
      if (!app.greeted) arrive();
    },
  };
}

// The owner's other projects: which place each is built in. On a visit there it stands on the plot in the middle.
async function lookNextDoor() {
  if (!app.session) return;
  try {
    app.neighbours = neighboursOf((await api.builds())?.builds);
  } catch {
    // the map just shows no names
  }
}
async function bringGuest() {
  const { world } = app;
  app.guest = null;
  const build = world.visit ? app.neighbours.get(world.biome) : null;
  if (!build) return;
  try {
    const drawing = drawingOf(await api.build(build.id));
    const picture = guestOn(world.plot, drawing, world.biome, `${build.id}:${build.updatedAt}`);
    if (!picture || app.world !== world) return;
    app.guest = { build, picture };
    const sign = world.things.find((t) => t.kind === "plotsign");
    if (sign) Object.assign(sign, { title: build.name, extra: { ...sign.extra, guest: { project: build.project, placed: build.placed, total: build.total, finished: Boolean(build.finishedAt) } } });
    standsOn(world, picture);
    if (blocked(app.player.x, app.player.y)) [app.player.x, app.player.y] = freeSpot(app.player.x, app.player.y);
  } catch {
    // it can't be read right now: the plot stays free
  }
}

// Into a place by one of its ways, on what they came with.
function comeIn(route, on) {
  const at = comesIn(app.world, route, on);
  if (!at || (on && play.driveIn(on, at))) return;
  const [x, y] = freeSpot(at.x, at.y);
  Object.assign(app.player, { x, y, dir: ["right", "down", "left", "up"][at.dir ?? 1] ?? "down" });
}

async function buildHere(place) {
  const { place: kept } = await api.savePlace({ place, build: anyPlaced() && !app.drawn ? kindIn(place) : null });
  goTo(place, kept);
}

// One frame of a journey. The new place is made once the picture covers the screen.
function stepJourney(dt) {
  const { journey } = app;
  if (journey.drawn && journey.change) {
    const { change } = journey;
    journey.change = null;
    change();
    return; // making it took a while: that time isn't travelled
  }
  for (const e of journey.step(dt, readInput()) ?? []) {
    const heard = journeySound(journey.kind, e.type);
    if (heard) sound.play(heard, { loud: e.loud ?? 1 });
  }
  if (!journey.over()) return;
  app.journey = null;
  app.keys.clear();
  journey.after();
}

// Before the first walk in, in a project of the owner's own: where should it stand?
const mayAskPlace = () => Boolean(app.session && !app.session.example && !app.session.place && app.mode === "live" && !app.visit && !anyPlaced());

const places = createPlaces(el.windows, {
  here: placeNow,
  home: homePlace,
  preview: (place) => (app.world?.planned ? buildIn(place) : null),
  locked: () => (app.session ? null : "To build somewhere else, open the game with the address in your terminal, the one that ends in #k=…"),
  note: () => (app.drawn ? "What you build stays the same: it has its own drawing." : anyPlaced() ? "What you've built so far moves along." : "") + (app.session?.saving?.kept === false ? " Kept until you stop the game." : ""),
  found: () => app.found,
  taken: () => app.neighbours,
  time: (place) => timeIn(place),
  drawing: async (build) => drawingOf(await api.build(build.id)),
  go: (place, { route = null } = {}) => {
    const exit = route && app.world.exits.find((one) => one.route === route);
    if (exit && exit.to === place) leaveBy(exit);
    else goTo(place);
  },
  stay: buildHere,
  sound: (name) => sound.play(name),
  onClose() {
    canvas.focus();
    if (!app.greeted && !app.journey && app.world) arrive();
  },
});
function openPlaces({ route = null } = {}) {
  if (app.journey || !app.world) return;
  if (app.dialogue) closeTalk();
  app.keys.clear();
  el.panel.hidden = true;
  play.halt();
  settle(app.player);
  void lookNextDoor();
  places.open({ route });
}

// The ways out. Whoever drives or sails to the end of one is asked whether to go on, once each time; into the train, the
// rocket or a cave one gets on purpose. The signpost before the Gate shows them all.
function leaveBy(exit) {
  if (routeOf(exit.route)?.hidden) find([exit]);
  goTo(exit.to, null, { legs: legBy(exit, placeNow()), full: true });
}
const exitOf = (target) => (target?.type === "thing" && app.world?.exits.find((exit) => exit.thing === target.id)) || null;
function askAtTheWay() {
  const exit = exitAt(app.world, app.player);
  if (!exit) app.asked = null;
  else if (asksByItself(exit) && app.asked !== exit.route) {
    app.asked = exit.route;
    openPlaces({ route: exit.route });
  }
}
function wayOut() {
  const p = app.player;
  if (!p || !app.world) return null;
  const exit = exitAt(app.world, p);
  if (exit) return { label: labelOf(exit, app.found), run: () => (asksByItself(exit) ? openPlaces({ route: exit.route }) : leaveBy(exit)) };
  const ferry = play.riding ? null : ferryAt(app.world, p);
  if (ferry) return { label: labelOf(ferry, app.found), run: () => leaveBy(ferry) }; // it goes when you do
  const ring = app.world.wayout?.ring;
  return ring && play.riding && Math.hypot((p.x - ring.x) / (ring.rx + 14), (p.y - ring.y) / (ring.ry + 14)) < 1 ? { label: "where to?", run: () => openPlaces() } : null;
}
// What Space does here: a piece or a vehicle first, then the monument, then the way out. On a vehicle that one comes
// before getting off.
function spaceAction() {
  const action = play.action();
  if (action && action.run !== play.getOff) return action;
  return monumentAction() ?? wayOut() ?? action;
}

// A hidden way that comes into sight is on the map from then on.
function find(exits) {
  for (const { route } of exits) app.found.add(route);
  writeLocal(FOUND_KEY, JSON.stringify([...app.found]));
}
function lookAround() {
  const p = app.player;
  const doors = foundNear(app.world, p, app.found);
  if (doors.length) {
    find(doors);
    app.banner = { title: routeOf(doors[0].route).name, sub: "you found a way nobody talks about", born: app.t, life: 4 };
    sound.play("part");
  }
  // Coming into a place with a name says its name, once in a while.
  const spot = spotAt(app.world, p);
  if (spot?.id === app.spot?.id) return;
  app.spot = spot;
  if (!spot?.name || app.t - (app.named.get(spot.id) ?? -Infinity) < NAME_AGAIN) return;
  app.named.set(spot.id, app.t);
  app.place = { title: spot.name, born: app.t, life: 2.6 };
  el.live.textContent = spot.name;
}

// ---------------------------------------------------------------- the monument in the night city, and the animals

function monumentAction() {
  const p = app.player;
  if (!app.monument || play.riding || play.save.hand) return null;
  const at = app.monument.near(p.x, p.y);
  return at && { label: at.label, run: () => hearMonument(at.action === "take" ? app.monument.take(at.site) : app.monument.build(at.site)) };
}
function hearMonument(events) {
  for (const e of events ?? []) {
    sound.play(e.sound ?? `monument-${e.type}`, e.x === undefined ? {} : { at: e });
    if (e.title) app.banner = { title: e.title, sub: e.sub ?? "", born: app.t, life: 4 };
    else if (e.text) toast(e.text, e.tone ?? "good");
    if (e.type === "finished") folk.cheer(e);
  }
  if (events?.some((e) => e.keep !== false) && app.mode === "live") writeLocal(MONUMENT_KEY, JSON.stringify(app.monument.keep()));
}
function readMonument() {
  try {
    return JSON.parse(readLocal(MONUMENT_KEY) ?? "null");
  } catch {
    return null; // a broken entry: it's built from the ground again
  }
}

function hearAnimals(events) {
  for (const e of events ?? []) {
    const heard = animalSound(e.species, e.type, e); // a butterfly has no voice
    if (heard) sound.play(heard, { at: e, loud: e.type === "call" ? 0.6 : 0.8 });
  }
}
function pet(target) {
  const e = app.animals?.pet(target.id);
  if (!e) return;
  hearAnimals([e]);
  if (!e.cross) app.fx.push({ kind: "heart", x: Math.round(e.x), y: Math.round(e.y) - 14, born: app.t, life: 1.1 });
}

// Draws the city again only when something that shapes it changed. moved: the owner went somewhere else, so what's
// remembered is already right.
function refreshWorld({ moved = false } = {}) {
  if (!app.real) return;
  // A Demo that is running keeps the plan it started with: what changes in the real one must not end it.
  if (app.mode !== "demo") app.plan = app.real;
  else if (!app.sim) app.plan = withDemoTasks(app.real);
  const key = worldKeyNow();
  if (app.world && key === app.worldKey) return;
  const hadWorld = Boolean(app.world);
  if (hadWorld && !moved) play.remember(); // where everything is now, before the city moves under it
  const next = buildWorld(app.plan, app.model, { biome: placeNow(), blueprint: app.drawn, visit: Boolean(app.visit) });
  app.worldKey = key;
  app.world = next;
  next.time = timeIn(next.biome);
  app.traffic = createTraffic(next, { still: app.reduced });
  app.animals = createAnimals(next, { still: app.reduced });
  app.night = createNight(next, { still: app.reduced });
  app.monument = next.worksites.length ? createMonuments(next, readMonument(), { still: app.reduced }) : null;
  Object.assign(app, { asked: null, spot: null, place: null, named: new Map() });
  void bringGuest();
  dressUp();
  app.blueprint = next.planned ? buildIn(homePlace()) : null; // also on a visit: it only stands at home
  play.setBuild(app.blueprint, app.plan);
  app.cache.clear();
  app.chunks.clear();
  app.routes.clear();
  app.buildImage = null;
  app.actors.clear();
  app.firstSync = true;
  if (moved) Object.assign(app, { fx: [], frame: undefined });
  if (app.dialogue?.target.type === "folk") closeTalk();
  folk.settle(next, params.has("folk") ? Math.max(0, Math.min(400, Number(params.get("folk")) || 0)) : null);
  if (!app.player) app.player = { x: next.spawn.x, y: next.spawn.y, dir: "down", step: 0, moving: false };
  const riding = play.riding;
  play.riding = null;
  play.parkVehicles();
  standWhereSaved();
  // Still in the saddle, unless the new city has something else standing there.
  const seated = riding && play.vehicles?.[riding];
  if (seated && Math.hypot(seated.x - app.player.x, seated.y - app.player.y) < 60) play.riding = riding;
  const last = Math.max(0, next.yards.length - 1);
  app.yardCursor = Math.min(app.yardCursor, last);
  app.mapCursor = Math.max(0, Math.min(app.mapCursor, mapStops(next, mapInfo()).length - 1));
  app.laneCursor = 0;
  app.sheetCursor = Math.min(app.sheetCursor, Math.max(0, (play.cut?.zones.length ?? 1) - 1));
  if (app.mode === "demo" && !app.sim) startSim();
}

// Where the save has the owner; at the Gate when it has no place for them, or something stands there now.
function standWhereSaved() {
  const { spawn } = app.world;
  const saved = play.save.player;
  const at = saved && !blocked(saved.x, saved.y) ? offTheIsland(app.world, saved) : spawn;
  Object.assign(app.player, { x: at.x, y: at.y });
}

function shown() {
  return app.mode === "demo" && app.sim ? app.sim.state : app.real;
}

// The game is saved a moment after the last change, and never in the Demo.
function saveSoon({ anyway = false } = {}) {
  if (app.mode !== "live" || !app.session) return;
  clearTimeout(app.saveTimer);
  app.saveAnyway = app.saveAnyway || anyway;
  app.saveTimer = setTimeout(saveNow, SAVE_AFTER_MS);
}
const contentOf = (save) => JSON.stringify({ ...save, rev: 0, clock: 0 }); // time alone is no news: two open windows would argue about it
function saveNow({ leaving = false } = {}) {
  clearTimeout(app.saveTimer);
  app.saveTimer = null;
  if (app.mode !== "live" || !app.session) return;
  play.remember();
  // A window where nothing happened has nothing to say: another one may have the newer game.
  if (app.saveAnyway || contentOf(toKeep(play.save)) !== app.savedContent) void send(play.save, leaving);
  app.saveAnyway = false;
}
// One save at a time: each counts up from the one before it (`rev`).
async function send(save, leaving = false) {
  if (app.sending && !leaving) {
    app.sendNext = save;
    return;
  }
  app.sending = true;
  let noteSoon = false;
  const kept = toKeep(save);
  const content = contentOf(kept);
  try {
    const answer = await api.saveGame(kept, { leaving });
    app.savedContent = content;
    if (Number.isInteger(answer?.rev)) save.rev = answer.rev;
    app.saveFailed = false;
    noteSoon = true;
  } catch (error) {
    if (error?.data?.newer) {
      app.sendNext = null;
      takeNewer(readSave(error.data.save));
    } else {
      if (!app.saveFailed) toast("Couldn't save the game: the server didn't answer. It tries again with your next move.", "warn");
      app.saveFailed = true;
    }
  }
  app.sending = false;
  const next = app.sendNext;
  app.sendNext = null;
  if (next) void send(next);
  else if (noteSoon) void noteBuild();
}
function startFrom(save) {
  useHere(save);
  if (app.world) standWhereSaved();
  play.remember();
  app.savedContent = contentOf(toKeep(save));
  play.sync(app.real); // what comes back from this is new, and gets saved
}
// The game went on in another window: this one takes that game over instead of writing its own older one.
function takeNewer(save) {
  app.liveSave = save;
  if (app.mode !== "live") return;
  startFrom(save);
  toast("The game went on in another window. This one has caught up.", "tip");
}

// ---------------------------------------------------------------- Live and Demo

function startSim() {
  if (!app.plan) return;
  app.sim = createSim(app.plan, { agents: app.agents, seed: app.seed++, loop: false });
  app.actors.clear();
  app.bubbles = [];
  app.crossAt.clear();
  app.firstSync = true;
  useHere(newSave());
  play.sync(app.sim.state);
}

function setMode(mode) {
  if (app.mode === "live" && mode === "demo" && app.liveSave && play.save === app.liveSave) {
    // The Demo has its own city: put the real game away first.
    play.remember();
    saveNow();
    useHere(newSave());
  }
  app.mode = mode;
  const demo = mode === "demo";
  el.modeLive.setAttribute("aria-pressed", String(!demo));
  el.modeDemo.setAttribute("aria-pressed", String(demo));
  el.demoControls.hidden = !demo;
  canvas.classList.toggle("is-demo", demo);
  document.title = demo ? "DEMO · Loxper" : "Loxper";
  app.sim = null;
  app.actors.clear();
  app.bubbles = [];
  app.firstSync = true;
  refreshWorld();
  if (demo) {
    if (!app.sim) startSim();
  } else {
    app.liveSave ??= newSave();
    startFrom(app.liveSave);
  }
  renderPanel();
}

// After a click in the panel the keys belong to the game again: a button that keeps the focus would hear Enter and Space.
const andPlay = (act) => (event) => {
  act(event);
  if (!windowOpen()) canvas.focus({ preventScroll: true });
};
el.modeLive.addEventListener("click", andPlay(() => setMode("live")));
el.modeDemo.addEventListener("click", andPlay(() => setMode("demo")));
el.agents.addEventListener("change", andPlay(() => {}));
el.agents.addEventListener("input", () => {
  app.agents = Number(el.agents.value);
  el.agentsOut.textContent = String(app.agents);
  app.sim?.setAgents(app.agents);
});
el.speed.addEventListener("change", andPlay(() => (app.speed = Number(el.speed.value) || 1)));
el.restart.addEventListener("click", andPlay(() => setMode("demo")));
for (const button of document.querySelectorAll("[data-view]")) button.addEventListener("click", andPlay(() => setView(Number(button.dataset.view))));
el.dress.addEventListener("click", () => {
  writeLocal(DRESS_KEY, readLocal(DRESS_KEY) === "off" ? "on" : "off");
  dressUp();
});
el.howto.addEventListener("click", andPlay(showHowTo));
el.placeOpen.addEventListener("click", () => openPlaces());
el.placeHome.addEventListener("click", andPlay(() => goTo(homePlace())));
canvas.addEventListener("pointermove", (event) => (canvas.style.cursor = clickable(event) ? "pointer" : ""));
el.youChange.addEventListener("click", () => (app.keys.clear(), card.open({ name: app.name, character: app.character })));
el.askCopy.addEventListener("click", () => copyPrompt(el.askPrompt.value));
el.sound.addEventListener("click", andPlay(toggleSound));
el.folk.addEventListener("click", andPlay(() => setFolkModel(!folk.model.on)));
el.full.addEventListener("click", andPlay(toggleFull));
for (const input of el.levels) {
  input.addEventListener("input", () => {
    sound.setLevel(input.dataset.level, Number(input.value) / 100);
    writeLocal(LEVELS_KEY, JSON.stringify(sound.levels()));
  });
  input.addEventListener("change", andPlay(() => ({ effects: () => sound.play("place"), voices: () => sound.talk("mira", "This is how loud I am.") })[input.dataset.level]?.()));
}
canvas.addEventListener("click", (event) => (app.title ? begin() : clickable(event)?.()));

// What a click would do there: the signpost asks where to; on the map a district is gone to as well.
function clickable(event) {
  if (!app.world || app.title || app.journey || app.dialogue || windowOpen()) return null;
  const box = canvas.getBoundingClientRect();
  const at = { x: ((event.clientX - box.left) / box.width) * VIEW.w, y: ((event.clientY - box.top) / box.height) * VIEW.h };
  if (app.view === 3) {
    const sign = app.world.things.find((t) => t.kind === "wayout");
    const on = { x: at.x + app.cam.x, y: at.y + app.cam.y };
    return sign && on.x > sign.x && on.x < sign.x + sign.w && on.y > sign.y && on.y < sign.y + sign.h ? () => openPlaces() : null;
  }
  const spot = app.view === 1 ? mapSpot(app.world, at.x, at.y, app.player, mapInfo()) : null;
  return spot === null ? null : () => chooseOnMap(spot);
}

function toggleSound() {
  sound.set(!sound.isOn());
  writeLocal(SOUND_KEY, sound.isOn() ? "on" : "off");
  el.sound.setAttribute("aria-pressed", String(sound.isOn()));
  el.sound.textContent = sound.isOn() ? "Sound on" : "Sound off";
  toast(sound.isOn() ? "Sound on." : "Sound off.", "tip");
}

// ---------------------------------------------------------------- talk

const shortTitle = (taskId) => {
  const title = findTask(shown(), taskId)?.task?.title ?? taskId;
  return title.length > 26 ? `${title.slice(0, 25).trimEnd()}…` : title;
};

function say(actorId, text) {
  if (!text) return;
  const actor = app.actors.get(actorId);
  if (!actor && app.visit) return; // the crew is at home
  app.bubbles = app.bubbles.filter((b) => b.actorId !== actorId);
  const color = actor ? CREW[actor.robot]?.color ?? "#f6e6c8" : "#f6e6c8";
  app.bubbles.push({ actorId, text, color, born: app.t, x: actor?.x ?? null, y: actor?.y ?? null });
  while (app.bubbles.length > TALK.max) app.bubbles.shift();
  const name = actor?.name ?? CREW[actor?.robot]?.name ?? "";
  el.live.textContent = `${name ? `${name}: ` : ""}${text}`;
  if (actor && actor.robot !== "mira") app.followAt = actorId;
  if (actor) sound.talk(actor.robot, text, { at: actor });
}

// Something happened at a task's workshop: heard from there.
function soundAt(taskId, name) {
  const at = app.world && findLot(app.world, taskId);
  if (at) sound.play(name, { at: { x: at.lot.x + 32, y: at.lot.y + 40 } });
}

function cast() {
  app.castUntil = app.t + 1.4;
}

function handleSimEvents(events) {
  for (const e of events) {
    const m = e.milestoneId;
    const task = e.taskId;
    const worker = task && e.robot ? `task:${task}:${e.robot}` : null;
    switch (e.type) {
      case "summon":
        cast();
        say("mira", summonLine(e.robot, { name: e.name, task, m }));
        break;
      case "arrive":
        say(worker, line(e.robot, "start", { task, title: shortTitle(task), demo: true, n: e.ac, k: e.k, fromQa: e.fromQa }));
        break;
      case "built":
        say(`task:${task}:bram`, line("bram", "built", { task, demo: true }));
        break;
      case "verdict-pass":
        say(`task:${task}:toma`, line("toma", "verdict-pass", { task, demo: true, n: e.ac }));
        break;
      case "verdict-fail":
        app.crossAt.set(task, app.t);
        soundAt(task, "finding");
        say(`task:${task}:toma`, line("toma", "verdict-fail", { task, demo: true, k: e.k }));
        break;
      case "rework-done":
        say(`task:${task}:mendel`, line("mendel", "mended", { task }));
        break;
      case "landed":
        soundAt(task, "landed");
        if (!e.committed) say("mira", line("mira", "landed", { task }));
        break;
      case "check-start":
        cast();
        say("mira", summonLine("toma", { name: "Toma", m, check: true }));
        break;
      case "check-look":
        say(`check:${m}`, line("toma", "check-look", { task }));
        break;
      case "check-done":
        say(`check:${m}`, line("toma", "check-done", { m, n: e.n }));
        break;
      case "qa-start":
        cast();
        say("mira", summonLine("nixie", { name: "Vida", m }));
        break;
      case "qa-try":
        say(`qa:${m}`, line("nixie", "qa-try", { task, input: e.input }));
        break;
      case "qa-find":
        app.crossAt.set(task, app.t);
        soundAt(task, "finding");
        say(`qa:${m}`, line("nixie", "found", { task, demo: true, title: shortTitle(task) }));
        break;
      case "qa-done":
        say(`qa:${m}`, line("nixie", e.n ? "qa-done-found" : "qa-done", { m, n: e.n }));
        if (e.last) app.mirAt = app.t + 1.5;
        break;
      case "tour":
        toast(`Demo: you toured ${m}, so its pieces get their full paint.`, "tip");
        break;
      default:
    }
  }
}

// Live: the lines come from the differences between two answers of /state.json, and from nothing else.
function diffLive(previous, next) {
  const before = new Map((previous.inFlight ?? []).map((e) => [e.taskId, e.role]));
  const after = new Map((next.inFlight ?? []).map((e) => [e.taskId, e.role]));
  const names = crewNames(next.inFlight);
  for (const [taskId, role] of after) {
    if (before.get(taskId) === role) continue;
    if (WORKER_ROLES.includes(role)) {
      cast();
      const robot = ROBOT_BY_ROLE[role];
      say("mira", summonLine(robot, { name: names.get(taskId) ?? CREW[robot].name, task: taskId }));
    } else if (role === "landing") {
      soundAt(taskId, "landed");
      say("mira", line("mira", "landed", { task: taskId }));
    }
  }
  for (const [taskId, role] of before) {
    if (after.get(taskId) === role) continue;
    const status = displayStatus(findTask(next, taskId)?.task);
    const robot = ROBOT_BY_ROLE[role];
    const id = `task:${taskId}:${robot}`;
    if (role === "implementer") {
      if (status === "BLOCKED") say(id, line("bram", "blocked", { task: taskId }));
      else if (status !== "TODO" && status !== "BUILDING") say(id, line("bram", "built", { task: taskId }));
    } else if (role === "verifier") {
      if (status === "REWORK") {
        app.crossAt.set(taskId, app.t);
        soundAt(taskId, "finding");
        say(id, line("toma", "verdict-fail", { task: taskId }));
      } else if (status === "QA" || status === "DONE") say(id, line("toma", "verdict-pass", { task: taskId }));
    } else if (role === "reworker") say(id, line("mendel", "mended", { task: taskId }));
  }
  for (const milestone of next.milestones ?? []) {
    const was = (previous.milestones ?? []).find((m) => m.id === milestone.id)?.qa?.state ?? null;
    const now = milestone.qa?.state ?? null;
    if (now === "working" && was !== "working") {
      cast();
      say("mira", summonLine("nixie", { name: "Vida", m: milestone.id }));
    }
    if (was === "working" && now === "done") say(`qa:${milestone.id}`, line("nixie", milestone.qa.findings ? "qa-done-found" : "qa-done", { m: milestone.id, n: milestone.qa.findings }));
  }
}

// ---------------------------------------------------------------- actors

function laneOrder(milestone) {
  return [...(milestone.tasks ?? [])].sort((a, b) => (a.wave ?? 1) - (b.wave ?? 1) || a.id.localeCompare(b.id, "en", { numeric: true }));
}

function desiredActors(state) {
  const world = app.world;
  const list = [];
  if (!world || !state) return list;
  const sim = state.sim ?? null;
  const names = crewNames(state.inFlight);
  for (const entry of state.inFlight ?? []) {
    if (!WORKER_ROLES.includes(entry.role)) continue;
    const at = findLot(world, entry.taskId);
    if (!at) continue;
    const robot = ROBOT_BY_ROLE[entry.role];
    const spot = workSpot(at.lot);
    list.push({ id: `task:${entry.taskId}:${robot}`, robot, x: spot.x, y: spot.y, flipX: true, name: names.get(entry.taskId) ?? CREW[robot].name, taskId: entry.taskId, mode: "work", runsOn: entry.provider || entry.model ? { provider: entry.provider, model: entry.model } : null, arrived: sim ? Boolean(sim.tasks?.[entry.taskId]?.arrived) : null });
  }
  const walking = (state.milestones ?? []).filter((m) => m.qa?.state === "working");
  walking.forEach((milestone, index) => {
    const order = laneOrder(milestone);
    if (!order.length) return;
    let taskId;
    let mode = "work";
    let arrived = null;
    if (sim?.qa && sim.milestoneId === milestone.id) {
      taskId = sim.qa.taskId ?? order[order.length - 1].id;
      mode = sim.qa.mode === "look" ? "work" : "walk";
      arrived = sim.qa.arrived;
    } else taskId = order[Math.floor(app.t / 5) % order.length].id;
    const at = findLot(world, taskId);
    if (!at) return;
    const spot = lookSpot(at.lot);
    list.push({ id: `qa:${milestone.id}`, robot: "nixie", x: spot.x, y: spot.y, flipX: false, name: walking.length > 1 ? `Vida ${index + 1}` : "Vida", taskId, milestoneId: milestone.id, mode, arrived, alert: Boolean(sim?.qa?.alert) });
  });
  if (sim?.check?.state === "working" && sim.check.taskId) {
    const at = findLot(world, sim.check.taskId);
    if (at) {
      const spot = lookSpot(at.lot);
      list.push({ id: `check:${sim.milestoneId}`, robot: "toma", x: spot.x, y: spot.y, flipX: false, name: "Toma", taskId: sim.check.taskId, milestoneId: sim.milestoneId, mode: sim.check.mode === "look" ? "work" : "walk", arrived: sim.check.arrived });
    }
  }
  const present = new Set(list.map((a) => a.robot));
  for (const robot of ["bram", "toma", "nixie", "mendel"]) {
    const spot = world.dock[robot];
    if (spot && !present.has(robot)) list.push({ id: `dock:${robot}`, robot, x: spot.x, y: spot.y, flipX: false, name: null, mode: "idle", dock: true });
  }
  if (world.stand) list.push({ id: "mira", robot: "mira", x: world.stand.x, y: world.stand.y, flipX: false, name: "Sveta", mode: "mira" });
  return list;
}

function syncActors(dt) {
  const state = shown();
  const desired = desiredActors(state);
  const instant = app.firstSync || app.reduced;
  const seen = new Set();
  for (const d of desired) {
    seen.add(d.id);
    let a = app.actors.get(d.id);
    if (!a) {
      const beams = !instant && d.mode !== "mira" && !d.dock;
      a = { ...d, state: beams ? "beam" : "here", since: app.t, alpha: beams ? 0 : 1, phase: art.hashString(d.id) % 97 };
      if (d.dock && !instant) {
        a.state = "fadein";
        a.alpha = 0;
      }
      app.actors.set(d.id, a);
      if (beams) sound.play("beam", { at: a });
      continue;
    }
    Object.assign(a, { name: d.name, runsOn: d.runsOn ?? null, taskId: d.taskId, mode: d.mode, alert: d.alert, arrived: d.arrived, flipX: a.state === "walk" ? a.flipX : d.flipX });
    if (a.state === "leave") Object.assign(a, { state: "here", alpha: 1 });
    if (Math.abs(a.x - d.x) > 0.5 || Math.abs(a.y - d.y) > 0.5) {
      if (app.reduced) Object.assign(a, { x: d.x, y: d.y });
      else if (a.state !== "beam" && (a.tx !== d.x || a.ty !== d.y || a.state !== "walk")) setOut(a, d);
    }
  }
  for (const a of app.actors.values()) {
    if (seen.has(a.id) || a.state === "leave") continue;
    if (instant) app.actors.delete(a.id);
    else Object.assign(a, { state: "leave", since: app.t, name: a.dock ? null : a.name });
  }
  for (const a of [...app.actors.values()]) updateActor(a, dt);
  app.firstSync = false;
}

// Robots walk the streets: around houses, not through them. When it's too far to walk, they beam over.
function setOut(a, to) {
  const path = route(a, to);
  Object.assign(a, { tx: to.x, ty: to.y });
  if (!path) {
    Object.assign(a, { x: to.x, y: to.y, state: "beam", since: app.t, alpha: 0 });
    return;
  }
  let length = 0;
  let at = a;
  for (const p of path) {
    length += Math.hypot(p.x - at.x, p.y - at.y);
    at = p;
  }
  Object.assign(a, { state: "walk", path: path.map((p) => ({ ...p })), speed: Math.max(ROBOT_SPEED, Math.min(150, length / 1.3)) });
}

const ROUTE_LIMIT = 40; // tiles
function route(from, to) {
  const world = app.world;
  const W = world.tilesW;
  const tile = (p) => Math.floor((p.y - 2) / TILE) * W + Math.floor(p.x / TILE);
  const start = tile(from);
  const goal = tile(to);
  if (start === goal) return [{ x: to.x, y: to.y }];
  const key = `${start}:${goal}`;
  if (!app.routes.has(key)) app.routes.set(key, search(world, start, goal));
  const tiles = app.routes.get(key);
  return tiles && [...tiles.slice(1, -1).map((i) => ({ x: (i % W) * TILE + 8, y: Math.floor(i / W) * TILE + 10 })), { x: to.x, y: to.y }];
}

// Breadth first over the free tiles, no cutting corners. The start and the goal may be marked solid (a robot at a bench).
function search(world, start, goal) {
  const W = world.tilesW;
  const before = new Map([[start, null]]);
  let edge = [start];
  for (let depth = 0; edge.length && depth < ROUTE_LIMIT; depth += 1) {
    const next = [];
    for (const at of edge) {
      for (const step of [1, -1, W, -W]) {
        const to = at + step;
        if (before.has(to) || (world.solid[to] !== 0 && to !== goal)) continue;
        before.set(to, at);
        if (to === goal) {
          const path = [];
          for (let i = goal; i !== null; i = before.get(i)) path.unshift(i);
          return path;
        }
        next.push(to);
      }
    }
    edge = next;
  }
  return null;
}

function updateActor(a, dt) {
  const age = app.t - a.since;
  if (a.state === "beam") {
    const done = a.arrived === true || (a.arrived === null && age >= BEAM_SECONDS) || age >= BEAM_SECONDS * 3;
    a.beam = Math.min(1, age / BEAM_SECONDS);
    a.alpha = Math.max(0, Math.min(1, (age - BEAM_SECONDS * 0.45) / (BEAM_SECONDS * 0.4)));
    if (done && age >= 0.6) {
      const hopped = a.landed;
      Object.assign(a, { state: "here", alpha: 1, beam: null, landed: true });
      if (hopped) return;
      if (!app.sim && a.taskId && a.mode === "work" && a.robot !== "nixie") say(a.id, line(a.robot, "start", { task: a.taskId, title: shortTitle(a.taskId) }));
    }
  } else if (a.state === "fadein") {
    a.alpha = Math.min(1, age / 0.6);
    if (a.alpha >= 1) a.state = "here";
  } else if (a.state === "walk") {
    let stepLen = a.speed * dt;
    while (stepLen > 0) {
      const point = a.path[0];
      if (!point) {
        Object.assign(a, { x: a.tx, y: a.ty, state: "here" });
        break;
      }
      const dx = point.x - a.x;
      const dy = point.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 1) a.flipX = dx > 0;
      if (dist <= stepLen) {
        Object.assign(a, point);
        a.path.shift();
        stepLen -= dist;
      } else {
        a.x += (dx / dist) * stepLen;
        a.y += (dy / dist) * stepLen;
        stepLen = 0;
      }
    }
  } else if (a.state === "leave") {
    if (a.dock) {
      a.alpha = Math.max(0, 1 - age / 0.6);
      if (age >= 0.6) app.actors.delete(a.id);
      return;
    }
    if (age < 0.6) {
      a.y += 16 * dt;
      a.beam = null;
    } else {
      a.beam = Math.min(1, 0.5 + (age - 0.6) / 1.6);
      a.alpha = Math.max(0, 1 - (age - 0.6) / 0.8);
    }
    if (age >= 1.6) app.actors.delete(a.id);
  }
}

function frameFor(a) {
  const t = app.t + a.phase;
  if (app.reduced) return a.mode === "work" && a.state === "here" ? "work" : "rest";
  if (a.state === "walk" || (a.state === "leave" && app.t - a.since < 0.6)) return Math.floor(t * 6) % 2 ? "tap" : "rest";
  if (a.robot === "mira") {
    if (app.castUntil > app.t || (app.mirAt && app.t - app.mirAt < 2)) return Math.floor(t * 3) % 2 ? "work" : "work2";
    if ((shown()?.inFlight ?? []).length) return Math.floor(t * 0.7) % 6 === 0 ? "talk" : Math.floor(t * 4) % 23 === 0 ? "blink" : "rest";
  }
  if (a.mode === "work" && a.state === "here") {
    if (a.alert) return Math.floor(t * 6) % 2 ? "talk" : "talk2";
    const rate = { bram: 2.6, toma: 0.8, mendel: 3.5, nixie: 1.4 }[a.robot] ?? 1;
    return Math.floor(t * rate) % 2 ? "work" : "work2";
  }
  const cycle = t % 11;
  if (cycle < 0.15 || (cycle > 5 && cycle < 5.15)) return "blink";
  if (cycle > 7 && cycle < 8.6) return cycle < 7.4 || cycle > 8.2 ? "mid" : "sip";
  if (cycle > 2 && cycle < 3.2) return Math.floor(t * 3) % 2 ? "tap" : "rest";
  return Math.floor(t * 1.1) % 2 ? "breathe" : "rest";
}

const TOOL = { bram: "hammer", toma: "lens", mendel: "wrench", nixie: "staff" };

// ---------------------------------------------------------------- the owner walking

// A person's feet: 8 px wide, 4 deep. The points lie closer than the mask's cells (4 px), so nothing slips between them.
const FEET = [-4, 0, 3].flatMap((dx) => [[dx, -3], [dx, 0]]);
const blocked = (x, y) => FEET.some(([dx, dy]) => blockedAt(app.world, x + dx, y + dy));

function readInput() {
  const keys = app.script ? app.script.keys : app.keys;
  const held = (...codes) => codes.some((code) => keys.has(code));
  return { dx: (held("ArrowRight", "KeyD") ? 1 : 0) - (held("ArrowLeft", "KeyA") ? 1 : 0), dy: (held("ArrowDown", "KeyS") ? 1 : 0) - (held("ArrowUp", "KeyW") ? 1 : 0), boost: held("ShiftLeft", "ShiftRight") };
}

function movePlayer(dt, input) {
  const p = app.player;
  if (!p) return;
  if (app.follow && !app.script && (input.dx || input.dy)) app.follow = false;
  const climbing = play.climbing(p);
  const carrying = Boolean(play.save.hand) || howto.holding() || Boolean(app.monument?.carrying?.());
  const before = { x: p.x, y: p.y };
  const step = stepOnFoot(p, input, dt, { place: app.world.biome, climbing, carrying, blocked: (x, y) => blocked(x, y) || app.traffic?.hits(x, y, 5, before) });
  // every footstep is heard as the foot comes down in the picture
  if (step.foot !== null) sound.step(footing(app.world.biome, surfaceAt(p), { climbing }), { gait: carrying ? "heavy" : input.boost ? "run" : "walk", foot: step.foot, soft: step.soft ? 0.45 : 1 });
  if (step.landed && !app.reduced) app.fx.push({ kind: "smoke", x: Math.round(p.x), y: Math.round(p.y) + 1, born: app.t, life: 0.5 });
}

const surfaceAt = ({ x, y }) => app.world.surface?.[Math.floor((y - 1) / TILE) * app.world.tilesW + Math.floor(x / TILE)];

function pose() {
  const p = app.player;
  const carrying = Boolean(play.save.hand) || howto.holding();
  if (play.cheerUntil > app.t && !p.moving) return { pose: "cheer", dir: "down", step: app.reduced ? 0 : Math.floor(app.t * 6) % 4 };
  const climbing = play.climbing(p);
  if (carrying) return { pose: p.moving ? "carrywalk" : "carry", dir: climbing ? "up" : p.dir, step: p.moving ? p.step : idle() };
  if (climbing) return { pose: "climb", dir: "up", step: p.moving ? p.step : 0 };
  return { pose: p.moving ? "walk" : "stand", dir: p.dir, step: p.moving ? p.step : idle() };
}
const idle = () => (app.reduced ? 0 : idleStep(app.t));

function teleport(x, y) {
  if (!app.player) return;
  if (play.riding) play.getOff();
  Object.assign(app.player, { x, y, dir: "down" });
  if (!app.reduced) app.fx.push({ kind: "beam", x, y, born: app.t, color: "#fff1a8", life: 1.2 });
}

// ---------------------------------------------------------------- what the owner stands at

function nearestTarget() {
  const p = app.player;
  const world = app.world;
  if (!p || !world) return null;
  const px = p.x;
  const py = p.y - 6;
  let best = null;
  const consider = (target, d) => {
    if (d < (best?.d ?? Infinity)) best = { ...target, d };
  };
  for (const a of app.actors.values()) {
    if (a.state === "leave" || a.alpha === 0) continue;
    const d = Math.hypot(a.x - px, a.y - 8 - py) - 6;
    if (d < 22) consider({ type: "robot", robot: a.robot, taskId: a.mode === "work" ? a.taskId : null, name: a.name ?? CREW[a.robot].name, milestoneId: a.milestoneId, actorId: a.id }, d);
  }
  for (const yard of world.yards) for (const lot of yard.lots) {
    if (px < lot.x - 4 || px > lot.x + 68 || py < lot.y - 6 || py > lot.y + 76) continue;
    consider({ type: "lot", taskId: lot.taskId }, Math.hypot(lot.x + 32 - px, lot.y + 40 - py) * 0.6 + 4);
  }
  if (!play.riding) folk.near(px, py, consider);
  const animal = play.riding ? null : app.animals?.near(p.x, p.y, 20);
  if (animal) consider({ type: "animal", id: animal.id, name: animal.name, species: animal.species }, Math.hypot(animal.x - p.x, animal.y - p.y));
  if (world.site && !play.riding) {
    const plans = { x: world.site.x + SITE.plans.x + SITE.plans.w / 2, y: world.site.y + SITE.plans.y + SITE.plans.h };
    const d = Math.hypot(plans.x - px, plans.y - py);
    if (d < 30) consider({ type: "thing", id: "site", spot: "plans" }, d * 0.5);
    else if (play.onSite(p)) consider({ type: "thing", id: "site" }, 60);
  }
  for (const thing of world.things) {
    const boxes = thing.solids?.length ? thing.solids : [{ x: 0, y: 0, w: thing.w, h: thing.h }];
    for (const r of boxes) {
      const x0 = thing.x + r.x - 12;
      const y0 = thing.y + r.y - 12;
      const x1 = thing.x + r.x + r.w + 12;
      const y1 = thing.y + r.y + r.h + 14;
      if (px < x0 || px > x1 || py < y0 || py > y1) continue;
      const dx = Math.max(thing.x + r.x - px, 0, px - (thing.x + r.x + r.w));
      const dy = Math.max(thing.y + r.y - py, 0, py - (thing.y + r.y + r.h));
      // whoever walks up to Sveta's stand has come to him
      consider(thing.kind === "stand" ? { type: "robot", robot: "mira", taskId: null, name: CREW.mira.name, actorId: "mira" } : { type: "thing", id: thing.id }, Math.hypot(dx, dy) + 6);
    }
  }
  return best;
}

function targetLabel(target) {
  if (!target) return null;
  if (target.type === "robot") return target.taskId ? `${target.name} · ${target.taskId}` : target.name;
  if (target.type === "folk") return target.label ?? `${target.name}, ${target.job}`; // a label: the door of somebody who sleeps
  if (target.type === "animal") return target.name;
  if (target.type === "lot") {
    const task = findTask(shown(), target.taskId)?.task;
    return `${target.taskId} ${task?.title ?? ""}`.trim();
  }
  if (target.id === "site") return app.blueprint?.name ?? "The site";
  return app.world.things.find((t) => t.id === target.id)?.title ?? target.id;
}

// ---------------------------------------------------------------- conversations

const thingOf = (target) => (target?.type === "thing" ? app.world?.things.find((t) => t.id === target.id) ?? null : null);
const isSignpost = (target) => thingOf(target)?.kind === "wayout";

function openTalk(target) {
  if (!app.world) return;
  if (isSignpost(target)) return openPlaces(); // it has one thing to say
  if (target.type === "animal") return pet(target);
  const exit = exitOf(target);
  if (exit) return asksByItself(exit) && exit.kind !== "sea" ? openPlaces({ route: exit.route }) : leaveBy(exit); // the ferry goes when you do
  const state = shown();
  let extra = {};
  if (target.type === "robot" && target.taskId && state?.sim?.tasks?.[target.taskId]) {
    const s = state.sim.tasks[target.taskId];
    extra = { acCount: s.acCount, failedAc: s.failedAc, fromQa: s.fromQa };
  }
  if (target.id === "site") extra = { build: buildFacts() };
  if (thingOf(target)?.kind === "plotsign") extra = { guest: app.guest?.build ?? null };
  if (["worksign", "materials"].includes(thingOf(target)?.kind)) extra = { monument: app.monument?.progress() ?? null };
  const conv = target.type === "folk" ? folk.talk(target) : conversation({ ...target, ...extra }, app.world, state, app.model, { name: app.name }, { realState: app.real, demo: app.mode === "demo" });
  if (!conv) return; // they have just jumped aside
  sound.play("open");
  if (target.type === "folk") folk.speak(conv.lines[0], { box: true });
  if (target.type === "robot") sound.talk(target.robot, conv.lines[0] ?? "", { box: true });
  app.dialogue = { ...conv, target, page: 0, typed: app.reduced ? Infinity : 0, choice: 0, ask: null, runsOn: target.type === "robot" ? modelFor(target) : null };
  el.live.textContent = `${conv.speaker}: ${conv.lines.join(" ")}`;
  el.askBar.hidden = true;
}

function buildFacts() {
  const p = play.progress();
  const b = app.blueprint;
  return b ? { name: b.name, what: b.what, why: b.why, drawn: Boolean(app.drawn), broken: app.drawingErrors.length > 0, placed: p.placed, total: p.total, ready: p.ready.length, milestones: p.milestones } : null;
}

function closeTalk(sayBye = false) {
  const d = app.dialogue;
  app.dialogue = null;
  el.askBar.hidden = true;
  el.sayBar.hidden = true;
  sound.hush();
  canvas.focus();
  if (d?.target?.type === "folk") folk.close(sayBye);
  if (sayBye && d?.target?.type === "robot") {
    const actor = d.target.actorId ?? (d.target.robot === "mira" ? "mira" : null);
    if (actor) say(actor, line(d.target.robot, "bye", { cmd: nextCommand(app.real, app.model).command }));
  }
}

function copyPrompt(prompt) {
  if (!navigator.clipboard?.writeText) return;
  navigator.clipboard.writeText(prompt).then(
    () => {
      if (app.dialogue?.ask) app.dialogue.ask.copied = true;
    },
    () => {},
  );
}

function dialogueKey(code) {
  const d = app.dialogue;
  if (!d) return;
  if (code === "Escape") return closeTalk();
  if (d.ask) {
    if (["Space", "Enter", "KeyE"].includes(code)) closeTalk();
    return;
  }
  const page = d.lines[d.page] ?? "";
  const typedAll = d.typed >= page.length;
  const last = d.page >= d.lines.length - 1;
  const up = code === "ArrowUp" || code === "KeyW";
  if (up || code === "ArrowDown" || code === "KeyS") {
    if (d.options.length) d.choice = (d.choice + (up ? d.options.length - 1 : 1)) % d.options.length;
    if (typedAll && last && d.options.length > 1) sound.play("tick");
  } else if (["Space", "Enter", "KeyE"].includes(code)) {
    if (!typedAll) {
      d.typed = Infinity;
      sound.hush();
    } else if (!last) {
      d.page += 1;
      d.typed = app.reduced ? Infinity : 0;
      if (d.target.type === "robot") sound.talk(d.target.robot, d.lines[d.page] ?? "", { box: true });
      if (d.target.type === "folk") folk.speak(d.lines[d.page] ?? "", { box: true });
    } else {
      sound.play("choose");
      choose(d.options[d.choice]);
    }
  }
}

function choose(option) {
  if (!option) return closeTalk();
  if (option.action === "bye") return closeTalk(true);
  if (option.action === "say") return openSay();
  if (option.action === "chat") return openChat(option.who, aboutOf(app.dialogue.target));
  if (option.action === "places") return openPlaces();
  if (option.action === "blueprint") {
    closeTalk();
    return setView(4);
  }
  if (option.action === "draw") {
    closeTalk();
    return drawBlueprint();
  }
  if (option.action === "ask") {
    app.dialogue.ask = { prompt: option.prompt, note: option.note, copied: false };
    el.askPrompt.value = option.prompt;
    el.askBar.hidden = false;
    el.askPrompt.select();
    copyPrompt(option.prompt);
    return;
  }
  if (option.next) openTalk({ ...app.dialogue.target, topic: option.next });
}

// ---------------------------------------------------------------- your own words to a townsperson

function openSay() {
  const d = app.dialogue;
  Object.assign(d, { options: [], choice: 0 });
  const { name } = d.target;
  el.sayBar.querySelector("label").textContent = `Say to ${name}:`;
  // in the lower part of the dialogue box, whatever the window's size
  const box = canvas.getBoundingClientRect();
  el.sayBar.style.bottom = `${Math.round(window.innerHeight - box.bottom + (box.height / VIEW.h) * 9)}px`;
  el.sayText.value = "";
  el.sayText.disabled = false;
  el.sayBar.hidden = false;
  el.sayText.focus();
}

el.sayBar.addEventListener("submit", async (event) => {
  event.preventDefault();
  const d = app.dialogue;
  const text = el.sayText.value.trim();
  if (!text || !d || el.sayText.disabled) return;
  el.sayText.value = "";
  el.sayText.disabled = true;
  Object.assign(d, { lines: ["Hm…"], page: 0, typed: app.reduced ? Infinity : 0 });
  const line = await folk.reply(text);
  if (app.dialogue !== d || !line) return;
  Object.assign(d, { lines: [line], page: 0, typed: app.reduced ? Infinity : 0 });
  el.live.textContent = `${d.speaker}: ${line}`;
  folk.speak(line, { box: true });
  el.sayText.disabled = false;
  if (!el.sayBar.hidden) el.sayText.focus();
});

async function setFolkModel(on) {
  folk.model.on = on;
  writeLocal(FOLK_KEY, on ? "on" : "off");
  showFolk();
  if (on) await folk.look();
  showFolk();
}
function showFolk() {
  el.folk.textContent = folk.model.on ? "Free talk on" : "Free talk off";
  el.folk.setAttribute("aria-pressed", String(folk.model.on));
  el.folkLine.textContent = folk.status();
}

// Sveta draws the project's own blueprint. It takes a few minutes; the city changes when docs/plan/blueprint.json does.
async function drawBlueprint() {
  if (app.thinking.has("mira")) return;
  app.thinking.add("mira");
  toast("Sveta is reading the plan and drawing. This takes a few minutes; keep playing.", "tip");
  try {
    let result = null;
    await api.drawBlueprint({ replace: Boolean(app.drawn || app.drawingErrors.length) }, (event) => {
      if (event.type === "blueprint") result = event.blueprint;
      else if (event.type === "error") throw new Error([event.message, event.hint].filter(Boolean).join(" "));
    });
    if (!result) throw new Error("No drawing came back.");
    await pollDocs();
    app.banner = { title: result.name, sub: "your blueprint is ready: press B", born: app.t, life: 5 };
    sound.play("part");
  } catch (error) {
    toast(`The blueprint didn't work out: ${error.message}`, "warn");
  } finally {
    app.thinking.delete("mira");
  }
}

// Which tool and model a robot runs on: what its run says, else the crew's settings, else the agent files.
function modelFor(actor) {
  return actor.runsOn ?? app.session?.crew?.[actor.robot] ?? app.real?.crew?.[actor.robot] ?? null;
}

// ---------------------------------------------------------------- views and keys

function setView(view) {
  if (view !== app.view) sound.play(view === 4 ? "paper" : view === 3 ? "back" : "map");
  if (view === 5 && app.view !== 5) collection.open();
  app.view = view;
  if (view === 2) {
    const index = yardIndexAt(app.player);
    app.yardCursor = index >= 0 ? index : app.yardCursor;
    app.laneCursor = 0;
  }
  if (view === 1) {
    const index = yardIndexAt(app.player);
    app.mapCursor = index >= 0 ? index : nearestStop();
  }
}

function yardIndexAt(point) {
  if (!app.world || !point) return -1;
  const yards = app.world.yards;
  const inside = yards.findIndex((y) => point.x >= y.rect.x && point.x <= y.rect.x + y.rect.w && point.y >= y.rect.y && point.y <= y.rect.y + y.rect.h);
  if (inside >= 0) return inside;
  let best = -1;
  let bestD = Infinity;
  yards.forEach((y, i) => {
    const d = Math.hypot(y.rect.x + y.rect.w / 2 - point.x, y.rect.y - point.y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  return best;
}

// The map's places: the districts, and after them the signpost.
function nearestStop() {
  const far = ({ x, y }) => Math.hypot(x - (app.player?.x ?? 0), y - (app.player?.y ?? 0));
  const stops = app.world ? mapStops(app.world, mapInfo()) : [];
  return stops.reduce((best, stop, i) => (far(stop) < far(stops[best]) ? i : best), 0);
}
const mapInfo = () => ({ cursor: app.mapCursor, zoom: app.mapZoom, found: app.found, player: app.player });
function chooseOnMap(index) {
  const stop = mapStops(app.world, mapInfo())[index];
  if (!stop) return;
  app.mapCursor = index;
  if (stop.kind === "yard") return goToYard(stop.yard);
  if (stop.kind === "signpost") return openPlaces();
  teleport(...freeSpot(stop.x, stop.y));
  setView(3);
}

function goToYard(index, laneIndex = null) {
  const yard = app.world?.yards[index];
  if (!yard) return;
  if (laneIndex != null && yard.lanes[laneIndex]) {
    const sign = app.world.things.find((t) => t.id === `lanesign:${yard.lanes[laneIndex].key}`);
    const lot = yard.lots.find((l) => l.laneKey === yard.lanes[laneIndex].key);
    if (sign) teleport(...freeSpot(sign.x + 16, sign.y + 32));
    else if (lot) teleport(...freeSpot(lot.x + 32, lot.y + 66));
  }
  else teleport(...freeSpot(yard.sign.x + 24, yard.sign.y + 52));
  setView(3);
}

// The nearest place to (x, y) where the owner can stand.
function freeSpot(x, y) {
  for (let r = 0; r < 160; r += 8) for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    if (!blocked(x + Math.cos(a) * r, y + Math.sin(a) * r)) return [Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r)];
  }
  return [app.world.spawn.x, app.world.spawn.y];
}

// A key that opened a window and is still held must not type into it.
const heldInGame = new Set();
window.addEventListener("keydown", (event) => {
  if (!event.repeat) heldInGame.delete(event.code);
  if (windowOpen() && event.repeat && heldInGame.has(event.code)) event.preventDefault();
}, { capture: true });

window.addEventListener("keydown", (event) => {
  if (windowOpen()) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return; // the browser's, and a Mac never says when such a key goes up
  if (event.target === el.askPrompt && ["Space", "Enter", "Escape"].includes(event.code)) {
    event.preventDefault();
    return closeTalk();
  }
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || event.target instanceof HTMLTextAreaElement) {
    if (event.code === "Escape") canvas.focus();
    return;
  }
  if (event.target === el.sayText && event.code === "Escape") return closeTalk();
  const code = event.code;
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "Tab"].includes(code)) event.preventDefault();
  heldInGame.add(code);
  if (event.repeat && !code.startsWith("Arrow")) return;
  if (code === "KeyF" && !app.dialogue) return toggleFull();
  if (code === "KeyN" && !app.dialogue) return toggleSound();
  if (app.title) {
    if (code === "Space" || code === "Enter") begin();
    return;
  }
  if (app.journey) {
    if (["Space", "Enter", "Escape"].includes(code) && !app.journey.change) app.journey.skip();
    return;
  }
  if (code === "Tab") {
    el.panel.hidden = !el.panel.hidden;
    sound.play(el.panel.hidden ? "back" : "open");
    renderPanel(true);
    return;
  }
  if (app.dialogue) return dialogueKey(code);
  if (code === "Escape") {
    if (!closeTop() && !app.follow && fullScreen.isOn()) void fullScreen.leave();
    app.follow = false;
    return;
  }
  if (code === "Digit1") return setView(1);
  if (code === "Digit2") return setView(2);
  if (code === "Digit3") return setView(3);
  if (code === "KeyB") return setView(app.view === 4 ? 3 : 4);
  if (code === "KeyM") return setView(app.view === 1 ? 3 : 1);
  if (code === "KeyC") return setView(app.view === 5 ? 3 : 5);
  if (code === "KeyH") return showHowTo();
  if (code === "KeyG") {
    app.follow = !app.follow;
    return;
  }
  if (app.view !== 3 && code.startsWith("Arrow")) sound.play("tick");
  if (app.view === 5) return void collection.key(code);
  if (app.view === 4) {
    const n = play.cut?.zones.length ?? 0;
    if (n && ["ArrowRight", "ArrowDown"].includes(code)) app.sheetCursor = (app.sheetCursor + 1) % n;
    if (n && ["ArrowLeft", "ArrowUp"].includes(code)) app.sheetCursor = (app.sheetCursor + n - 1) % n;
    if (code === "Enter" || code === "Space") setView(3);
    return;
  }
  if (app.view === 1) {
    const to = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[code];
    if (to) app.mapCursor = mapNext(app.world, mapInfo(), ...to);
    if (code === "KeyZ") app.mapZoom = app.mapZoom === 2 ? 1 : 2;
    if (code === "Enter" || code === "Space") chooseOnMap(app.mapCursor);
    return;
  }
  if (app.view === 2) {
    const n = app.world?.yards.length ?? 0;
    if (!n) return;
    const lanes = app.world.yards[app.yardCursor]?.lanes.length ?? 0;
    if (code === "ArrowLeft") app.yardCursor = (app.yardCursor + n - 1) % n;
    if (code === "ArrowRight") app.yardCursor = (app.yardCursor + 1) % n;
    if (code === "ArrowUp" && lanes) app.laneCursor = (app.laneCursor + lanes - 1) % lanes;
    if (code === "ArrowDown" && lanes) app.laneCursor = (app.laneCursor + 1) % lanes;
    if (code === "Enter" || code === "Space") goToYard(app.yardCursor, lanes ? app.laneCursor : null);
    return;
  }
  if (code === "KeyT") {
    event.preventDefault(); // or the "t" lands in the chat's text box
    const near = nearestTarget();
    return openChat(near?.type === "robot" ? near.robot : "mira");
  }
  if (code === "KeyP") {
    event.preventDefault();
    return openPlaces();
  }
  if (code === "KeyR") return play.toggleRide();
  if (code === "KeyV") return play.whistle();
  if (code === "KeyX") return howto.drop() || play.dropDown();
  if (code === "Space" || code === "Enter") {
    const lesson = howto.action();
    if (lesson && (code === "Space" || lesson.quiet)) return lesson.run();
  }
  if (code === "Space") {
    const action = spaceAction();
    if (action) return action.run();
  }
  if (["Space", "Enter", "KeyE"].includes(code)) {
    const target = nearestTarget();
    if (target && !play.riding) openTalk(target);
    return;
  }
  app.keys.add(code);
});
window.addEventListener("keyup", (event) => {
  app.keys.delete(event.code);
  heldInGame.delete(event.code);
  if (event.key === "Meta") app.keys.clear();
});
window.addEventListener("blur", () => (app.keys.clear(), heldInGame.clear()));
reducedQuery.addEventListener?.("change", () => {
  app.reduced = reducedQuery.matches;
});

// ---------------------------------------------------------------- the title, and full screen

const fullScreen = createFullScreen({ closeTop, onChange: () => showFull() });
const wantsFull = () => fullScreen.possible && readLocal(FULL_KEY) !== "off";

// Closes what's on top, one thing at a time. False when there was nothing but the world.
function closeTop() {
  if (chat.isOpen()) chat.close();
  else if (card.isOpen()) card.close();
  else if (places.isOpen()) places.close();
  else if (app.dialogue) closeTalk();
  else if (!el.panel.hidden) el.panel.hidden = true;
  else if (app.view === 5 && collection.back()) return true;
  else if (app.view !== 3) setView(3);
  else return false;
  return true;
}

function showFull() {
  el.full.textContent = fullScreen.isOn() ? "Leave full screen" : "Full screen";
}

// On the title F only says how the game will open; after that it goes in and out.
async function toggleFull() {
  if (app.title) return writeLocal(FULL_KEY, wantsFull() ? "off" : "on");
  const on = !fullScreen.isOn();
  writeLocal(FULL_KEY, on ? "on" : "off");
  if (!on) return fullScreen.leave();
  if (!(await fullScreen.enter())) toast("This window can't go full screen. Open the address in your browser.", "warn");
  return null;
}

// The first key press: the only moment a browser lets a page go full screen and make a sound.
function begin() {
  if (!app.title) return;
  app.title = false;
  sound.allow();
  sound.play("begin");
  if (wantsFull()) void fullScreen.enter();
  app.frame = undefined;
  if (app.askCard) card.open(null);
  else arrive();
  canvas.focus();
}

// ---------------------------------------------------------------- the scene for this frame

function buildScene(target) {
  const state = shown();
  const world = app.world;
  const sim = state?.sim ?? null;
  const lots = new Map();
  const progress = new Map();
  for (const milestone of state?.milestones ?? []) for (const task of milestone.tasks ?? []) {
    const status = displayStatus(task);
    let p = 0;
    if (sim?.tasks?.[task.id]) p = sim.tasks[task.id].progress;
    else if (status === "BUILDING") {
      if (!app.liveSince.has(task.id)) app.liveSince.set(task.id, app.t - 15);
      p = 0.9 * (1 - Math.exp(-(app.t - app.liveSince.get(task.id)) / 45));
    }
    if (status !== "BUILDING") app.liveSince.delete(task.id);
    progress.set(task.id, status === "BUILDING" ? p : 0.4);
    lots.set(task.id, {
      status,
      kind: task.kind,
      schemaChange: task.schemaChange,
      inFlight: Boolean(task.inFlight && WORKER_ROLES.includes(task.inFlight.role)),
      progress: p,
      landing: task.inFlight?.role === "landing",
      finding: task.qaFindings && milestone.qa?.state === "working",
      crossAt: app.crossAt.has(task.id) ? app.crossAt.get(task.id) - app.t + app.t : null,
    });
  }
  // the cross shows for 2.6 s after a failed check
  for (const [taskId, at] of app.crossAt) {
    const look = lots.get(taskId);
    if (look) look.crossAt = app.t - at < 2.6 ? at : null;
    if (app.t - at > 3) app.crossAt.delete(taskId);
  }
  const waiting = waitingForYou(app.real, app.model);
  const whoWaits = new Map(waiting.map((w) => [w.who, w]));
  const actors = [];
  for (const a of app.actors.values()) {
    let alert = a.alert;
    if (a.robot === "mira" && waiting.some((w) => ["mira", "checkpoint"].includes(w.who) || w.who.startsWith("yardsign:"))) alert = true;
    if (a.robot === "nixie" && whoWaits.has("nixie")) alert = true;
    if (a.taskId && whoWaits.has(`lot:${a.taskId}`)) alert = true;
    const near = app.player && Math.hypot(a.x - app.player.x, a.y - app.player.y) < 56;
    actors.push({ robot: a.robot, frame: frameFor(a), x: a.x, y: a.y, flipX: a.flipX, alpha: a.alpha, beam: a.beam ?? null, name: a.dock && !near ? null : a.name ?? CREW[a.robot].name, near, runsOn: modelFor(a), thinking: app.thinking.has(a.robot), alert, tool: a.mode === "work" && a.state === "here" ? TOOL[a.robot] : a.robot === "mira" && app.castUntil > app.t ? "motes" : null });
  }
  const alerts = [];
  for (const w of waiting) {
    if (w.who.startsWith("lot:")) {
      const at = findLot(world, w.who.slice(4));
      if (at) alerts.push({ x: at.lot.x + 32, y: at.lot.y - 13 });
    } else {
      const thing = world.things.find((t) => t.id === w.who);
      if (thing && !alerts.some((a) => a.id === thing.id)) alerts.push({ id: thing.id, x: thing.x + Math.floor(thing.w / 2), y: thing.y - 14 });
    }
  }
  const board = world.things.find((t) => t.kind === "board");
  if (board && waiting.length) alerts.push({ x: board.x + Math.floor(board.w / 2), y: board.y - 14 });
  // more than one district at work: a small Sveta marker at each, with the milestone
  const liveYards = new Set((state?.inFlight ?? []).map((e) => e.milestone).filter(Boolean));
  const markers = liveYards.size > 1 ? [...liveYards].map((id) => world.yards.find((y) => y.milestoneId === id)).filter(Boolean) : [];
  const conducting = (state?.inFlight ?? []).length > 0 || (state?.milestones ?? []).some((m) => m.qa?.state === "working");
  const fx = app.fx.map((f) => ({ ...f, t: ["beam", "heart"].includes(f.kind) ? (app.t - f.born) / f.life : app.t }));
  return { reducedMotion: app.reduced, lots, actors, alerts, markers, fx, conducting, highlightTaskId: target?.type === "lot" ? target.taskId : null, waiting };
}

// ---------------------------------------------------------------- drawing

function cached(key, w, h, paint) {
  let image = app.cache.get(key);
  if (image) {
    app.cache.delete(key); // the most recently used go last
    app.cache.set(key, image);
    return image;
  }
  const g = art.gridSurface(Math.max(1, w), Math.max(1, h));
  paint(g);
  image = toCanvas(g);
  if (app.cache.size > 2600) for (const k of [...app.cache.keys()].slice(0, 400)) app.cache.delete(k);
  app.cache.set(key, image);
  return image;
}

function toCanvas(g) {
  const c = document.createElement("canvas");
  c.width = g.w;
  c.height = g.h;
  c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(g.data.buffer), g.w, g.h), 0, 0);
  return c;
}

// The still ground, painted piece by piece as the owner gets there.
function drawGround(cx, cy) {
  const world = app.world;
  const x1 = Math.floor((cx + VIEW.w - 1) / CHUNK);
  const y1 = Math.floor((cy + VIEW.h - 1) / CHUNK);
  const lamps = lampsAt(world.biome, world.time.dark); // while it gets dark the lit ground fades in over the other one
  let budget = app.chunks.size ? CHUNKS_PER_FRAME : Infinity;
  const picture = (x, y, lit, wanted) => {
    const key = `${x},${y}${lit ? "" : ",out"}`;
    let image = app.chunks.get(key);
    if (!image && (wanted || budget > 0)) {
      budget -= 1;
      const g = art.gridSurface(CHUNK, CHUNK);
      paintCityChunk(g, world, x, y, { lamps: lit });
      image = toCanvas(g);
      if (app.chunks.size >= CHUNKS_KEPT) app.chunks.delete(app.chunks.keys().next().value);
      app.chunks.set(key, image);
    }
    return image;
  };
  const draw = (x, y, visible) => {
    if (x < 0 || y < 0 || x * CHUNK >= world.w || y * CHUNK >= world.h) return;
    const [out, lit] = [lamps < 1 && picture(x, y, false), lamps > 0 && picture(x, y, true)];
    if (!visible) return;
    const at = [x * CHUNK - cx, y * CHUNK - cy];
    if (out && lit) {
      ctx.drawImage(out, ...at);
      ctx.globalAlpha = lamps;
      ctx.drawImage(lit, ...at);
      ctx.globalAlpha = 1;
    } else ctx.drawImage(out || lit || picture(x, y, lamps > 0.5, true), ...at); // the other one follows, one a frame
  };
  for (let y = Math.floor(cy / CHUNK); y <= y1; y += 1) for (let x = Math.floor(cx / CHUNK); x <= x1; x += 1) draw(x, y, true);
  // one more a frame around the edge, so walking on never waits for paint
  if (budget > 0) for (let y = Math.floor(cy / CHUNK) - 1; y <= y1 + 1; y += 1) for (let x = Math.floor(cx / CHUNK) - 1; x <= x1 + 1; x += 1) if (budget > 0) draw(x, y, false);
}

// The chat covers the right side of a wide window: the owner then stands in the middle of what's left.
function middleOfView() {
  if (!chat.isOpen()) return VIEW.w / 2;
  const box = canvas.getBoundingClientRect();
  const free = Math.min(box.width, window.innerWidth - 656 - box.left);
  return free > box.width * 0.3 ? (free / box.width) * (VIEW.w / 2) : VIEW.w / 2;
}

function updateCamera(dt) {
  const world = app.world;
  let target = app.player;
  if (app.follow) {
    const a = app.actors.get(app.followAt) ?? [...app.actors.values()].find((x) => x.mode === "work");
    if (a) target = a;
  }
  if (!target) return;
  // behind the title the view drifts round the city's heart
  if (app.title && !app.reduced) target = { x: target.x + Math.sin(app.t * 0.07) * 150, y: target.y + Math.sin(app.t * 0.05 + 1) * 70 };
  // on a vehicle the view runs a little ahead
  const v = play.riding ? play.vehicles?.[play.riding] : null;
  const lead = v && !app.reduced ? { x: (v.vx ?? 0) * 0.28, y: (v.vy ?? 0) * 0.2 } : { x: 0, y: 0 };
  const clamp = (value, size, view) => (size < view ? Math.round((size - view) / 2) : Math.max(0, Math.min(size - view, value)));
  const want = { x: clamp(target.x + lead.x - middleOfView(), world.w, VIEW.w), y: clamp(target.y + lead.y - 10 - VIEW.h / 2, world.h, VIEW.h) };
  // at the site the whole build stays in the picture, as long as the owner does too
  const onSite = Boolean(world.site && target === app.player && play.onSite(target));
  if (onSite) {
    const top = world.site.build.y - 40;
    want.y = clamp(Math.max(target.y - (VIEW.h - 44), Math.min(want.y, top)), world.h, VIEW.h);
    const middle = world.site.build.x + world.site.build.w / 2 - middleOfView();
    want.x = clamp(middle + (want.x - middle) * 0.45, world.w, VIEW.w);
  }
  // the owner's own piece on its way up: the view looks up at it, as long as they stay in the picture
  const hung = target === app.player ? app.monument?.watch() : null;
  const looksUp = Boolean(hung && Math.hypot(hung.x - target.x, hung.y - target.y) < 420);
  if (looksUp) want.y = clamp(Math.max(target.y - (VIEW.h - 44), Math.min(want.y, hung.y - 50)), world.h, VIEW.h);
  const frame = `${onSite}:${looksUp}:${chat.isOpen()}`;
  if (frame !== app.frame) app.gliding = app.frame !== undefined;
  app.frame = frame;
  const far = Math.hypot(want.x - app.cam.x, want.y - app.cam.y) > VIEW.w;
  if ((app.follow || app.gliding || v) && !app.reduced && !far) {
    const k = Math.min(1, dt * (app.follow ? 3 : 7));
    app.cam.x += (want.x - app.cam.x) * k;
    app.cam.y += (want.y - app.cam.y) * k;
    app.gliding = Math.hypot(want.x - app.cam.x, want.y - app.cam.y) > 1.5;
  } else app.cam = want;
}

// Standing things near the picture's edge still reach into it, so the margin is the tallest house.
const inView = (d, cx, cy) => d.x - cx < VIEW.w && d.y - cy < VIEW.h && d.x + d.w - cx > 0 && d.y + d.h - cy > 0;

function drawablesOf(scene, target, cx, cy) {
  const world = app.world;
  const t = app.reduced ? 0 : app.t;
  const out = [];
  const { dark } = world.time;
  const edge = dark > 0 ? 48 : 0; // a lamp just outside the picture still throws its light into it
  const near = (o) => o.x - cx < VIEW.w + edge && o.y - cy < VIEW.h + edge && o.x + o.w - cx > -edge && o.y + o.h - cy > -edge;
  const p = app.player;
  const add = (d) => {
    if (!d) return;
    if (Array.isArray(d)) for (const one of d) add(one);
    else out.push(d);
  };
  for (const prop of world.props) if (near(prop)) add(propDrawable(prop, world, t));
  for (const b of world.buildings) if (near({ x: b.x, y: b.y - 48, w: b.w, h: b.h + 48 })) add(buildingDrawable(b, world, t, { faded: Boolean(p && p.x > b.x - 6 && p.x < b.x + b.w + 6 && p.y > b.y - 4 && p.y < b.y + b.h - 16) }));
  for (const thing of world.things) if (near({ x: thing.x - 16, y: thing.y - 32, w: thing.w + 32, h: thing.h + 48 })) {
    const state = thing.kind === "board" ? scene.waiting.length : thing.kind === "stand" ? (scene.conducting ? "conducting" : "idle") : thing.state;
    const site = thing.kind === "worksign" ? app.monument?.sites[thing.extra.site] : null;
    add(thingDrawable(thing, world, { state, t, extra: site ? { ...thing.extra, finished: site.placed >= site.design.parts.length } : thing.extra }));
  }
  for (const yard of world.yards) for (const lot of yard.lots) if (near({ x: lot.x - 16, y: lot.y - 32, w: 96, h: 112 })) {
    add(lotDrawables(lot, world, { ...(scene.lots.get(lot.taskId) ?? { status: "TODO" }), ...play.lotLook(lot.taskId), highlight: scene.highlightTaskId === lot.taskId }, t));
  }
  if (world.site && play.cut && near({ x: world.site.x - 16, y: world.site.y - 48, w: SITE.w + 32, h: SITE.h + 64 })) {
    const progress = play.progress();
    add(siteDrawables(world, { crane: play.craneLook(app.t), complete: progress.complete, name: app.blueprint?.name ?? "", placed: progress.placed, total: progress.total }, t));
    add(buildDrawables());
  }
  for (const actor of scene.actors) {
    const robot = art.ROBOTS[actor.robot];
    if (!robot) continue;
    const x = Math.round(actor.x - robot.w / 2);
    const y = Math.round(actor.y - robot.h);
    if (actor.beam != null && !app.reduced) out.push({ key: null, x: x - 20, y: y - 80, w: 60, h: 120, sortY: actor.y + 1, layer: 2, paint: (s) => art.paintFx(s, "beam", Math.round(actor.x), Math.round(actor.y), actor.beam, robot.color) });
    if (actor.alpha === 0) continue;
    const alpha = actor.alpha == null ? 1 : Math.round(actor.alpha * 4) / 4;
    out.push({ key: `robot:${actor.robot}:${actor.frame}:${actor.flipX ? 1 : 0}:${alpha}`, x, y, w: robot.w, h: robot.h + 1, sortY: actor.y, layer: 1, light: [{ x: actor.x, y: actor.y - 4, r: 26, color: robot.color, power: 0.45 * alpha }], paint: (s) => {
      if (alpha >= 1) s.rect(2, robot.h - 1, robot.w - 4, 2, art.withAlpha(art.OUTLINE, 0.35));
      art.paintRobot(s, actor.robot, actor.frame, 0, 0, { flipX: actor.flipX, alpha });
    } });
    if (actor.tool && !app.reduced) out.push({ key: null, x: x - 8, y: y - 8, w: robot.w + 16, h: robot.h + 16, sortY: actor.y + 0.5, layer: 1, paint: (s) => art.paintTool(s, actor, robot, t) });
  }
  if (p && !play.riding) {
    const look = pose();
    const up = Math.round(p.walk?.z ?? 0); // on the moon and the other side they aren't always on the ground
    if (up > 0) out.push({ key: `shade:${Math.min(3, up >> 2)}`, x: Math.round(p.x) - 5, y: Math.round(p.y) - 1, w: 10, h: 2, sortY: p.y - 0.1, layer: 1, paint: (s) => s.rect(Math.min(3, up >> 2), 0, 10 - 2 * Math.min(3, up >> 2), 2, art.withAlpha(art.OUTLINE, 0.3)) });
    out.push({ key: `you:${app.wornKey}:${look.pose}:${look.dir}:${look.step}:${up > 0 ? 1 : 0}`, x: Math.round(p.x) - 12, y: Math.round(p.y) - 32 - up, w: 24, h: 34, sortY: p.y, layer: 1, show: true, light: [{ x: p.x, y: p.y - 4, r: 38, color: "#ffe2b4", power: 0.36 }], paint: (s) => {
      if (look.pose !== "climb" && !up) s.rect(7, 31, 10, 2, art.withAlpha(art.OUTLINE, 0.35));
      paintCharacter(s, app.worn, look, 4, 8);
    } });
  }
  add(play.drawables(app.t, near));
  add(apart("traffic", () => app.traffic?.drawables(app.t, near)));
  add(apart("animals", () => app.animals?.drawables(near, app.t)));
  add(apart("night", () => app.night?.drawables(near, t, world.time)));
  add(app.monument?.drawables(near, app.t));
  if (app.guest && near(app.guest.picture)) add({ ...app.guest.picture, alpha: p && p.x > app.guest.picture.x && p.x < app.guest.picture.x + app.guest.picture.w && p.y > app.guest.picture.y && p.y < app.guest.picture.base.y ? 0.55 : undefined });
  add(howto.drawables(app.t));
  add(apart("folk", () => folk.drawables(near)));
  for (const fx of scene.fx) if (!app.reduced) out.push({ key: null, x: fx.x - 24, y: fx.y - 96, w: 48, h: 110, sortY: fx.y + 2, layer: 2, paint: (s) => art.paintFx(s, fx.kind, fx.x, fx.y, fx.t, fx.color) });
  // behind a roof the owner still shows through: the same picture once more, faint, over everything that stands
  for (const d of out.filter((x) => x.show)) out.push({ ...d, layer: 1.9, alpha: 0.42 });
  app.lights = dark > 0 ? out.flatMap((d) => d.light ?? []) : [];
  return out.filter((d) => inView(d, cx, cy)).sort((a, b) => a.layer - b.layer || a.sortY - b.sortY);
}

// The big build: a picture painted again only when a piece goes in or comes off, and a light layer for what moves.
function buildDrawables() {
  const { cut } = play;
  const origin = buildOrigin(app.world.site, cut);
  const status = play.status();
  const key = buildKey(cut, { status });
  if (app.buildImage?.key !== key) {
    const g = art.gridSurface(cut.w, cut.h);
    paintBuild(g, cut, { status, highlight: null, t: 0 });
    app.buildImage = { key, image: toCanvas(g) };
  }
  const highlight = play.save.hand && !play.riding ? play.save.hand : null;
  const close = highlight && app.player && placeDistance(app.world.site, cut, highlight, app.player) <= SNAP;
  return [
    { image: app.buildImage.image, x: origin.x, y: origin.y, w: cut.w, h: cut.h, sortY: origin.y, layer: 0.5 },
    { key: null, x: origin.x, y: origin.y, w: cut.w, h: cut.h, sortY: origin.y + 1, layer: 0.52, paint: (s) => paintBuildOverlay(art.offsetSurface(s, origin.x, origin.y), cut, { status, highlight, close, t: app.reduced ? 0.25 : app.t }) },
  ];
}

const light = createLight(toCanvas, art.gridSurface);
const pictureOf = (d) => d.image ?? (d.key ? cached(d.key, d.w, d.h, d.paint) : null);
function drawOne(d, screen, cx = 0, cy = 0, g = ctx) {
  if (d.alpha === 0) return;
  g.globalAlpha = d.alpha ?? 1;
  if (d.image) g.drawImage(d.image, d.x - cx, d.y - cy);
  else if (d.key) g.drawImage(cached(d.key, d.w, d.h, d.paint), d.x - cx, d.y - cy);
  else {
    g.save();
    g.translate(-cx, -cy);
    d.paint(screen);
    g.restore();
  }
  g.globalAlpha = 1;
}

// The way to another place, over the town; open: from 0 (all of the picture) to 1 (all of the town). The scenery is kept
// as pictures by its keys; what moves is painted new. While it opens, all of it is one picture, cut into slats.
const stage = document.createElement("canvas");
const stageCtx = stage.getContext("2d");
function renderJourney(screen, open) {
  const { journey } = app;
  const paint = (g, surface) => {
    for (const layer of journey.layers()) {
      if (layer.alpha === 0) continue;
      let picture = journey.pictures.get(layer.key);
      if (!picture) {
        const made = art.gridSurface(layer.w, layer.h);
        layer.paint(made);
        journey.pictures.set(layer.key, (picture = toCanvas(made)));
      }
      g.globalAlpha = layer.alpha ?? 1;
      g.drawImage(picture, Math.round(layer.x), Math.round(layer.y));
    }
    g.globalAlpha = 1;
    for (const d of journey.drawables(app.t).sort((a, b) => a.layer - b.layer || a.sortY - b.sortY)) drawOne(d, surface, 0, 0, g);
  };
  if (open > 0) {
    if (stage.width !== VIEW.w || stage.height !== VIEW.h) Object.assign(stage, { width: VIEW.w, height: VIEW.h });
    paint(stageCtx, art.canvasSurface(stageCtx));
    for (const { x, w } of journey.slats(open)) if (w) ctx.drawImage(stage, x, 0, w, VIEW.h, x, 0, w, VIEW.h);
  } else paint(ctx, screen);
  journey.drawn = true;
  const words = journey.words();
  if (words) paintPlace(ui, words.title, words.age, words.life, 24);
  if (journey.place) paintDial(ui, timeIn(journey.place), journey.place, 4, VIEW.h - DIAL.h - 4);
  show();
}

function render(target) {
  const world = app.world;
  ui.data.fill(0);
  ctx.fillStyle = art.BIOMES[world.biome]?.ground[2] ?? "#12162a";
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const scene = buildScene(target);
  const state = shown();
  const statuses = new Map([...scene.lots].map(([id, look]) => [id, look.status]));
  const progressByMilestone = new Map((state?.milestones ?? []).map((m) => [m.id, progressOf(m.tasks)]));
  const progress = play.cut ? play.progress() : null;
  const build = progress && !app.visit && { name: app.blueprint?.name ?? "The build", placed: progress.placed, total: progress.total };
  if (app.view === 3) {
    const cx = Math.round(app.cam.x);
    const cy = Math.round(app.cam.y);
    drawGround(cx, cy);
    const screen = art.canvasSurface(ctx);
    const open = app.journey?.opening() ?? 1;
    if (open > 0) {
      const drawables = drawablesOf(scene, target, cx, cy);
      for (const d of drawables) drawOne(d, screen, cx, cy);
      light.over(ctx, { drawables, lights: app.lights, picture: pictureOf, glowOf: (d) => cached(`glow:${d.glow.key}`, d.w, d.h, d.glow.paint), grade: gradeAt(world.biome, world.time.hour), darkness: world.time.dark, cam: { x: cx, y: cy }, view: VIEW });
    }
    if (app.journey) return renderJourney(screen, open);
    if (app.title) {
      paintTitle(ui, { title: hudTitle(), build: app.blueprint ? `Building ${app.blueprint.name}` : "", full: wantsFull(), sound: sound.isOn() }, app.t, app.reduced);
      return show();
    }
    paintOverlays(scene, cx, cy);
    const busy = app.dialogue || windowOpen();
    const guide = busy ? null : howto.target() ?? play.guide();
    if (guide) paintGuide(ui, guide, { x: cx, y: cy }, app.t, app.reduced);
    if (!app.dialogue && !app.banner) paintDial(ui, world.time, world.biome, 4, VIEW.h - DIAL.h - 4);
    const under = paintHud(ui, { title: hudTitle(), demo: app.mode === "demo", visiting: app.visit ? placeName(app.visit.place) : null, waiting: scene.waiting.length, ready: app.visit ? 0 : progress?.ready.length ?? 0, load: play.riding === "hauler" || play.loads() ? { n: play.loads(), max: 8 } : null, build, view: 3, connection: app.connection, t: app.t, ...promptFor(target) });
    const below = !app.dialogue && !app.banner ? paintNotes(ui, app.notes.map((n) => ({ ...n, age: app.t - n.born })), under) : 0;
    if (app.banner) paintBanner(ui, { ...app.banner, age: app.t - app.banner.born }, app.t);
    else if (app.place && !busy) {
      app.place.y ??= Math.max(46, below + 6); // under the notes that were there first
      paintPlace(ui, app.place.title, app.t - app.place.born, app.place.life, app.place.y);
    }
    if (!busy && !app.banner && !collection.arriving()) howto.paint(ui, app.t, { x: cx, y: cy });
    collection.paintArrival(ui, app.t, !app.banner && !busy);
  } else if (app.view === 5) {
    collection.paint(ui, app.t);
  } else if (app.view === 1) {
    const dots = [...app.actors.values()].filter((a) => a.alpha > 0).map((a) => ({ x: a.x, y: a.y - 8, color: art.ROBOT_COLOR[a.robot] }));
    const pings = scene.alerts.map((a) => ({ x: a.x, y: a.y + 14 }));
    const cars = (app.traffic?.all ?? []).filter((v) => v.layer !== "sea").map((v) => ({ x: v.x, y: v.y, long: v.kind === "bus" }));
    const boats = (app.traffic?.all ?? []).filter((v) => v.layer === "sea");
    const rides = Object.values(play.vehicles ?? {});
    paintCityMap(ui, world, { demo: app.mode === "demo", statuses, progress: progressByMilestone, dots, cars, boats, rides, pings, ...mapInfo(), title: hudTitle(), build, visiting: app.visit ? { here: placeTitle(app.visit.place), home: inPlace(homePlace()) } : null, t: app.t });
  } else if (app.view === 4) {
    if (play.cut) {
      const w = Math.min(VIEW.w, SHEET.w);
      const h = Math.min(VIEW.h, SHEET.h);
      const x = Math.floor((VIEW.w - w) / 2);
      const y = Math.floor((VIEW.h - h) / 2);
      if (w < VIEW.w || h < VIEW.h) paintBlueprintTable(ui, { x, y, w, h });
      paintBlueprintSheet(ui, app.blueprint, play.cut, { x, y, w, h, status: play.status(), cursor: app.sheetCursor, t: app.t });
      const help = "← → PART · B BACK";
      const wide = art.textWidth(help, "3x5");
      ui.rect(x + w - wide - 12, y + h - 11, wide + 8, 9, "#0c0f1e");
      art.text(ui, help, x + w - wide - 8, y + h - 9, "#fff6dc", { font: "3x5" });
    } else art.text(ui, "Nothing to build yet: the blueprint comes with the plan.", 20, 40, art.INK);
  } else {
    const robots = [...app.actors.values()].filter((a) => a.taskId && a.alpha > 0).map((a) => ({ taskId: a.taskId, robot: a.robot, name: a.name }));
    const yard = world.yards[app.yardCursor];
    paintYardView(ui, world, app.yardCursor, { demo: app.mode === "demo", statuses, robots, pieces: play.cut?.pieces, placed: (id) => Object.hasOwn(play.save.placed, id), cursor: app.laneCursor, progress: yard ? progressByMilestone.get(yard.milestoneId) : null, t: app.t });
  }
  if (app.dialogue) {
    app.portrait ??= portraitPicture();
    art.paintDialogue(ui, { ...app.dialogue, you: app.portrait }, app.t, dialogueIcon());
  }
  show();
}

// The bars and windows go over the picture; the Demo keeps its gold edge, so nobody takes it for the real thing.
function show() {
  if (app.mode === "demo" && !app.title) {
    for (const y of [0, VIEW.h - 1]) ui.rect(0, y, VIEW.w, 1, "#d9a13a");
    for (const x of [0, VIEW.w - 1]) ui.rect(x, 0, 1, VIEW.h, "#d9a13a");
  }
  uiCtx.putImageData(uiImage, 0, 0);
  ctx.drawImage(uiCanvas, 0, 0);
}

// Names, models, "!" marks, thinking dots and speech, over everything.
function paintOverlays(scene, cx, cy) {
  const shifted = art.offsetSurface(ui, -cx, -cy);
  for (const marker of scene.markers) {
    art.paintRobot(shifted, "mira", "rest", marker.sign.x + 48, marker.sign.y - 2, { alpha: 0.75 });
    art.paintTag(shifted, marker.sign.x + 56, marker.sign.y - 11, `SVETA · ${marker.milestoneId}`, "#d9a13a");
  }
  for (const actor of scene.actors) {
    if (actor.alpha === 0) continue;
    const top = Math.round(actor.y - robotHeight(actor.robot));
    const x = Math.round(actor.x);
    let lift = 0;
    if (actor.name) {
      if (actor.near) {
        paintModelTag(shifted, x, top - 9, modelOf(actor.runsOn ?? {}));
        lift = 10;
      }
      art.paintTag(shifted, x, top - 9 - lift, actor.name.toUpperCase(), art.ROBOTS[actor.robot].color);
      lift += 9;
    }
    if (actor.thinking) paintThinking(shifted, x, top - 14 - lift);
    else if (actor.alert) art.paintAlert(shifted, x, top - 13 - lift, app.t);
  }
  for (const alert of scene.alerts) art.paintAlert(shifted, alert.x, alert.y, app.t);
  folk.overlays(shifted, { x: cx, y: cy, w: VIEW.w, h: VIEW.h });
  for (const bubble of app.bubbles) {
    const a = app.actors.get(bubble.actorId);
    if (a) {
      bubble.x = a.x;
      bubble.y = a.y - robotHeight(a.robot) - (a.name ? 21 : 2);
    }
    if (bubble.x == null) continue;
    art.paintBubble(shifted, Math.round(bubble.x), Math.round(bubble.y), bubble.text, bubble.color, { within: { x: cx + 4, y: cy + 24, w: VIEW.w - 8 } });
  }
}

function paintThinking(s, x, y) {
  art.box(s, x - 9, y, 19, 10, "#fff6e4");
  for (let i = 0; i < 3; i += 1) s.rect(x - 5 + i * 5, y + 4 - (Math.floor(app.t * 4) % 3 === i ? 1 : 0), 2, 2, "#8b55c9");
}

// What the bottom line says: where the owner is, and what each key does there.
function promptFor(target) {
  if (app.dialogue || windowOpen()) return { near: null, keys: [] };
  const lesson = howto.action();
  if (lesson?.quiet) return { near: null, keys: [] }; // Sveta's card says it
  const action = lesson ?? spaceAction();
  const keys = [];
  if (action) keys.push(["SPACE", action.label]);
  if (play.riding) return { near: null, keys: action?.label === "get off" ? [["ARROWS", "drive"], ["SPACE", "get off"]] : [...keys, ["R", "get off"]] };
  const exit = exitOf(target);
  if (exit && !(action && exitAt(app.world, app.player))) keys.push([action ? "E" : "SPACE", labelOf(exit, app.found)]);
  else if (target && !exit) keys.push([action ? "E" : "SPACE", ["robot", "folk"].includes(target.type) ? target.verb ?? "talk" : target.type === "animal" ? "pet it" : isSignpost(target) ? "where to?" : target.spot === "plans" ? "read" : "look"]);
  if (target?.type === "robot") keys.push(["T", "write"]);
  const holding = play.save.hand || howto.holding();
  if (holding) keys.push(["X", "put down"]);
  return { near: target && !holding ? targetLabel(target) : null, keys };
}

// The owner's face in the dialogue box: { rows, colors }, as paintDialogue wants it.
function portraitPicture(character = app.worn) {
  const g = art.gridSurface(24, 24);
  paintCharacterPortrait(g, normalizeCharacter(character), 0, 0, 24);
  const colors = {};
  const names = new Map();
  const rows = [];
  for (let y = 0; y < 24; y += 1) {
    let row = "";
    for (let x = 0; x < 24; x += 1) {
      const color = g.get(x, y);
      if (!color) {
        row += ".";
        continue;
      }
      if (!names.has(color)) {
        const name = String.fromCharCode(0x100 + names.size);
        names.set(color, name);
        colors[name] = color;
      }
      row += names.get(color);
    }
    rows.push(row);
  }
  return { rows, colors };
}

const robotHeight = (key) => art.ROBOTS[key]?.h ?? 21;

function hudTitle() {
  const plan = app.real?.plan;
  if (!plan) return "No plan yet";
  return plan.title ?? "Your project";
}

// The small picture in the dialogue box for a building or a workshop.
function dialogueIcon() {
  const d = app.dialogue;
  if (!d || d.robot) return null;
  const { target } = d;
  if (target.type === "folk") {
    const face = (d.face ??= portraitPicture(folk.person(target.id)?.character ?? null));
    return (s, x, y) => art.sprite(s, face.rows, face.colors, x + 4, y + 4);
  }
  const thing = target.type === "lot" ? { kind: "lot", taskId: target.taskId, status: displayStatus(findTask(shown(), target.taskId)?.task) } : target.id === "site" ? { kind: "site" } : app.world.things.find((t) => t.id === target.id);
  return thing ? (s, x, y) => paintThingIcon(s, thing, app.world.biome, x, y) : null;
}

// ---------------------------------------------------------------- the panel

function renderPanel(force = false) {
  if (el.panel.hidden && !force) return;
  const real = app.real;
  const state = shown();
  const plan = real?.plan;
  el.planLine.textContent = plan ? `${plan.title}${plan.status ? ` · ${plan.status}` : ""}` : "No docs/plan/PLAN.md";
  el.connection.textContent = app.connection === "error" ? "Server not reachable, retrying" : app.connection === "ok" ? `Repo read ${new Date().toLocaleTimeString()}${app.locked ? " · not saved: opened without your key" : ""}` : "Connecting…";
  const progress = play.cut ? play.progress() : null;
  el.buildLine.textContent = progress ? `${app.visit ? "At home, " : ""}${app.blueprint.name}: ${progress.placed} of ${progress.total} pieces in place${progress.ready.length ? `, ${progress.ready.length} finished and waiting at the workshops` : ""}.` : "What you build here comes with the plan.";
  if (app.world) {
    const home = `Your project is built ${inPlace(homePlace())}.`;
    el.placeLine.textContent = app.visit ? `You're visiting ${placeName(app.visit.place)}. ${home}` : `${home} The road out of town goes to the other places.`;
    el.placeHome.hidden = !app.visit;
  }
  const learned = howto.progress();
  el.howtoLine.textContent = learned.on ? `Sveta is showing you round: ${learned.done} of ${learned.total}.` : learned.total && learned.done === learned.total ? "You've done it all. Sveta can show you again." : "Sveta shows you round the city: walking, pieces, the trailer, the crew. About two minutes.";
  el.howto.textContent = learned.on ? "Hide it (H)" : "Show me (H)";
  const waiting = waitingForYou(real, app.model);
  el.waiting.replaceChildren(
    ...(waiting.length
      ? waiting.map((w) => {
          const li = document.createElement("li");
          li.append(`${w.text} `);
          const code = document.createElement("code");
          code.textContent = w.command;
          li.append(code);
          return li;
        })
      : [Object.assign(document.createElement("li"), { textContent: "Nothing waits for you." })]),
  );
  const next = nextCommand(real, app.model);
  el.next.textContent = `Next: ${next.command}. ${next.why}`;
  const names = crewNames(state?.inFlight);
  const rows = (state?.inFlight ?? []).map((e) => {
    const robot = ROBOT_BY_ROLE[e.role];
    const li = document.createElement("li");
    const sw = document.createElement("span");
    sw.className = "swatch";
    sw.style.background = robot ? art.ROBOT_COLOR[robot] : "#DDD6FE";
    const words = { implementer: "building", verifier: "checking", reworker: "mending", landing: "verified, waiting to land", blocked: "blocked in its copy" }[e.role] ?? e.role;
    const runsOn = robot ? modelFor({ robot, runsOn: e.provider || e.model ? e : null }) : null;
    li.append(sw, `${robot ? `${names.get(e.taskId) ?? CREW[robot].name} · ` : ""}${e.taskId} · ${words}${runsOn?.model ? ` · ${modelOf(runsOn).label}` : ""} · ${e.branch}`);
    return li;
  });
  for (const m of state?.milestones ?? []) if (m.qa?.state === "working") {
    const li = document.createElement("li");
    li.textContent = `Vida · ${m.id} · walking it like real people · ${app.mode === "demo" ? "simulated" : `.evidence/${m.qa.runId}/${m.id}/qa/`}`;
    rows.push(li);
  }
  if (state?.sim?.check?.state === "working") {
    const li = document.createElement("li");
    li.textContent = `Toma · ${state.sim.milestoneId} · the milestone check (simulated)`;
    rows.push(li);
  }
  el.inFlight.replaceChildren(...(rows.length ? rows : [Object.assign(document.createElement("li"), { textContent: app.mode === "demo" ? "Nothing in flight in the simulation right now." : "Nothing in flight. No task has its own copy, and .evidence/agents.json lists nobody." })]));
  const warnings = [...(real?.warnings ?? []), ...(app.docs?.warnings ?? []), ...(app.drawingErrors ?? []).map((e) => `docs/plan/blueprint.json: ${e}`)];
  el.warningsSummary.textContent = `Parser warnings (${warnings.length || "none"})`;
  el.warnings.replaceChildren(...warnings.map((w) => Object.assign(document.createElement("li"), { textContent: w })));
}

// ---------------------------------------------------------------- arrival, calls, trying out

function arrive() {
  const world = app.world;
  if (!world || !app.player) return;
  if (app.greeted) return;
  if (!play.save.player || app.mode === "demo") teleport(world.spawn.x, world.spawn.y);
  app.greeted = true;
  const waiting = waitingForYou(app.real, app.model);
  const owner = app.name;
  const text = !app.real?.plan ? line("mira", "welcome-empty", { owner }) : waiting.length ? line("mira", "welcome-waiting", { owner, count: `${waiting.length} thing${waiting.length === 1 ? "" : "s"}` }) : line("mira", "welcome", { owner });
  setTimeout(() => say("mira", text), app.reduced ? 0 : 700);
  if (params.get("howto") !== "off") setTimeout(() => howto.wake(params.get("howto")), app.reduced ? 0 : 1600);
}

// H and the menu's button: Sveta shows how to play, or leaves it.
function showHowTo() {
  if (app.visit) return toast("Sveta shows you round at home. P takes you there.", "tip");
  if (app.view !== 3) setView(3);
  el.panel.hidden = true;
  howto.toggle();
}

function checkCalls() {
  const p = app.player;
  if (!p || app.dialogue) return;
  const waiting = waitingForYou(app.real, app.model);
  if (!waiting.length) return;
  const owner = app.name;
  for (const a of app.actors.values()) {
    if (a.state === "leave") continue;
    let entry = null;
    if (a.robot === "mira") entry = waiting.find((w) => w.who === "mira" || w.who === "checkpoint" || w.who.startsWith("yardsign:"));
    else if (a.robot === "nixie") entry = waiting.find((w) => w.who === "nixie");
    else if (a.taskId) entry = waiting.find((w) => w.who === `lot:${a.taskId}`);
    if (!entry) continue;
    const key = `${a.robot}:${entry.id}`;
    if (app.called.has(key) || Math.hypot(a.x - p.x, a.y - p.y) > CALL_DISTANCE) continue;
    app.called.add(key);
    if (a.robot === "mira") for (const w of waiting) app.called.add(`mira:${w.id}`);
    const text = a.robot === "mira" ? line("mira", "call", { owner, count: `${waiting.length} thing${waiting.length === 1 ? "" : "s"}`, first: "" }) : callLine(a.robot, entry, owner);
    sound.play("call", { at: a });
    say(a.id, text);
  }
}

// What the city sounds like this moment: the engine, the robots' tools, the air, the song.
function listen(dt) {
  const { biome } = app.world;
  const state = shown();
  const busy = (state?.inFlight ?? []).length > 0 || (state?.milestones ?? []).some((m) => m.qa?.state === "working");
  const { journey } = app;
  const place = journey?.place ?? biome;
  // a long way there has a song of its own; a short one already belongs to where it leads
  const moment = app.title ? "title" : journey?.steers ? "journey" : `${place}-${busy ? "work" : "calm"}`;
  sound.update(dt, { listener: app.player, world: app.world, biome: place, way: journey?.kind ?? null, time: app.title ? null : timeIn(place), moment, quiet: Boolean(app.dialogue) || windowOpen() });
  const v = play.vehicles?.[play.riding] ?? null;
  const kind = v?.kind;
  const way = journey?.sound() ?? null;
  if (journey) sound.drive(way && { kind: way.engine, biome: place, ground: footing(place, SURFACE.ROAD), pushing: true, boost: Boolean(way.boost), speed: way.speed, air: way.air, phase: way.phase, load: way.engine === "hauler" ? play.loads() / 8 : 0 }, dt);
  else sound.drive(v ? { kind, biome, ground: footing(biome, surfaceAt(v)), pushing: app.pushing, boost: app.boosting, speed: Math.hypot(v.vx ?? 0, v.vy ?? 0) / DRIVE[kind].top, steps: v.steps, gait: v.gait, load: kind === "hauler" ? play.loads() / 8 : 0 } : null, dt);
  if (app.reduced || app.view !== 3 || app.title || journey) return;
  for (const a of app.actors.values()) {
    if (a.mode !== "work" || a.state !== "here" || a.alert) continue;
    const [name, rate, every] = WORK_SOUND[a.robot] ?? [];
    const beat = Math.floor(((app.t + a.phase) * rate) / every);
    if (name && a.beat !== undefined && beat !== a.beat) sound.play(name, { at: a, loud: 0.4 });
    a.beat = beat;
  }
}

// Who else is on the road: they drive on, wait for whoever stands there, and are heard.
function stepTraffic(dt, busy) {
  const { traffic, player: p } = app;
  if (!traffic) return;
  const others = (folk.town()?.people ?? []).map(({ x, y }) => ({ x, y, r: 5 }));
  if (!play.riding) others.push({ x: p.x, y: p.y - 2, r: 6, owner: !busy });
  for (const [key, v] of Object.entries(play.vehicles ?? {})) others.push({ x: v.x, y: v.y, r: VEHICLE_RADIUS[v.kind] + 2, owner: !busy && play.riding === key });
  if (play.vehicles) others.push({ ...trailerCentre(play.vehicles.hauler), r: 12 });
  const { biome } = app.world;
  for (const e of traffic.step(dt, others)) {
    const heard = e.type === "horn" ? hornOf(biome, e.kind) : `bus-${e.type}`;
    sound.play(heard, { at: e, loud: 0.7 });
  }
  for (const v of traffic.all) {
    if (v.speed < 25 || app.t - (v.heard ?? -9) < 7 || Math.hypot(v.x - p.x, v.y - p.y) > 120) continue;
    v.heard = app.t;
    sound.play(passing(biome, v.kind), { at: v, loud: 0.6 });
  }
}

// The first evening somebody sees, in the words of the place.
const DUSK = {
  sand: "It's getting dark and cool, and the bazaar wakes up.",
  neon: "It's getting dark. The signs come on, and the city wakes up.",
  rust: "It's getting dark. The late shift works on, and the night shift is next.",
  orbit: "The sun goes behind the Earth. People go in, and the beacons come on.",
  cave: "The bell rings and the lamps go down. The crystals shine on.",
  rift: "The floor fills with stars, and the shadows get up.",
};
// The clock runs while somebody plays; what the hour is like here is in `world.time`, for whoever paints or lives there.
// `?hour` and `?pace` only change what is shown: the save's own clock goes on as it would.
const timeIn = (place) => momentOf(app.hour === null ? play.save.clock : (app.day - 1) * DAY + app.hour * HOUR, place);
function passTime(dt) {
  const { save } = play;
  const before = Math.floor(save.clock / HOUR);
  if (!app.title) save.clock += dt * PACE;
  if (app.pace) app.hour += (dt * PACE * app.pace) / HOUR;
  app.world.time = timeIn(app.world.biome);
  if (Math.floor(save.clock / HOUR) !== before && document.hasFocus()) saveSoon({ anyway: true });
  const { phase, day } = app.world.time;
  if (phase === app.phase) return;
  const was = app.phase;
  app.phase = phase;
  if (!was || app.title || app.journey) return;
  if (phase === "dawn") app.place = { title: `Day ${day}`, born: app.t, life: 3.4 };
  if (phase !== "dusk" || save.seen.dusk) return;
  save.seen.dusk = true;
  toast(`${DUSK[app.world.biome] ?? "It's getting dark. People go home, and others come out."} The dial shows when it's light again.`, "tip");
}

// The animals, and what grows on the monument.
function stepLife(dt) {
  const { player: p } = app;
  const vehicles = Object.values(play.vehicles ?? {}).filter((v) => v.speed > 8);
  hearAnimals(app.animals?.step(dt, { player: { x: p.x, y: p.y, moving: p.moving, riding: Boolean(play.riding) }, people: folk.town()?.people ?? [], vehicles: [...vehicles, ...(app.traffic?.all ?? [])] }));
  hearMonument(app.monument?.step(dt, { player: p })?.map((e) => ({ ...e, keep: e.type === "place" || e.type === "finished" })));
}

async function loadSongs() {
  try {
    const { songs, folder } = await fetchJson("/music.json");
    app.musicFolder = folder;
    sound.music.use(songs);
  } catch {
    // an older server, or none: the city sounds without songs
  }
}

function showSongs() {
  const n = sound.music.state().files.length;
  el.songs.textContent = n ? `${n} song${n === 1 ? "" : "s"} in ${app.musicFolder}.` : `No songs yet. The game plays what's in ${app.musicFolder ?? "~/.loxper/music"}.`;
}

function showLevels() {
  for (const input of el.levels) input.value = String(Math.round(sound.levels()[input.dataset.level] * 100));
}

// For screenshots and trying things out: ?talk= opens a conversation (mira, bram, a thing ID such as charter, a task
// ID), ?chat= the chat with a robot, ?at= puts the owner somewhere (a task, a thing, site, bay, a way out such as rocket or bay, a place with a name, a ride), ?go= (a way out) starts that journey, ?placed= puts that
// many pieces on the build, ?hold= a piece in the hands, ?ride= the owner on the bike or hauler, ?howto= (a step of Sveta's round to begin with, or off), ?view= (1 map, 2 district, 3 walk, 4 blueprint, 5 collection), ?ff= seconds
// of the Demo ahead, ?folk= (how many townspeople; 0 for none; ?talk=folk speaks to one), ?biome= (a visit there), ?home= (as if the project were built there; nothing keeps it), ?build= (a kind of build), ?seed=, ?player= (a name), ?nocard, ?notitle, ?title, ?nosound.
function placeAt(ref) {
  const world = app.world;
  if (!ref || !world) return;
  const lot = findLot(world, ref);
  if (lot) return teleport(...freeSpot(lot.lot.x + 32, lot.lot.y + 62));
  if (ref === "site" && world.site) return teleport(world.site.x + SITE.w / 2, world.site.y + SITE.apron.y + 24);
  if (ref === "bay" && world.site) return teleport(...freeSpot(world.site.x + SITE.bay.x + 20, world.site.y + SITE.bay.y + 30));
  const yard = world.yards.findIndex((y) => y.milestoneId === ref);
  if (yard >= 0) return goToYard(yard);
  const exit = world.exits.find((one) => one.route === ref || one.kind === ref);
  if (exit) return teleport(...freeSpot(exit.arrive.x, exit.arrive.y));
  const spot = world.spots.find((one) => one.id === ref || one.kind === ref);
  if (spot) return teleport(...freeSpot(spot.x + spot.w / 2, spot.y + spot.h / 2));
  const ride = world.rides.find((one) => one.id === ref || one.kind === ref);
  if (ride) return teleport(...freeSpot(ride.x, ride.y + 14));
  if (ref === "mira" && world.stand) return teleport(...freeSpot(world.stand.x, world.stand.y + 24));
  const dock = world.dock[ref];
  if (dock) return teleport(...freeSpot(dock.x, dock.y + 24));
  const thing = world.things.find((t) => t.id === ref || t.kind === ref);
  if (thing) teleport(...freeSpot(thing.x + Math.floor(thing.w / 2), thing.y + thing.h + 12));
}

function talkTo(ref) {
  const world = app.world;
  if (!ref || !world) return;
  if (ref === "mira") return openTalk({ type: "robot", robot: "mira", actorId: "mira" });
  if (ref === "folk") {
    const people = [...(folk.town()?.people ?? [])].sort((a, b) => Math.hypot(a.x - app.player.x, a.y - app.player.y) - Math.hypot(b.x - app.player.x, b.y - app.player.y));
    return people[0] && openTalk({ type: "folk", id: people[0].id, name: people[0].name, job: people[0].job });
  }
  if (CREW[ref]) {
    const actor = [...app.actors.values()].find((a) => a.robot === ref && a.state !== "leave");
    return openTalk({ type: "robot", robot: ref, taskId: actor?.mode === "work" ? actor.taskId : null, name: actor?.name ?? CREW[ref].name, milestoneId: actor?.milestoneId, actorId: actor?.id });
  }
  if (findLot(world, ref)) return openTalk({ type: "lot", taskId: ref });
  if (ref === "site") return openTalk({ type: "thing", id: "site" });
  const thing = world.things.find((t) => t.id === ref || t.kind === ref);
  if (thing) openTalk({ type: "thing", id: thing.id });
}

// Everything that moves a piece or a vehicle only works in the Demo: an address must never change the real game.
function tryOut() {
  if (params.get("at")) placeAt(params.get("at"));
  if (app.mode !== "demo") return;
  const { save } = play;
  const ready = () => play.progress().ready;
  const placed = params.get("placed");
  if (placed) for (const id of ready().slice(0, placed === "all" ? Infinity : Number(placed) || 0)) save.placed[id] = "";
  const loaded = Number(params.get("load")) || 0;
  for (const id of ready().slice(0, loaded)) if (!save.trailer.includes(id)) save.trailer.push(id);
  if (params.has("hold")) save.hand = params.get("hold").replace(/^1$/, "") || ready().find((id) => !save.trailer.includes(id)) || null;
  const ride = Object.keys(play.vehicles ?? {}).find((key) => key === params.get("ride") || play.vehicles[key].kind === params.get("ride"));
  if (ride) {
    if (["bike", "hauler"].includes(ride)) Object.assign(play.vehicles[ride], { x: app.player.x, y: app.player.y });
    else Object.assign(app.player, { x: play.vehicles[ride].x, y: play.vehicles[ride].y });
    play.ride(ride);
  }
}

function afterFirstLoad() {
  setMode(app.mode);
  el.agents.value = String(app.agents);
  el.sound.textContent = sound.isOn() ? "Sound on" : "Sound off";
  el.sound.setAttribute("aria-pressed", String(sound.isOn()));
  const ff = Number(params.get("ff")) || 0;
  if (app.sim && ff > 0) {
    for (let i = 0; i < ff * 10; i += 1) app.sim.step(0.1);
    app.firstSync = true;
    play.sync(app.sim.state);
  }
  const stored = storedCharacter();
  const asked = params.get("player");
  if (asked) useCharacter(asked.slice(0, 24), randomCharacter(art.hashString(asked)));
  else if (stored) useCharacter(stored.name, stored.character);
  else {
    useCharacter("friend", randomCharacter(7));
    app.askCard = !readLocal(NO_CARD_KEY) && !params.has("nocard") && !params.has("talk") && !params.has("chat");
  }
  // The title, unless the address asks for something in the game.
  app.title = params.has("title") || !["talk", "chat", "at", "view", "panel", "player", "nocard", "ride", "hold", "placed", "load", "go", "notitle"].some((name) => params.has(name));
  if (app.askCard && !app.title) card.open(null);
  if (params.get("view")) setView(Number(params.get("view")) || 3);
  if (params.get("panel")) el.panel.hidden = false;
  if (!card.isOpen() && !app.title) arrive();
  tryOut();
  const saving = app.session?.saving;
  if (app.mode === "live" && saving && !saving.kept && saving.note) app.notes.push({ text: saving.note, tone: "warn", born: app.t, life: 10 });
  if (app.locked) app.notes.push({ text: "Not saved, and the crew can't be written to: open the world with the address in your terminal, the one that ends in #k=…", tone: "warn", born: app.t, life: 14 });
  const way = app.world.exits.find((exit) => exit.route === params.get("go"));
  if (way) setTimeout(() => leaveBy(way), 300);
  if (params.get("talk")) setTimeout(() => talkTo(params.get("talk")), 300);
  if (params.get("chat")) setTimeout(() => openChat(params.get("chat")), 300);
  showFull();
  showLevels();
  showSongs();
  renderPanel(true);
}

// ---------------------------------------------------------------- the loop

function fit() {
  // The whole window, whatever its shape: a wider one shows more of the city (world-screen.js).
  const ratio = window.devicePixelRatio || 1;
  const view = fitView(window.innerWidth * ratio, window.innerHeight * ratio);
  canvas.style.width = `${(view.w * view.scale) / ratio}px`;
  canvas.style.height = `${(view.h * view.scale) / ratio}px`;
  if (ui && VIEW.w === view.w && VIEW.h === view.h) return;
  Object.assign(VIEW, { w: view.w, h: view.h });
  for (const c of [canvas, uiCanvas]) Object.assign(c, { width: view.w, height: view.h });
  ctx.imageSmoothingEnabled = false; // a canvas forgets it with its size
  ui = art.gridSurface(view.w, view.h);
  uiImage = new ImageData(new Uint8ClampedArray(ui.data.buffer), view.w, view.h);
  app.frame = undefined; // the camera takes its new place at once
}
window.addEventListener("resize", fit);
fit();

let last = performance.now();
// What lives here by itself (people, traffic, animals) can't stop the game: if one of them trips over something, they rest
// for a while and the rest of the world goes on. The console says what it was.
const resting = new Map(); // who → until when
function apart(who, run) {
  if (app.t < (resting.get(who) ?? 0)) return null;
  try {
    return run();
  } catch (error) {
    resting.set(who, app.t + 20);
    console.error(`${who} stopped for a moment:`, error);
    return null;
  }
}

function frame(now) {
  requestAnimationFrame(frame); // first, so one bad frame never stops the world
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
  last = now;
  app.t += dt;
  if (!app.world || !app.player) return;
  passTime(dt);
  if (app.sim) {
    const events = app.sim.step(dt * app.speed);
    if (events.length) {
      handleSimEvents(events);
      play.sync(app.sim.state);
    }
  }
  if (app.mirAt && app.t >= app.mirAt) {
    say("mira", line("mira", "clean", {}));
    app.mirAt = null;
  }
  if (app.journey) stepJourney(dt);
  const still = app.title || app.dialogue || app.journey || windowOpen() || app.view !== 3;
  const input = still ? { dx: 0, dy: 0, boost: false } : readInput();
  const riding = play.step(dt, input);
  Object.assign(app, { pushing: Boolean(input.dx || input.dy), boosting: input.boost });
  if (riding) app.follow = app.follow && !(input.dx || input.dy);
  else if (!still) movePlayer(dt, input);
  else settle(app.player);
  syncActors(dt);
  apart("folk", () => folk.step(dt));
  if (!app.journey) apart("traffic", () => stepTraffic(dt, still));
  if (!app.journey) apart("animals", () => stepLife(dt));
  if (!still) lookAround();
  if (!still) askAtTheWay();
  app.fx = app.fx.filter((f) => app.t - f.born < (f.life ?? 1));
  app.bubbles = app.bubbles.filter((b) => app.t - b.born < TALK.seconds);
  if (app.banner || app.dialogue) for (const n of app.notes) n.born += dt; // they wait until they can be read
  app.notes = app.notes.filter((n) => app.t - n.born < n.life);
  if (app.banner && app.t - app.banner.born >= app.banner.life) app.banner = null;
  if (app.place && app.t - app.place.born >= app.place.life) app.place = null;
  if (app.dialogue && app.dialogue.typed !== Infinity) app.dialogue.typed += dt * 70;
  if (!app.title && !app.journey) checkCalls();
  if (!app.title && !app.journey) howto.update();
  updateCamera(dt);
  listen(dt);
  render(app.view === 3 && !app.dialogue ? nearestTarget() : app.dialogue?.target ?? null);
  if (now - app.lastPanel > 500) {
    app.lastPanel = now;
    renderPanel();
  }
}

window.loxperWorld = {
  app,
  play,
  chat,
  card,
  begin,
  fullScreen,
  sound,
  folk,
  collection,
  howto,
  places,
  goTo,
  setView,
  setMode,
  talkTo,
  placeAt,
  openTalk,
  openChat,
  state: () => shown(),
  bubbles: () => app.bubbles.map((b) => ({ who: app.actors.get(b.actorId)?.name ?? b.actorId, text: b.text })),
};

canvas.focus();
await loadSession();
await lookNextDoor();
await pollDocs();
await pollState();
setInterval(pollState, POLL_STATE_MS);
setInterval(pollDocs, POLL_DOCS_MS);
void loadSongs();
showFolk();
if (folk.model.on) void folk.look().then(showFolk);
window.addEventListener("pagehide", () => saveNow({ leaving: true }));
requestAnimationFrame(frame);
