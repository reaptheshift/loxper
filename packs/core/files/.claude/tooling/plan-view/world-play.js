// Loxper world: playing. What Space does where the owner stands, the vehicles, the crane, pieces in the air. The rules
// are game-state.js; this file adds distance, time and what's shown. No DOM: the page hands in what it needs (hooks).

import * as game from "./game-state.js";
import { SITE, LOT, TILE, SURFACE, PERSON, RIDES, TRAILER_CAPACITY, VEHICLE_RADIUS } from "./city-kit.js";
import { blockedAt, noBoatAt } from "./world-model.js";
import { buildKey, cutPieces, planOf, paintPiece } from "./build-blueprint.js";
import { loadPiece } from "./monument-art.js";
import { createVehicle, stepVehicle, vehicleDrawables, vehicleSkin, seat, trailerCentre, getOffSpot } from "./vehicles.js";

const goesOn = (kind) => RIDES[kind]?.on ?? "land";
const ASHORE = 44; // px a person can step from a boat to the land
const NEAR = { vehicle: 30, trailer: 36, pad: 60, lever: 22, bikeLot: 60, haulerLot: 96, bay: 20 };
const FLIGHT = { pick: 0.22, load: 0.5, crane: 1.15 };
const CALL_AGAIN = 1.6; // s: a second whistle this soon calls the hauler instead

// hooks: world() state() player() character() time() reduced() blocked(x, y) traffic(x, y, radius, from) (does somebody
//        drive there? optional; `from` is where whoever asks stands now) toast(text, tone) banner(title, sub)
//        fx({ kind, x, y, color, life }) sound(name) (sound-recipes.js; "start" and "stop" are the engine's) changed() talkable() (is there someone to talk to here?)
export function createPlay(hooks) {
  const play = { save: game.newSave(), blueprint: null, cut: null, vehicles: null, riding: null, flights: [], crane: null, cheerUntil: 0, lastWhistle: -Infinity, puffs: 0 };
  const tasks = new Map();

  const task = (id) => tasks.get(id) ?? null;
  const piece = (id) => play.cut?.pieces.get(id) ?? null;
  const inAir = (id) => play.flights.some((f) => f.taskId === id);
  const isPrimer = (id) => task(id)?.status !== "DONE";
  const skin = (kind) => (RIDES[kind]?.name ?? vehicleSkin(hooks.world()?.biome, kind).name);
  const ridden = () => play.vehicles?.[play.riding] ?? null; // `riding` is its key: "bike", "hauler", or a ride's ID

  // ---------------------------------------------------------------- the build, the save, the plan

  function setBuild(blueprint, state) {
    play.blueprint = blueprint;
    play.cut = blueprint ? cutPieces(blueprint, planOf(state)) : null;
    play.cutId = play.cut ? buildKey(play.cut, { status: () => "missing" }) : 0; // pictures of pieces are kept by this
  }

  function useSave(save) {
    play.save = save;
    play.riding = null;
    play.flights = [];
    play.crane = null;
    parkVehicles();
  }

  // Where the owner left them, or at the city's parking when that spot isn't free any more. Everything saved moves with
  // the city first.
  function parkVehicles() {
    const world = hooks.world();
    play.cargo = null; // what didn't get to the monument lies on its stack again
    game.moveWithCity(play.save, world?.site, (x, y) => !hooks.blocked(x, y));
    if (!world?.parking) {
      play.vehicles = null;
      return;
    }
    const spot = (kind) => {
      const saved = play.save.vehicles?.[kind];
      const at = saved && !vehicleBlocked(kind)(saved.x, saved.y, VEHICLE_RADIUS[kind]) ? saved : world.parking[kind];
      return createVehicle(kind, { x: at.x, y: at.y, dir: at.dir ?? 0 });
    };
    play.vehicles = { bike: spot("bike"), hauler: spot("hauler") };
    // What the place itself has to ride. It isn't saved: every time one comes back, it stands where it belongs.
    for (const ride of world.rides ?? []) if (RIDES[ride.kind]) play.vehicles[ride.id] = createVehicle(ride.kind, ride);
  }

  function sync(state) {
    tasks.clear();
    for (const milestone of state?.milestones ?? []) for (const t of milestone.tasks ?? []) tasks.set(t.id, t);
    const events = game.reconcile(play.save, state);
    if (!events.length) return;
    play.flights = play.flights.filter((f) => !events.some((e) => e.taskId === f.taskId));
    const gone = events.filter((e) => e.type === "removed").map((e) => e.taskId);
    if (play.crane && events.some((e) => e.taskId === play.crane.taskId)) play.crane = null;
    if (gone.length) hooks.toast(`${gone.join(", ")} ${gone.length === 1 ? "isn't" : "aren't"} in the plan any more, so ${gone.length === 1 ? "its piece is" : "their pieces are"} gone too.`, "warn");
    const back = events.filter((e) => e.type === "returned").map((e) => e.taskId);
    if (back.length) hooks.toast(back.length === 1 ? `${back[0]} went back to work: its piece is at the workshop again.` : `${back.join(", ")} went back to work: their pieces are at the workshops again.`, "warn");
    if (back.length) hooks.sound("returned");
    hooks.changed();
  }

  // ---------------------------------------------------------------- distances

  const away = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function readyLot(at, reach) {
    let best = null;
    for (const yard of hooks.world()?.yards ?? []) for (const lot of yard.lots ?? []) {
      if (!game.pieceReady(task(lot.taskId)) || game.whereIs(play.save, lot.taskId) !== "bench" || !piece(lot.taskId)) continue;
      const d = away(at, { x: lot.x + LOT.look.x, y: lot.y + LOT.look.y - 8 });
      if (d < reach && d < (best?.d ?? Infinity)) best = { lot, taskId: lot.taskId, d };
    }
    return best;
  }

  function groundPiece(at, reach) {
    let best = null;
    for (const [taskId, p] of Object.entries(play.save.ground)) {
      const d = away(at, p);
      if (d < reach && d < (best?.d ?? Infinity)) best = { taskId, d, at: p };
    }
    return best;
  }

  const siteSpot = (spot) => {
    const site = hooks.world()?.site;
    return site ? { x: site.x + spot.x, y: site.y + spot.y } : null;
  };
  const bayCentre = () => siteSpot({ x: SITE.bay.x + SITE.bay.w / 2, y: SITE.bay.y + SITE.bay.h / 2 });
  // Any part of the rig over the marked bay (or right beside it) will do: this is not a parking test.
  function trailerInBay() {
    const site = hooks.world()?.site;
    if (!site || !play.vehicles) return false;
    const x = site.x + SITE.bay.x - NEAR.bay;
    const y = site.y + SITE.bay.y - NEAR.bay;
    const over = (at) => at.x > x && at.x < x + SITE.bay.w + NEAR.bay * 2 && at.y > y && at.y < y + SITE.bay.h + NEAR.bay * 2;
    return over(play.vehicles.hauler) || over(trailerCentre(play.vehicles.hauler));
  }

  function onSite(at) {
    const site = hooks.world()?.site;
    return Boolean(site && at && at.x > site.x && at.x < site.x + SITE.w && at.y > site.y && at.y < site.y + SITE.h);
  }

  function climbing(at) {
    const site = hooks.world()?.site;
    return Boolean(site && !play.riding && at.x > site.x + SITE.climb.x && at.x < site.x + SITE.climb.x + SITE.climb.w && at.y > site.y + SITE.climb.y - 8 && at.y < site.y + SITE.pedestal.y + 6);
  }

  // ---------------------------------------------------------------- what Space does here: { label, run } | null

  const pieces = (n) => `${n} piece${n === 1 ? "" : "s"}`;

  function action() {
    const p = hooks.player();
    const { save } = play;
    if (!p || !hooks.world() || !play.vehicles) return null;
    if (play.riding === "hauler") {
      const cargo = cargoAction(p);
      if (cargo) return cargo;
      if (save.trailer.length && trailerInBay() && !play.crane) return { label: `the crane places ${pieces(save.trailer.length)}`, run: startCrane };
      const at = play.cargo ? null : readyLot(p, NEAR.haulerLot);
      const loose = at || play.cargo ? null : groundPiece(p, NEAR.bikeLot);
      const id = at?.taskId ?? loose?.taskId;
      if (id) return save.trailer.length < TRAILER_CAPACITY ? { label: `load ${id}`, run: () => loadFrom(id) } : { label: `the trailer is full (${TRAILER_CAPACITY}): take it to the build`, run: () => hooks.sound("no") };
      return { label: "get off", run: getOff };
    }
    if (play.riding === "bike") {
      const at = save.hand ? null : readyLot(p, NEAR.bikeLot);
      return at ? { label: `pick up ${at.taskId}`, run: () => take(at.taskId) } : { label: "get off", run: getOff };
    }
    if (play.riding) return { label: "get off", run: getOff };
    const { bike, hauler } = play.vehicles;
    const nearTrailer = away(p, trailerCentre(hauler)) < NEAR.trailer;
    if (save.hand) {
      if (play.cut && hooks.world().site && game.placeDistance(hooks.world().site, play.cut, save.hand, p) <= game.SNAP) return { label: `put ${save.hand} in its place`, run: putInPlace };
      if (nearTrailer && !play.cargo && save.trailer.length < TRAILER_CAPACITY) return { label: `load ${save.hand} (${save.trailer.length}/${TRAILER_CAPACITY})`, run: () => loadFrom(save.hand) };
      if (away(p, bike) < NEAR.vehicle) return { label: `ride with ${save.hand}`, run: () => ride("bike") };
      return null;
    }
    const loose = groundPiece(p, game.REACH);
    if (loose) return { label: `pick up ${loose.taskId}`, run: () => take(loose.taskId) };
    const lever = siteSpot(SITE.lever);
    if (lever && away(p, lever) < NEAR.lever && save.trailer.length && !play.crane) return trailerInBay() ? { label: `the crane places ${pieces(save.trailer.length)}`, run: startCrane } : { label: "bring the trailer to the bay first", run: () => hooks.sound("no") };
    const at = readyLot(p, 44);
    if (at) return { label: `pick up ${at.taskId}`, run: () => take(at.taskId) };
    if (away(p, bike) < NEAR.vehicle) return { label: `ride the ${skin("bike")}`, run: () => ride("bike") };
    if (away(p, hauler) < NEAR.vehicle) return { label: `drive the ${skin("hauler")}`, run: () => ride("hauler") };
    if (nearTrailer && save.trailer.length && !play.crane) return { label: `take ${save.trailer.at(-1)} off the trailer`, run: takeOffTrailer };
    const other = nearestVehicle(p);
    if (other && other.d < reachOf(other.key)) return { label: rideLabel(other.key), run: () => ride(other.key) };
    return null;
  }

  // The trailer also carries for the monument in the night city: from the stack beside it to the marked spot in front.
  function cargoAction(p) {
    const monument = hooks.monument?.();
    if (!monument || play.save.trailer.length) return null;
    const by = (spot) => Math.min(away(p, spot), away(trailerCentre(play.vehicles.hauler), spot)) < NEAR.pad;
    const { cargo } = play;
    if (cargo) {
      const site = monument.sites.find((s) => s.id === cargo.site);
      if (!by(site.pad.drop)) return null;
      return { label: `hand ${cargo.loads.length === 1 ? "the load" : `all ${cargo.loads.length} loads`} to the crane`, run() {
        play.cargo = null;
        hooks.built(monument.unload(cargo.site, cargo.loads));
      } };
    }
    const site = monument.sites.find((s) => by(s.pad.stack));
    if (monument.near(site?.pad.stack.x, site?.pad.stack.y)?.action !== "take") return null; // all of it is built, or on the way
    return { label: "load the trailer for the monument", run() {
      const { loads, events } = monument.load(site.id, TRAILER_CAPACITY);
      if (loads.length) play.cargo = { site: site.id, loads };
      hooks.built(events);
    } };
  }
  // What lies on the trailer, as pictures.
  const loaded = () => (play.cargo ? play.cargo.loads.map(loadPiece) : play.save.trailer.filter((id) => !inAir(id) && play.crane?.taskId !== id).map(piece).filter(Boolean));
  const loads = () => play.cargo?.loads.length ?? play.save.trailer.length;

  // ---------------------------------------------------------------- the moves

  function fly(taskId, from, to, life, done = null) {
    if (hooks.reduced()) return done?.();
    play.flights.push({ taskId, from, to, born: hooks.time(), life, done });
  }

  const benchSpot = (taskId) => {
    for (const yard of hooks.world()?.yards ?? []) for (const lot of yard.lots ?? []) if (lot.taskId === taskId) return { x: lot.x + LOT.bench.x + LOT.bench.w / 2, y: lot.y + LOT.bench.y + LOT.bench.h / 2 };
    return null;
  };
  const whereNow = (taskId) => play.save.ground[taskId] ?? benchSpot(taskId) ?? { ...hooks.player() };
  const overHead = () => {
    const p = hooks.player();
    return { x: p.x, y: p.y - PERSON.h - 8 };
  };

  function take(taskId) {
    const from = { ...whereNow(taskId) };
    if (!game.pickUp(play.save, task(taskId)).ok) return hooks.sound("no");
    fly(taskId, from, overHead, FLIGHT.pick);
    hooks.sound("pick");
    if (!play.save.seen.carry) {
      play.save.seen.carry = true;
      hooks.toast("Follow the arrow to the build and line the piece up with its glowing place.", "tip");
    }
    hooks.changed();
  }

  function loadFrom(taskId) {
    const fromHand = play.save.hand === taskId;
    const from = fromHand ? overHead() : { ...whereNow(taskId) };
    const result = game.load(play.save, fromHand ? null : task(taskId));
    if (!result.ok) return hooks.sound("no");
    fly(taskId, from, () => trailerCentre(play.vehicles.hauler), FLIGHT.load, () => hooks.sound("load"));
    hooks.changed();
  }

  function takeOffTrailer() {
    const from = { ...trailerCentre(play.vehicles.hauler) };
    if (!game.unload(play.save).ok) return hooks.sound("no");
    fly(play.save.hand, from, overHead, FLIGHT.pick);
    hooks.sound("unload");
    hooks.changed();
  }

  function dropDown() {
    const p = hooks.player();
    if (!play.save.hand || play.riding || !p) return false;
    game.dropDown(play.save, { x: p.x, y: p.y + game.DROP });
    hooks.sound("drop");
    hooks.changed();
    return true;
  }

  function putInPlace() {
    const taskId = play.save.hand;
    const result = game.place(play.save, hooks.state(), play.cut, hooks.world().site, hooks.player(), new Date().toISOString());
    if (!result.ok) return hooks.sound("no");
    announce(result.events, taskId);
  }

  function announce(events, taskId) {
    const slot = game.slotOf(hooks.world().site, play.cut, taskId);
    const primer = isPrimer(taskId);
    // the biggest thing that happened is the one that's heard
    const heard = ["build-complete", "assembly-complete", "part-complete", "placed"].find((type) => events.some((e) => e.type === type && (type !== "part-complete" || e.title)));
    if (heard) hooks.sound({ "build-complete": "complete", "assembly-complete": "assembly", "part-complete": "part", placed: "place" }[heard]);
    if (heard && heard !== "placed") hooks.sound("place");
    for (const e of events) {
      if (e.type === "placed") {
        for (const [dx, dy] of [[0, 0], [-slot.w / 3, slot.h / 4], [slot.w / 3, -slot.h / 4]]) hooks.fx({ kind: "spark", x: Math.round(slot.x + dx), y: Math.round(slot.y + dy), color: "#ffcf4d", life: 0.7 });
        if (primer && !play.save.seen.primer) {
          play.save.seen.primer = true;
          hooks.toast("It's in, in primer. Its full paint comes after your tour (/qa).", "tip");
        } else hooks.toast(`${taskId} is in: ${piece(taskId)?.part ?? "its place"}.`, "good");
      } else if (e.type === "part-complete" && e.title) {
        hooks.banner(e.title, "part complete");
      } else if (e.type === "assembly-complete") {
        hooks.banner(e.title, `${e.milestoneId} is assembled`);
      } else if (e.type === "build-complete") {
        hooks.banner(play.blueprint?.name ?? "The build", "every piece is in place");
        play.cheerUntil = hooks.time() + 6;
      }
    }
    hooks.changed();
  }

  // ---------------------------------------------------------------- the crane

  function startCrane() {
    if (play.crane) return;
    if (hooks.reduced()) {
      while (game.craneNext(play.save) && landNext(game.craneNext(play.save)));
      return;
    }
    nextCrane();
  }
  function nextCrane() {
    const taskId = trailerInBay() ? game.craneNext(play.save) : null; // driven away: it stops after the piece in the air
    const slot = taskId && game.slotOf(hooks.world()?.site, play.cut, taskId);
    play.crane = slot ? { taskId, born: hooks.time(), tx: slot.x, ty: slot.y } : null;
    if (play.crane) hooks.sound("crane");
  }
  function landNext(taskId) {
    const result = game.craneLand(play.save, hooks.state(), play.cut, taskId, new Date().toISOString());
    if (result.ok) announce(result.events, taskId);
    return result.ok;
  }

  // ---------------------------------------------------------------- riding

  // The nearest point of a wall decides: a cell of the mask is 4 px, so a body slides along a wall where it's seen.
  const CELL = 4;
  function touches(world, x, y, radius, wall) {
    for (let cy = Math.floor((y - radius) / CELL); cy <= Math.floor((y + radius) / CELL); cy += 1)
      for (let cx = Math.floor((x - radius) / CELL); cx <= Math.floor((x + radius) / CELL); cx += 1) {
        const nx = Math.max(cx * CELL, Math.min(x, cx * CELL + CELL));
        const ny = Math.max(cy * CELL, Math.min(y, cy * CELL + CELL));
        if (Math.hypot(nx - x, ny - y) < radius && wall(world, cx * CELL + 1, cy * CELL + 1)) return true;
      }
    return false;
  }
  const isWater = (world, x, y) => world.surface?.[Math.floor(y / TILE) * world.tilesW + Math.floor(x / TILE)] === SURFACE.WATER;
  const outside = (world, x, y) => x < 0 || y < 0 || x >= world.w || y >= world.h;
  const WALLS = {
    land: blockedAt,
    water: noBoatAt,
    air: (world, x, y) => outside(world, x, y) || (blockedAt(world, x, y) && !isWater(world, x, y)), // over the water too
  };

  function vehicleBlocked(kind) {
    return (x, y, radius = VEHICLE_RADIUS[kind]) => {
      const world = hooks.world();
      if (!world) return true;
      const site = world.site;
      // vehicles stay off the pedestal
      if (site && x > site.x + SITE.pedestal.x - radius && x < site.x + SITE.pedestal.x + SITE.pedestal.w + radius && y > site.y + SITE.climb.y - radius && y < site.y + SITE.pedestal.y + SITE.pedestal.h + radius) return true;
      return touches(world, x, y, radius, WALLS[goesOn(kind)]);
    };
  }

  function ride(key) {
    const kind = play.vehicles?.[key]?.kind;
    if (!kind || play.riding) return false;
    if (RIDES[kind] && play.save.hand) {
      hooks.toast("You need both hands for this: put the piece down first (X).", "warn");
      return false;
    }
    if (kind === "hauler" && play.save.hand) {
      if (play.cargo) {
        hooks.toast("The trailer is full of stone for the monument: put this piece down first (X).", "warn");
        return false;
      }
      if (play.save.trailer.length >= TRAILER_CAPACITY) {
        hooks.toast("The trailer is full: put this piece down first (X).", "warn");
        return false;
      }
      loadFrom(play.save.hand);
    }
    play.riding = key;
    hooks.sound("start");
    // the tractor's tip is about workshops: it waits for a town that has them
    if (!play.save.seen[kind] && (kind !== "hauler" || hooks.world()?.site)) {
      play.save.seen[kind] = true;
      hooks.toast(kind === "hauler" ? `Drive past finished workshops and press Space to load. The trailer takes ${TRAILER_CAPACITY}.` : HINT[goesOn(kind)] ?? (kind === "bike" ? "R gets you off. V calls it to you from anywhere." : "R gets you off. It stays where you leave it."), "tip");
    }
    return true;
  }

  const HINT = {
    water: "Sail out to sea, or along the coast. R at a shore or a jetty: off you get.",
    air: "It flies over water too. R sets you down where there's ground.",
  };
  const driven = (x, y, radius, from) => Boolean(hooks.traffic?.(x, y, radius, from));

  function getOff() {
    const p = hooks.player();
    const v = ridden();
    if (!v || !p) return false;
    const spot = standBeside(v, (x, y) => hooks.blocked(x, y) || driven(x, y, 5));
    if (!spot) {
      hooks.toast(goesOn(v.kind) === "water" ? "Too deep here. Steer to the shore or a jetty first." : "Nothing to stand on here. Fly back over the ground first.", "warn");
      hooks.sound("no");
      return false;
    }
    Object.assign(p, spot);
    hooks.sound("stop"); // while it still knows which one
    play.riding = null;
    remember();
    hooks.changed();
    return true;
  }

  // Where a person can stand beside it, or null: out at sea there's no such place.
  function standBeside(v, blocked) {
    const at = getOffSpot(v, blocked);
    if (at && !blocked(at.x, at.y)) return at;
    if (goesOn(v.kind) === "land") return at ?? { x: Math.round(v.x), y: Math.round(v.y) };
    for (let r = 12; r <= ASHORE; r += 4) for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      const spot = { x: Math.round(v.x + Math.cos(a) * r), y: Math.round(v.y + Math.sin(a) * r) };
      if (!blocked(spot.x, spot.y)) return spot;
    }
    return null;
  }

  // Into a city on a vehicle, or back in the saddle where it stands (no `at`). at: { x, y, dir }. A ride from
  // another place comes along as a visitor, and is back home when they leave without it.
  function driveIn(kind, at = null) {
    const key = kind === "bike" || kind === "hauler" ? kind : "visitor";
    if (!play.vehicles || (!at && !play.vehicles[key])) return false;
    if (at) play.vehicles[key] = createVehicle(kind, at);
    play.riding = key;
    const on = seat(play.vehicles[key], hooks.world()?.biome);
    Object.assign(hooks.player(), { x: on.x, y: on.y, moving: false });
    return true;
  }
  function halt() {
    if (play.riding) Object.assign(play.vehicles[play.riding], { vx: 0, vy: 0, speed: 0 });
  }

  // From the land one reaches a boat a little further out than a bike.
  const reachOf = (key) => (goesOn(play.vehicles[key].kind) === "water" ? ASHORE : NEAR.vehicle);
  const nearestVehicle = (at) => {
    let best = null;
    for (const [key, v] of Object.entries(play.vehicles ?? {})) {
      const d = away(at, v);
      if (d - reachOf(key) < (best ? best.d - reachOf(best.key) : Infinity)) best = { key, d };
    }
    return best;
  };
  const RIDE_VERB = { horse: "ride the", camel: "ride the", dogsled: "take the", hoverboard: "hop on the", ray: "ride the", beetle: "ride the", snowmobile: "ride the", jetski: "ride the", loop: "ride the", bike: "ride the" };
  const rideLabel = (key) => {
    const { kind } = play.vehicles[key];
    const name = skin(kind);
    return `${RIDE_VERB[kind] ?? (goesOn(kind) === "water" ? "take the" : "drive the")} ${RIDES[kind] ? name.toLowerCase() : name}`;
  };

  function toggleRide() {
    if (play.riding) return getOff();
    const near = nearestVehicle(hooks.player());
    if (near && near.d < reachOf(near.key) + 12) return ride(near.key);
    hooks.toast("Nothing to ride here. V calls your bike, V twice the hauler.", "tip");
    return false;
  }

  // A whistle brings the bike; a second one right after it, the hauler (with whatever is on its trailer).
  function whistle() {
    const p = hooks.player();
    if (!play.vehicles || play.riding || !p) return;
    const kind = hooks.time() - play.lastWhistle < CALL_AGAIN ? "hauler" : "bike";
    play.lastWhistle = kind === "bike" ? hooks.time() : -Infinity;
    const isBlocked = vehicleBlocked(kind);
    const others = kind === "hauler" ? [play.vehicles.bike] : [play.vehicles.hauler, trailerCentre(play.vehicles.hauler)];
    for (let r = 28; r <= 126; r += 14) for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      const x = p.x + Math.cos(a) * r;
      const y = p.y + Math.sin(a) * r;
      if (isBlocked(x, y, VEHICLE_RADIUS[kind] + 2)) continue;
      if (others.some((at) => away(at, { x, y }) < 46)) continue; // side by side, never on top of each other
      play.vehicles[kind] = createVehicle(kind, { x, y, dir: x < p.x ? 0 : 4 });
      hooks.fx({ kind: "smoke", x: Math.round(x), y: Math.round(y), life: 0.8 });
      hooks.sound("whistle");
      if (kind === "bike") hooks.toast(`V again calls the ${skin("hauler")}.`, "tip");
      remember();
      hooks.changed();
      return;
    }
    hooks.toast(`No room for the ${skin(kind)} here.`, "warn");
  }

  function remember() {
    const p = hooks.player();
    const spot = (v) => ({ x: Math.round(v.x), y: Math.round(v.y), dir: v.heading });
    if (play.vehicles) play.save.vehicles = { bike: spot(play.vehicles.bike), hauler: spot(play.vehicles.hauler) };
    // On a vehicle: where they would get off, so nobody comes back standing in a seat.
    // Out at sea there's no such place: the last one stays.
    const at = p && ridden() ? standBeside(ridden(), hooks.blocked) : p;
    if (at) play.save.player = { x: Math.round(at.x), y: Math.round(at.y) };
  }

  // One frame. input: { dx, dy, boost }. Returns true while the owner is on a vehicle (the page doesn't walk then).
  function step(dt, input) {
    const now = hooks.time();
    for (const f of play.flights.filter((x) => now - x.born >= x.life)) f.done?.();
    play.flights = play.flights.filter((f) => now - f.born < f.life);
    if (play.crane && now - play.crane.born >= FLIGHT.crane) {
      landNext(play.crane.taskId);
      nextCrane();
    }
    if (!play.vehicles) return false;
    const still = { dx: 0, dy: 0, boost: false };
    for (const [key, v] of Object.entries(play.vehicles)) {
      const mine = play.riding === key;
      if (!mine && RIDES[v.kind] && !v.speed) continue; // it stands where the place put it
      const wall = vehicleBlocked(v.kind);
      const from = { x: v.x, y: v.y };
      play.vehicles[key] = stepVehicle(v, mine ? input : still, dt, mine && goesOn(v.kind) !== "water" ? (x, y, radius) => wall(x, y, radius) || driven(x, y, radius, from) : wall, { load: v.kind === "hauler" ? loads() : 0 });
    }
    if (!play.riding) return false;
    const at = seat(play.vehicles[play.riding], hooks.world()?.biome);
    Object.assign(hooks.player(), { x: at.x, y: at.y, moving: false });
    if (play.riding === "hauler" && play.save.trailer.length && !play.save.seen.bay && onSite(hooks.player()) && !trailerInBay()) {
      play.save.seen.bay = true;
      hooks.toast("Drive onto the marked bay on the right: the crane unloads there.", "tip");
    }
    return true;
  }

  // ---------------------------------------------------------------- what's drawn

  function flightDrawables(t) {
    return play.flights.map((f) => {
      const p = piece(f.taskId);
      const k = Math.min(1, (t - f.born) / f.life);
      const to = typeof f.to === "function" ? f.to() : f.to;
      const x = f.from.x + (to.x - f.from.x) * k;
      const y = f.from.y + (to.y - f.from.y) * k - Math.sin(k * Math.PI) * 22;
      return p && { key: null, x: x - 32, y: y - 32, w: 64, h: 64, sortY: y + 64, layer: 1.5, paint: (s) => paintLoose(s, p, x, y, 32, isPrimer(f.taskId)) };
    }).filter(Boolean);
  }

  // A loose piece centred on (cx, cy), at most `max` px in either direction.
  function paintLoose(s, p, cx, cy, max, primer) {
    const k = Math.min(1, max / Math.max(p.w, p.h, 1));
    paintPiece(s, p, Math.round(cx - (p.w * k) / 2), Math.round(cy - (p.h * k) / 2), { max, primer });
  }

  // Loose pieces as pictures the page can keep: pieces in their hands and on the ground hardly ever change.
  function looseDrawable(name, p, cx, cy, max, sortY, layer = 1) {
    const size = max + 4;
    return { key: `piece:${name}:${p.taskId}:${p.w}x${p.h}:${p.x},${p.y}:${max}:${isPrimer(p.taskId) ? 1 : 0}:${play.cutId ?? 0}`, x: Math.round(cx - size / 2), y: Math.round(cy - size / 2), w: size, h: size, sortY, layer, paint: (s) => paintLoose(s, p, size / 2, size / 2, max, isPrimer(p.taskId)) };
  }

  // near(box): is it in the picture? Optional.
  function drawables(t, near = null) {
    const world = hooks.world();
    const out = [];
    if (!world) return out;
    const player = hooks.player();
    for (const [taskId, at] of Object.entries(play.save.ground)) {
      const p = piece(taskId);
      if (p) out.push(looseDrawable("ground", p, at.x, at.y - 10, 32, at.y));
    }
    if (play.vehicles) {
      const onTrailer = loaded();
      const hand = play.save.hand && !inAir(play.save.hand) ? piece(play.save.hand) : null;
      for (const [key, v] of Object.entries(play.vehicles)) {
        const mine = play.riding === key;
        if (!mine && near && !near({ x: v.x - 40, y: v.y - 60, w: 80, h: 90 })) continue;
        out.push(...vehicleDrawables(v, { biome: world.biome, t, time: world.time, rider: mine ? hooks.character() : null, load: key === "hauler" ? onTrailer : [], piece: key === "bike" && mine ? hand : null, reducedMotion: hooks.reduced?.() ?? false }).map((d) => (mine && d.key ? { ...d, show: true } : d)));
      }
    }
    if (play.save.hand && !play.riding && player && !inAir(play.save.hand)) {
      const p = piece(play.save.hand);
      if (p) {
        const box = game.heldBox(player, p);
        const bob = player.moving && !hooks.reduced() ? player.step % 2 : 0;
        out.push(looseDrawable("hand", p, box.cx, box.cy - bob, game.CARRY_MAX, player.y + 0.5));
      }
    }
    out.push(...flightDrawables(t));
    return out;
  }

  function lotLook(taskId) {
    const where = game.whereIs(play.save, taskId);
    const ready = game.pieceReady(task(taskId));
    return { piece: piece(taskId), at: where === "placed" ? "placed" : where !== "bench" ? "away" : ready ? "bench" : "none" };
  }

  function craneLook(t) {
    const c = play.crane;
    if (!c || !play.vehicles) return null;
    const from = trailerCentre(play.vehicles.hauler);
    return { t: Math.min(1, (t - c.born) / FLIGHT.crane), carrying: piece(c.taskId), primer: isPrimer(c.taskId), fx: from.x, fy: from.y, tx: c.tx, ty: c.ty };
  }

  const progress = () => game.progressOfBuild(play.save, hooks.state(), play.cut);
  const status = () => game.buildStatus(play.save, hooks.state());

  // The one place to go next: the piece's place, the bay, or the nearest finished piece. { x, y, kind } | null
  function guide() {
    const world = hooks.world();
    const p = hooks.player();
    if (!world?.site || !p || !play.cut) return null;
    const { save } = play;
    if (save.hand) {
      const stand = play.riding ? bayCentre() : game.standFor(world.site, play.cut, save.hand);
      return stand && { ...stand, kind: "place" };
    }
    if (play.riding === "hauler" && save.trailer.length && onSite(p)) return trailerInBay() ? null : { ...bayCentre(), kind: "place" };
    const ready = readyLot(p, Infinity);
    const loose = groundPiece(p, Infinity);
    if (save.trailer.length && (save.trailer.length >= TRAILER_CAPACITY || (!ready && !loose))) return { ...bayCentre(), kind: "place" };
    if (ready && !(loose && loose.d < ready.d)) return { x: ready.lot.x + LOT.w / 2, y: ready.lot.y + LOT.h / 2, kind: "piece" };
    return loose ? { ...loose.at, kind: "piece" } : null;
  }

  return Object.assign(play, { loaded, loads, setBuild, useSave, parkVehicles, sync, action, dropDown, ride, getOff, toggleRide, whistle, driveIn, halt, step, drawables, lotLook, craneLook, progress, status, guide, onSite, climbing, remember, piece, task, startCrane, loadFrom, take });
}
