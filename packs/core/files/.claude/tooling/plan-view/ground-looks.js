// Loxper city: what every surface looks like in every place, as functions from a world pixel to a colour, and the small
// tables that go with them. Painting without drawing: the pieces of ground are put together in city-ground.js. Pure.

import { mix } from "./world-art.js";
import { P, hash8, slab, tones } from "./pixel-kit.js";

// Four or more tones, picked by a value 0-1 with the ordered pattern blurring the step between two of them.
export const tone = (list, value, q, spread = 0.5) => list[Math.max(0, Math.min(list.length - 1, Math.floor(value * list.length + (q / 15 - 0.5) * spread)))];

// Every painter: (x, y, v, n, r, q) → a packed colour. x, y: world px · v: slow noise (big patches) · n: quick noise
// (a stone's size) · r: a hash 0-255 per pixel · q: the ordered pattern 0-15. `at` is the square's middle, for plazas.
export function surfacesOf(facts) {
  const b = facts.biome;
  const seed = facts.seed;
  const [g0, g1, g2, g3] = b.ground;
  const [p0, p1, p2, p3] = b.park;
  const [r0, r1, r2] = b.road;
  const [w0, w1, w2] = b.walk;
  const [z0, z1, z2] = b.plaza;
  const [d0, d1] = b.dirt;
  // stones in a bond: the joint, or one of a few tones per stone
  const paving = (stoneW, stoneH, shift, list, joint, salt) => {
    const stones = list.map(P);
    const gap = P(joint);
    return (x, y) => {
      const id = slab(x, y, stoneW, stoneH, shift, seed + salt);
      return id < 0 ? gap : stones[id % stones.length];
    };
  };
  const speckled = (list, dark, light, few = 6) => {
    const t = tones(...list);
    const dk = P(dark);
    const lt = P(light);
    return (x, y, v, n, r, q) => (r < few ? dk : r > 255 - few ? lt : tone(t, v * 0.72 + n * 0.28, q));
  };
  const lawn = (stripe, list, dark, light) => {
    const t = tones(...list);
    const dk = P(dark);
    const lt = P(light);
    return (x, y, v, n, r, q) => {
      if (r < 5) return dk;
      if (r > 251) return lt;
      const band = Math.floor((x + y * 0.5) / stripe) & 1;
      return tone(t, (band ? 0.36 : 0.62) + (v - 0.5) * 0.24, q, 0.7);
    };
  };

  switch (b.name) {
    case "sand": {
      const dune = tones(mix(g2, g0, 0.55), g1, g0, g0, mix(g0, g3, 0.5));
      const crest = P(mix(g0, g3, 0.7));
      const trough = P(mix(g0, g2, 0.42));
      const rut = tones(r1, mix(r0, r1, 0.5), r0, mix(r0, "#ffffff", 0.07));
      const chip = P(mix(r0, r2, 0.35));
      const flags = paving(13, 9, 6, [w0, w1, mix(w0, "#ffffff", 0.08), mix(w1, w0, 0.5)], mix(w2, w1, 0.35), 3);
      const court = paving(12, 12, 0, [z0, z1, mix(z0, "#ffffff", 0.1)], mix(z2, z1, 0.5), 5);
      const [teal, clay, cream] = tones(mix(b.roof[0], z0, 0.18), mix(b.roof2[0], z0, 0.2), mix(z0, "#ffffff", 0.35));
      const mat = tones(mix(d0, d1, 0.5), d0, mix(d0, "#ffffff", 0.08));
      return {
        // wind ripples run across the open sand, in patches
        ground: (x, y, v, n, r, q) => {
          const wave = Math.sin(y * 0.62 + Math.sin(x * 0.045 + v * 7) * 2.6 + n * 1.4);
          if (v > 0.44) {
            if (wave > 0.9) return crest;
            if (wave < -0.93) return trough;
          }
          return r < 3 ? trough : tone(dune, v * 0.8 + n * 0.2, q);
        },
        road: (x, y, v, n, r, q) => (r < 5 ? chip : tone(rut, n * 0.6 + v * 0.4, q)),
        walk: (x, y, v, n) => (n > 0.8 ? dune[2] : flags(x, y)),
        plaza: (x, y, v, n, r, q, at) => {
          const dx = Math.abs(x + 0.5 - at.cx);
          const dy = Math.abs(y + 0.5 - at.cy);
          const star = Math.min(Math.max(dx, dy), (dx + dy) * 0.7071);
          if (star < 62 && star >= 58) return teal;
          if (star < 56 && star >= 54) return cream;
          if (star < 54 && star >= 49) return (Math.floor(x / 5) + Math.floor(y / 5)) & 1 ? clay : teal;
          if (star < 49 && star >= 47) return cream;
          // a small diamond at every fourth corner of the tiles
          const mx = ((x % 24) + 24) % 24;
          const my = ((y % 24) + 24) % 24;
          if (star > 62 && Math.abs(mx - 11) + Math.abs(my - 11) < 3) return r & 1 ? teal : clay;
          return court(x, y);
        },
        park: speckled([mix(p2, p0, 0.5), p1, p0, mix(p0, p3, 0.4)], p2, p3, 9),
        lot: (x, y, v, n, r, q) => (r < 4 ? chip : tone(mat, n * 0.7 + v * 0.3, q)),
        alley: (x, y, v, n, r, q) => (r < 6 ? chip : tone(mat, n * 0.5 + v * 0.3, q)),
      };
    }
    case "snow": {
      const field = tones(mix(g2, g1, 0.5), g1, g0, g0, mix(g0, g3, 0.6), g3);
      const cold = P(g2);
      const shine = P("#ffffff");
      const setts = paving(7, 5, 3, [r0, r0, mix(r0, r1, 0.6), mix(r0, "#ffffff", 0.09)], mix(r1, r2, 0.2), 1);
      const drift = tones(mix(r0, g0, 0.28), mix(r0, g0, 0.42), mix(r0, g0, 0.55));
      const flags = paving(12, 8, 6, [w0, w1, mix(w0, "#ffffff", 0.14)], mix(w2, w1, 0.45), 3);
      const court = paving(10, 10, 5, [z0, z1, mix(z0, "#ffffff", 0.22)], mix(z2, z1, 0.35), 5);
      const ring = P(mix(b.accent, z1, 0.55));
      const trod = tones(d1, d0, mix(d0, g1, 0.5), mix(d0, g1, 0.8));
      const clod = P(mix(d1, "#6b5a4a", 0.32));
      const lawnSnow = tones(p2, p1, p0, p0, p3);
      return {
        ground: (x, y, v, n, r, q) => (r === 0 ? shine : r < 3 ? cold : tone(field, v * 0.75 + n * 0.25, q, 0.8)),
        // cleared cobbles; the snow stays where nobody drives
        road: (x, y, v, n, r, q) => (n * 0.6 + v * 0.4 > 0.63 ? tone(drift, (n * 0.6 + v * 0.4 - 0.63) * 4, q, 0.8) : setts(x, y)),
        walk: (x, y, v, n, r, q) => (n > 0.7 ? tone(drift, (n - 0.7) * 5, q, 0.8) : flags(x, y)),
        plaza: (x, y, v, n, r, q, at) => {
          const far = Math.hypot(x + 0.5 - at.cx, y + 0.5 - at.cy);
          if ((far > 50 && far < 53) || (far > 56 && far < 57.5)) return ring;
          if (n * 0.5 + v * 0.5 > 0.66) return tone(drift, (n * 0.5 + v * 0.5 - 0.66) * 5, q, 0.8);
          return court(x, y);
        },
        park: (x, y, v, n, r, q) => (r === 0 ? shine : r < 4 ? lawnSnow[0] : tone(lawnSnow, v * 0.7 + n * 0.3, q, 0.8)),
        lot: (x, y, v, n, r, q) => (r < 7 ? clod : tone(trod, n * 0.6 + v * 0.4, q)),
        alley: (x, y, v, n, r, q) => (r < 5 ? clod : tone(trod, n * 0.6 + v * 0.5, q)),
      };
    }
    case "neon": {
      const plates = tones("#231f45", "#2a2552", "#312c60", "#3a346f");
      const wetPlates = tones("#1d2450", "#26306a", "#2f3d80", "#3c4f98");
      const seam = P("#17132f");
      const lip = P("#4d478a");
      const rib = P("#1f1b3e");
      const [ledA, ledB] = tones("#5fe8d8", "#ff5fa2");
      const [ledAHalo, ledBHalo] = tones("#2f6f8a", "#7a3a78");
      const [hazard, hazardDark] = tones("#c9a03a", "#26213f");
      // wet asphalt takes the blue of the night, or it looks brown beside all this violet
      const asphalt = tones("#20244a", "#272c58", "#2c3264", "#343b74");
      const sheen = tones("#28336e", "#31418a", "#3f57a6");
      const grit = P("#5560a0");
      const flags = paving(16, 16, 0, ["#524a86", "#524a86", "#5a5292", "#4a427a"], "#3b3468", 3);
      const court = tones(z2, mix(z0, z2, 0.45), z0, z1);
      const line = P(mix(z0, b.accent, 0.3));
      const glowA = P(mix(b.accent, z0, 0.15));
      const glowB = P(mix(b.sign, z0, 0.15));
      const haloA = P(mix(b.accent, z0, 0.72));
      const haloB = P(mix(b.sign, z0, 0.72));
      const deck = tones(mix(d1, "#000000", 0.12), d1, d0, mix(d0, w0, 0.3));
      const moss = lawn(10, [p2, p0, p1], p2, p3);
      return {
        // concrete slabs, wet and dark: some ribbed, some with a warning edge, light in a seam here and there
        ground: (x, y, v, n, r, q) => {
          const mx = ((x % 32) + 32) % 32;
          const my = ((y % 32) + 32) % 32;
          const cx = Math.floor(x / 32);
          const cy = Math.floor(y / 32);
          const lit = mx > 29 || mx < 1 ? hash8(cx + (mx < 1 ? -1 : 0), cy >> 2, seed + 31) : 255;
          if (lit < 22) return mx === 31 ? (lit & 1 ? ledA : ledB) : lit & 1 ? ledAHalo : ledBHalo;
          const flat = my > 29 || my < 1 ? hash8(cx >> 2, cy + (my < 1 ? -1 : 0), seed + 32) : 255;
          if (flat < 16) return my === 31 ? (flat & 1 ? ledA : ledB) : flat & 1 ? ledAHalo : ledBHalo;
          if (mx === 31 || my === 31) return seam;
          if (mx === 0 || my === 0) return lip;
          const slabId = hash8(cx, cy, seed + 9);
          if (slabId < 26 && my % 4 === 1 && mx > 3 && mx < 28) return rib;
          if (slabId > 249 && (mx < 4 || my < 4 || mx > 27 || my > 27)) return ((x + y) >> 2) & 1 ? hazard : hazardDark;
          if (n * 0.45 + v * 0.55 > 0.6) return tone(wetPlates, (n * 0.45 + v * 0.55 - 0.6) * 3.2 + ((y >> 1) & 1) * 0.12, q, 0.8);
          return tone(plates, v * 0.5 + slabId / 620 + n * 0.14, q, 0.7);
        },
        // where it's wet the sky lies in it, in flat streaks
        road: (x, y, v, n, r, q) => {
          if (r < 5) return grit;
          const wet = n * 0.5 + v * 0.5;
          if (wet > 0.56) return tone(sheen, (wet - 0.56) * 3 + (hash8(x >> 3, y >> 1, seed + 6) > 170 ? 0.3 : 0), q, 0.7);
          return tone(asphalt, v * 0.6 + n * 0.4, q);
        },
        walk: (x, y) => flags(x, y),
        plaza: (x, y, v, n, r, q, at) => {
          const far = Math.hypot(x + 0.5 - at.cx, y + 0.5 - at.cy);
          if (far > 47.5 && far < 49) return glowA;
          if (far > 45 && far < 51.5) return haloA;
          if (far > 60 && far < 61.2) return glowB;
          if (far > 58 && far < 63.5) return haloB;
          const a = (((x + y) % 24) + 24) % 24;
          const c = (((x - y) % 24) + 24) % 24;
          if (!a || !c) return line;
          return tone(court, v * 0.5 + hash8(Math.floor((x + y) / 24), Math.floor((x - y) / 24), seed) / 510, q, 0.3);
        },
        park: moss,
        lot: (x, y, v, n, r) => {
          const mx = ((x % 16) + 16) % 16;
          const my = ((y % 16) + 16) % 16;
          if (mx === 15 || my === 15) return deck[0];
          if ((mx === 2 || mx === 12) && (my === 2 || my === 12)) return deck[3];
          return r < 6 ? deck[0] : hash8(x >> 4, y >> 4, seed) > 110 ? deck[1] : deck[2];
        },
        alley: (x, y, v, n, r, q) => (r < 8 ? grit : tone(asphalt, 0.2 + n * 0.6, q)),
      };
    }
    case "rust": {
      const setts = paving(6, 4, 3, [r0, r1, mix(r0, r1, 0.5), mix(r0, "#000000", 0.1)], mix(r0, "#000000", 0.26), 1);
      const cinder = tones(mix(r0, "#000000", 0.2), r0, r1);
      const flags = paving(9, 6, 4, [w0, w1, mix(w0, w2, 0.3), mix(w0, "#c96a30", 0.18)], mix(w2, "#000000", 0.18), 3);
      const brick = paving(8, 4, 4, [z0, z1, mix(z1, "#a8501e", 0.25), mix(z0, z2, 0.3)], mix(z2, "#000000", 0.12), 5);
      const steel = tones("#565b63", "#6b7079", "#7d838c");
      const slag = tones(mix(d1, "#000000", 0.18), d1, d0, mix(d0, w0, 0.3));
      const yellow = P(mix(b.accent, z2, 0.3));
      const scrub = tones(mix(g2, g0, 0.55), p2, p0, p1);
      const straw = P(p3);
      return {
        ground: speckled([mix(g2, g0, 0.4), mix(g2, g0, 0.7), g1, g0, mix(g0, g3, 0.4)], mix(g2, "#000000", 0.05), mix(g0, g3, 0.8), 4),
        road: (x, y, v, n, r, q) => (n > 0.72 ? tone(cinder, r / 255, q) : setts(x, y)),
        walk: (x, y) => flags(x, y),
        plaza: (x, y, v, n, r, q, at) => {
          const far = Math.max(Math.abs(x + 0.5 - at.cx), Math.abs(y + 0.5 - at.cy));
          if (far > 44 && far < 54) {
            if (far < 45 || far > 53) return steel[0];
            // chequer plate
            const k = (((x + (Math.floor(y / 3) & 1 ? 3 : 0)) % 6) + 6) % 6;
            return ((y % 3) + 3) % 3 === 1 && k < 2 ? steel[2] : steel[1];
          }
          if (far > 56 && far < 59) return (Math.floor((x + y) / 6) & 1) ? yellow : steel[0];
          return brick(x, y);
        },
        park: (x, y, v, n, r, q) => (r < 8 ? scrub[1] : r > 249 ? straw : tone(scrub, v * 0.5 + n * 0.55, q, 0.8)),
        lot: (x, y, v, n, r, q) => (r < 10 ? slag[0] : r > 250 ? slag[3] : tone(slag, n * 0.6 + v * 0.4, q)),
        alley: (x, y, v, n, r, q) => (r < 12 ? cinder[0] : tone(slag, n * 0.5 + v * 0.3, q)),
      };
    }
    case "harbor": {
      const quay = tones(mix(g1, g2, 0.4), g1, g0, mix(g0, g3, 0.3));
      const joint = P(mix(g2, g1, 0.25));
      const lip = P(mix(g0, g3, 0.5));
      const asphalt = tones(r1, r0, r0, mix(r0, "#ffffff", 0.06));
      const grit = P(mix(r0, "#ffffff", 0.14));
      const flags = paving(12, 12, 6, [w0, w1, mix(w0, "#ffffff", 0.12)], mix(w2, w1, 0.3), 3);
      const court = paving(16, 8, 8, [z0, z1, mix(z0, "#ffffff", 0.12)], mix(z2, z1, 0.45), 5);
      const navy = P(mix(b.roof[0], z1, 0.15));
      const pale = P(mix(z0, "#ffffff", 0.55));
      const amber = tones(mix(b.accent, z1, 0.2), mix(b.accent, "#ffffff", 0.45));
      const plank = tones(mix(d1, "#000000", 0.12), d1, d0, mix(d0, "#ffffff", 0.1));
      return {
        // poured quay concrete in long bays
        ground: (x, y, v, n, r, q) => {
          const mx = ((x % 48) + 48) % 48;
          const my = ((y % 32) + 32) % 32;
          if (mx === 47 || my === 31) return joint;
          if (mx === 0 || my === 0) return lip;
          return r < 4 ? joint : tone(quay, v * 0.62 + hash8(Math.floor(x / 48), Math.floor(y / 32), seed + 9) / 900 + n * 0.12, q, 0.7);
        },
        road: (x, y, v, n, r, q) => (r < 5 ? grit : tone(asphalt, v * 0.6 + n * 0.4, q)),
        walk: (x, y) => flags(x, y),
        // a compass rose in the middle of the square
        plaza: (x, y, v, n, r, q, at) => {
          const dx = x + 0.5 - at.cx;
          const dy = y + 0.5 - at.cy;
          const ax = Math.abs(dx);
          const ay = Math.abs(dy);
          const far = Math.hypot(dx, dy);
          if (far < 64) {
            if (far > 60) return navy;
            const long = Math.min(ax, ay) * 5.2 + Math.max(ax, ay) < 58;
            const u = (ax + ay) * 0.7071;
            const k = Math.abs(ax - ay) * 0.7071;
            if (long) return (ax > ay ? dx * dy > 0 : dx * dy < 0) ? navy : pale;
            if (u + k * 4.2 < 44) return k < 0.8 ? pale : amber[ax > ay ? 0 : 1];
            if (far > 57) return pale;
          }
          return court(x, y);
        },
        park: lawn(9, [p2, p0, p1, mix(p1, p3, 0.35)], p2, p3),
        lot: (x, y, v, n, r) => {
          // timber decking
          const my = ((y % 6) + 6) % 6;
          const row = Math.floor(y / 6);
          const mx = (((x + hash8(row, 0, seed) * 3) % 40) + 40) % 40;
          if (my === 5 || mx === 39) return plank[0];
          return r < 7 ? plank[0] : plank[1 + (hash8(row, Math.floor((x + hash8(row, 0, seed) * 3) / 40), seed) % 3)];
        },
        alley: (x, y, v, n, r, q) => (r < 8 ? joint : tone(quay, 0.12 + n * 0.5, q)),
      };
    }
    case "orbit": {
      const dust = tones(mix(g2, g1, 0.45), g1, g0, g0, mix(g0, g3, 0.35));
      const dim = P(g2);
      const lit = P(g3);
      const metal = tones(mix(r0, "#000000", 0.14), r0, r1);
      const panel = (sizeX, sizeY, list, gap, shine) => {
        const t = list.map(P);
        const j = P(gap);
        const l = P(shine);
        return (x, y) => {
          const mx = ((x % sizeX) + sizeX) % sizeX;
          const my = ((y % sizeY) + sizeY) % sizeY;
          if (mx === sizeX - 1 || my === sizeY - 1) return j;
          if (mx === 0 || my === 0) return l;
          return t[hash8(Math.floor(x / sizeX), Math.floor(y / sizeY), seed) % t.length];
        };
      };
      const walkway = panel(16, 16, [w0, w0, w1], w2, mix(w0, "#ffffff", 0.35));
      const lotPlate = panel(16, 16, [mix(d0, w2, 0.45), mix(d1, w2, 0.45), mix(d0, w1, 0.4)], mix(d1, "#000000", 0.25), mix(d0, w0, 0.45));
      const white = tones(z0, z1, mix(z0, "#ffffff", 0.3));
      const seam = P(z2);
      const blue = P(b.trim);
      const orange = P(b.accent);
      const film = P(mix(r0, g1, 0.35));
      const garden = lawn(8, [p2, p0, p1], p2, p3);
      return {
        ground: (x, y, v, n, r, q) => (r < 3 ? dim : r > 253 ? lit : tone(dust, v * 0.7 + n * 0.3, q, 0.8)),
        // floor plates, two tiles long, with a dusty film
        road: (x, y, v, n, r, q) => {
          const mx = ((x % 32) + 32) % 32;
          const my = ((y % 32) + 32) % 32;
          if (mx === 31 || my === 31) return metal[0];
          if (n > 0.74 && q < 8) return film;
          return (Math.floor(x / 32) + Math.floor(y / 32)) & 1 ? metal[1] : metal[2];
        },
        walk: (x, y) => walkway(x, y),
        plaza: (x, y, v, n, r, q, at) => {
          const dx = x + 0.5 - at.cx;
          const dy = y + 0.5 - at.cy;
          const far = Math.hypot(dx, dy);
          if (far > 52 && far < 56) return blue;
          if (far > 58 && far < 60) return Math.floor((Math.atan2(dy, dx) / Math.PI) * 24 + 48) & 1 ? orange : white[2];
          // hexagon tiles
          const row = Math.floor(y / 12);
          const xx = x + (row & 1 ? 7 : 0);
          const col = Math.floor(xx / 14);
          const mx = xx - col * 14;
          const my = y - row * 12;
          if (mx === 0 || (my < 3 && Math.abs(mx - 7) >= my * 2 + 1 && Math.abs(mx - 7) <= my * 2 + 3)) return seam;
          return white[hash8(col, row, seed) % 5 > 3 ? 1 : hash8(col, row, seed) % 7 ? 0 : 2];
        },
        park: garden,
        lot: (x, y, v, n, r) => (r < 4 ? dim : lotPlate(x, y)),
        alley: (x, y, v, n, r, q) => (r < 12 ? dim : tone(dust, 0.02 + n * 0.45, q)),
      };
    }
    case "cave": {
      // rough rock, trodden in places; lamps and moss give it its colour
      const rock = tones("#2b2436", mix(g2, g0, 0.6), g0, g1, mix(g1, g3, 0.35), g3);
      const chip = P("#6d6080");
      const pit = P("#241e2d");
      const setts = paving(8, 6, 4, [r0, r1, mix(r0, r2, 0.3), mix(r0, "#a08468", 0.3)], mix(r2, "#1c1610", 0.3), 1);
      const earth = tones(mix(r1, r2, 0.6), r1, r0, mix(r0, "#a08468", 0.3));
      const flags = paving(14, 10, 7, [w0, w1, mix(w0, "#b8a490", 0.25), mix(w1, w2, 0.35)], mix(w2, "#1c1610", 0.25), 3);
      const court = paving(18, 12, 9, [z0, z1, mix(z0, "#c9b8a4", 0.25), mix(z1, z2, 0.3)], mix(z2, "#1c1610", 0.2), 5);
      const [glowA, glowB, glowC] = tones("#5fe0d0", "#2f8f88", mix(z1, "#2f8f88", 0.5));
      const mat = tones(mix(d1, "#1c1610", 0.3), d1, d0, mix(d0, "#8a7460", 0.4));
      const moss = tones(p2, mix(p2, p0, 0.5), p0, p1, mix(p1, p3, 0.18));
      const [spore, dimSpore] = tones(p3, mix(p1, p3, 0.45));
      return {
        ground: (x, y, v, n, r, q, e) => (r < 4 ? pit : r > 252 ? chip : tone(rock, 0.18 + v * 0.42 + n * 0.12 + e * 2.6, q, 0.7)),
        road: (x, y, v, n, r, q, e) => (n * 0.6 + v * 0.4 > 0.5 ? (r < 6 ? pit : tone(earth, n * 0.5 + v * 0.35 + e * 2, q)) : setts(x, y)),
        walk: (x, y, v, n, r, q) => (n > 0.82 ? tone(earth, r / 300, q) : flags(x, y)),
        // an old ring of crystal set into the floor
        plaza: (x, y, v, n, r, q, at) => {
          const dx = x + 0.5 - at.cx;
          const dy = y + 0.5 - at.cy;
          const far = Math.hypot(dx, dy);
          if (far > 40 && far < 71) {
            if (Math.abs(far - 44) < 1 || Math.abs(far - 67) < 1) return glowB;
            if (Math.abs(far - 44) < 2.4 || Math.abs(far - 67) < 2.4) return glowC;
            const turn = ((Math.atan2(dy, dx) / Math.PI) * 8 + 16.5) % 1;
            if (Math.abs(turn - 0.5) * (far / 4) < 3.4 - Math.abs(far - 55.5) * 0.42) return Math.abs(far - 55.5) + Math.abs(turn - 0.5) * 14 < 3 ? glowA : glowB;
          }
          return court(x, y);
        },
        park: (x, y, v, n, r, q, e) => (r > 253 ? spore : r > 247 ? dimSpore : r < 6 ? moss[0] : tone(moss, v * 0.55 + n * 0.3 + e * 1.8, q, 0.9)),
        lot: (x, y, v, n, r, q) => (r < 8 ? mat[0] : r > 251 ? mat[3] : tone(mat, n * 0.6 + v * 0.4, q)),
        alley: (x, y, v, n, r, q) => (r < 8 ? mat[0] : tone(mat, 0.05 + n * 0.55 + v * 0.3, q)),
      };
    }
    case "rift": {
      // a turf of tiny crystals: every little facet has a light and a dark side
      const turf = tones("#46307e", "#54398f", g0, g1, "#7a50b2", g3);
      const glass = (size, list, joint, lit, salt) => {
        const t = tones(...list);
        const [j, l] = tones(joint, lit);
        return (x, y) => {
          // long lozenges, laid like scales
          const a = Math.floor((x + y * 2) / size);
          const c = Math.floor((x - y * 2 + 4096 * size) / size);
          const fa = (x + y * 2) - a * size;
          const fc = (x - y * 2 + 4096 * size) - c * size;
          if (fa < 1 || fc < 1) return j;
          if (fa < 3) return l;
          return t[hash8(a, c, seed + salt) % t.length];
        };
      };
      const street = glass(28, [r0, r1, mix(r0, "#ffffff", 0.3), mix(r1, "#c9e8ff", 0.35), mix(r0, "#ffc9ea", 0.25)], mix(r2, r1, 0.45), mix(r0, "#ffffff", 0.6), 1);
      const flags = glass(20, [w0, w1, mix(w0, "#ffffff", 0.2), mix(w1, "#9fd8ff", 0.2)], mix(w2, w1, 0.3), mix(w0, "#ffffff", 0.45), 3);
      const court = glass(36, [z0, z1, mix(z0, "#c8fff4", 0.4), mix(z1, "#ffc0e6", 0.35)], mix(z2, z1, 0.35), "#ffffff", 5);
      const [pink, pinkSoft, teal, tealSoft, gold] = tones("#ff7ac0", mix("#ff7ac0", z0, 0.6), "#3fd6c8", mix("#3fd6c8", z0, 0.6), "#ffcf4d");
      const silk = tones("#5d3a92", d1, d0, "#a07ad4");
      const sea = tones(p2, mix(p2, p0, 0.5), p0, p1, mix(p1, p3, 0.4));
      const [spark, bud] = tones("#c8fff4", "#ff9ad8");
      const [cold, warm] = tones("#8affea", "#ffb0e0");
      return {
        ground: (x, y, v, n, r, q, e) => {
          if (r > 253) return x & 1 ? cold : warm;
          const facet = hash8((x + (y >> 1)) >> 2, (y - (x >> 2)) >> 2, seed + 13) / 255;
          return tone(turf, 0.08 + v * 0.42 + facet * 0.2 + e * 2.2 + n * 0.1, q, 0.6);
        },
        road: (x, y) => street(x, y),
        walk: (x, y) => flags(x, y),
        // rings that don't quite share a middle
        plaza: (x, y, v, n, r, q, at) => {
          const far = Math.hypot(x + 0.5 - at.cx, y + 0.5 - at.cy);
          const off = Math.hypot(x + 0.5 - at.cx - 5, y + 0.5 - at.cy + 4);
          const third = Math.hypot(x + 0.5 - at.cx + 6, y + 0.5 - at.cy - 1);
          if (Math.abs(far - 64) < 1.1) return pink;
          if (Math.abs(far - 64) < 3) return pinkSoft;
          if (Math.abs(off - 47) < 1.1) return teal;
          if (Math.abs(off - 47) < 3) return tealSoft;
          if (Math.abs(third - 30) < 1) return gold;
          return court(x, y);
        },
        park: (x, y, v, n, r, q, e) => (r > 253 ? spark : r < 3 ? bud : tone(sea, v * 0.5 + n * 0.3 + Math.sin((x + y * 0.4) * 0.5 + v * 9) * 0.09 + e * 1.6, q, 0.8)),
        lot: (x, y, v, n, r, q) => (r > 252 ? silk[3] : (((x + y) % 16) + 16) % 16 === 0 || (((x - y) % 16) + 16) % 16 === 0 ? silk[0] : tone(silk, 0.25 + v * 0.5, q, 0.4)),
        alley: (x, y, v, n, r, q) => (r > 250 ? silk[3] : tone(silk, n * 0.5 + v * 0.4, q)),
      };
    }
    default: {
      // meadow
      const grass = tones(mix(g2, g0, 0.4), g0, g0, g1, g1, mix(g1, g3, 0.28));
      const dark = P(mix(g2, g0, 0.25));
      const light = P(mix(g1, g3, 0.5));
      const cobbles = paving(6, 5, 3, [r0, r0, mix(r0, r1, 0.6), mix(r0, "#ffffff", 0.08), r1], mix(r1, r2, 0.2), 1);
      const worn = tones(r1, mix(r0, r1, 0.6), mix(r0, r1, 0.3), r0);
      const flags = paving(11, 8, 5, [w0, w1, mix(w0, "#ffffff", 0.14), mix(w1, w2, 0.12)], mix(w2, w1, 0.25), 3);
      const court = paving(9, 7, 4, [z0, z1, mix(z0, "#ffffff", 0.13), mix(z1, z2, 0.14)], mix(z2, z1, 0.3), 5);
      const band = paving(5, 5, 2, [mix(z2, z1, 0.3), mix(z2, z1, 0.15), mix(z2, "#7a5a48", 0.25)], mix(z2, "#000000", 0.15), 7);
      const soil = tones(mix(d1, "#000000", 0.1), d1, d0, mix(d0, w0, 0.35));
      const rutted = P(mix(r1, r2, 0.4));
      return {
        ground: (x, y, v, n, r, q) => (r < 3 ? dark : r > 253 ? light : tone(grass, v * 0.75 + n * 0.25, q, 0.9)),
        // cobbles, trodden down to earth in places
        road: (x, y, v, n, r, q) => (n * 0.6 + v * 0.4 > 0.6 ? (r < 4 ? rutted : tone(worn, n * 0.5 + v * 0.5, q)) : cobbles(x, y)),
        walk: (x, y) => flags(x, y),
        plaza: (x, y, v, n, r, q, at) => {
          const far = Math.hypot(x + 0.5 - at.cx, y + 0.5 - at.cy);
          if ((far > 42 && far < 48) || (far > 74 && far < 78)) return band(x, y);
          if (far > 48 && far < 74) {
            const spoke = Math.abs(((Math.atan2(y + 0.5 - at.cy, x + 0.5 - at.cx) / Math.PI) * 8 + 16.5) % 2 - 1);
            if (spoke > 0.9) return band(x, y);
          }
          return court(x, y);
        },
        park: lawn(13, [p2, p0, p1, mix(p1, p3, 0.25)], p2, p3),
        lot: (x, y, v, n, r, q) => (r < 7 ? soil[0] : r > 250 ? soil[3] : tone(soil, n * 0.6 + v * 0.4, q)),
        alley: (x, y, v, n, r, q) => (r < 8 ? soil[0] : tone(soil, 0.1 + n * 0.55 + v * 0.3, q)),
      };
    }
  }
}


// The site's floor: poured concrete (steel at night, sandstone in the desert), and its warning lines.
export const SITE_FLOOR = {
  meadow: ["#aba79c", "#a29e93", "#8a867b", "#e8c24a"],
  sand: ["#cdb78d", "#c4ad82", "#a68e64", "#c8663a"],
  snow: ["#b1bac8", "#a7b1c0", "#8d98a9", "#d9823a"],
  neon: ["#363c50", "#313749", "#242838", "#ffcf4d"],
  rust: ["#75695e", "#6c6156", "#534a41", "#ffcf4d"],
  harbor: ["#a4adae", "#9ba4a6", "#7f898c", "#ff9a1a"],
  orbit: ["#a3a8b6", "#9a9fae", "#7f8494", "#f08a3c"],
  cave: ["#857a72", "#7b7068", "#5c524c", "#e8a33a"],
  rift: ["#d9cdf4", "#cdbfee", "#9d88cf", "#ff7ac0"],
};
// Kerbs: [stone, its light, its shaded face].
export const KERB = {
  meadow: ["#bfae92", "#ddceb2", "#85745a"], sand: ["#c9a86c", "#e8cf9c", "#96733f"], snow: ["#dfe6ef", "#ffffff", "#8996aa"], neon: ["#5a5290", "#7a70b8", "#1c1832"],
  rust: ["#8a7a68", "#a89683", "#33241a"], harbor: ["#c6cecd", "#e6ecea", "#4c555e"], orbit: ["#d5d9e4", "#ffffff", "#343845"], cave: ["#97877a", "#b8a595", "#2b2320"], rift: ["#d8caf6", "#ffffff", "#5a3c94"],
};
export const BRIDGE_LOOK = {
  meadow: { deck: ["#a87a4a", "#9a6e40", "#7a5430"], rail: ["#8a5a30", "#b98550", "#5f3c1e"], board: 5 },
  sand: { deck: ["#dcc090", "#d0b280", "#b0905c"], rail: ["#cfa768", "#f0d8a4", "#9a7440"], board: 10 },
  snow: { deck: ["#8f6a48", "#83603f", "#64462c"], rail: ["#6e4a2c", "#ffffff", "#4a3018"], board: 5 },
  neon: { deck: ["#34314e", "#302c48", "#232036"], rail: ["#4a4478", "#6ff0dc", "#231f3a"], board: 16 },
  rust: { deck: ["#5c4634", "#544030", "#3c2c20"], rail: ["#6b7079", "#9aa0a8", "#3a3f47"], board: 6 },
  harbor: { deck: ["#7f888e", "#778086", "#5c656c"], rail: ["#c8402e", "#ff8a6a", "#8a2a1e"], board: 8 },
  orbit: { deck: ["#c3c7d2", "#b8bcc8", "#8a8e9c"], rail: ["#e8ebf2", "#ffffff", "#8a8e9c"], board: 16 },
  cave: { deck: ["#7a5c44", "#6e523c", "#4e3828"], rail: ["#6a4a34", "#94694a", "#3c281c"], board: 5 },
  rift: { deck: ["#e6dcfb", "#dacdf5", "#a890d8"], rail: ["#c6b0f0", "#ffffff", "#7a5cb8"], board: 12 },
};


// ---------------------------------------------------------------- the land around the town

const wrap = (value, size) => ((value % size) + size) % size;

// The open country changes slowly from one part to the next: [what it leans to, how much at most] for its two ends, on a
// scale of some 30 tiles, and another two on one of some 18.
export const COUNTRY = {
  meadow: [["#b3a94e", 0.42], ["#2f7a3c", 0.46], ["#8fbf4e", 0.4], ["#4a8a52", 0.34]],
  sand: [["#c98a52", 0.4], ["#f2dfae", 0.46], ["#d9a860", 0.3], ["#c4b27e", 0.36]],
  snow: [["#ffffff", 0.6], ["#b3c8e0", 0.5], ["#c9d6dc", 0.4], ["#d6dcf0", 0.4]],
  neon: [["#4a2a6e", 0.36], ["#1f3a6a", 0.42], ["#5a2a5e", 0.26], ["#234a62", 0.3]],
  rust: [["#a85a2a", 0.36], ["#4a3a34", 0.48], ["#7a6432", 0.36], ["#93553a", 0.3]],
  harbor: [["#a8a890", 0.36], ["#6f8f8c", 0.42], ["#8f9f78", 0.44], ["#9aa9b4", 0.34]],
  orbit: [["#b9bcc6", 0.42], ["#63687a", 0.5], ["#9a92a0", 0.34], ["#7a8a9a", 0.34]],
  cave: [["#5a4652", 0.42], ["#2c3040", 0.52], ["#3a4a50", 0.4], ["#54455f", 0.36]],
  rift: [["#8a4aa0", 0.44], ["#3f3f98", 0.5], ["#4a5ab0", 0.36], ["#7a44a8", 0.34]],
};

// What grows and lies up here: tones from the hollows to the backs, and [rim, dark, middle, light] of the rock that comes
// through where `rocky` says so (nearer to 1: less of it).
const HILLS = {
  meadow: {
    high: { list: ["#56733c", "#658545", "#71914d", "#7f9d58", "#93ab69"], rock: ["#4d4a42", "#6d695e", "#8b8678", "#aba693"], rocky: 0.72 },
    cap: { list: ["#c3d2e2", "#dbe6f0", "#eef4fa", "#ffffff"], rock: ["#4d5058", "#6b707a", "#8d929c", "#b3b9c2"], rocky: 0.76 },
  },
  sand: {
    high: { list: ["#b07a48", "#c08a54", "#cc9861", "#d7a670", "#e2b985"], rock: ["#7a4a2c", "#97623a", "#b57c4c", "#d5a069"], rocky: 0.74 },
    cap: { list: ["#d9bf94", "#e6d0a8", "#f0dfbe", "#f9efd6"], rock: ["#a17a50", "#bb9464", "#d2b083", "#ecd3a8"], rocky: 0.78 },
  },
  snow: {
    high: { list: ["#a9b8cb", "#bccadb", "#cfdae7", "#dfe8f1", "#eff4f9"], rock: ["#4c5a6e", "#66758b", "#8492a7", "#a9b7c9"], rocky: 0.66 },
    cap: { list: ["#bfd2e6", "#dbe7f3", "#f0f6fb", "#ffffff"], rock: ["#5a6c86", "#7389a5", "#93a9c4", "#c3d6e8"], rocky: 0.84 },
  },
  neon: {
    high: { list: ["#27244a", "#2e2b57", "#363265", "#403b75", "#4b4688"], rock: ["#17142c", "#221f40", "#34305c", "#5a549a"], rocky: 0.76 },
    cap: { list: ["#454078", "#524c8c", "#625ca2", "#7a74bc"], rock: ["#2a2650", "#38336a", "#4e4888", "#8f88d0"], rocky: 0.82 },
  },
  rust: {
    high: { list: ["#54341f", "#643f26", "#734a2d", "#825736", "#966844"], rock: ["#2e211a", "#443329", "#5f4a3b", "#836a55"], rocky: 0.68 },
    cap: { list: ["#776a5e", "#8a7c6e", "#9d8f80", "#b5a898"], rock: ["#3a2f28", "#54483e", "#70635a", "#94877a"], rocky: 0.74 },
  },
  harbor: {
    high: { list: ["#62805a", "#718f64", "#7f9b6e", "#8fa97c", "#a5ba8f"], rock: ["#4c5656", "#677272", "#879292", "#abb6b4"], rocky: 0.68 },
    cap: { list: ["#b9c6c6", "#cfd9d8", "#e2e9e8", "#f6faf9"], rock: ["#55605f", "#707c7c", "#909c9b", "#b5c0be"], rocky: 0.74 },
  },
  orbit: {
    high: { list: ["#6a6e7c", "#787c8a", "#868a98", "#9599a6", "#a9adb9"], rock: ["#3f4350", "#555a69", "#737887", "#c3c7d3"], rocky: 0.72 },
    cap: { list: ["#a3a7b5", "#b5b9c6", "#c8ccd7", "#dfe2ea"], rock: ["#545968", "#6c7181", "#8c91a0", "#f0f2f7"], rocky: 0.80 },
  },
  cave: {
    high: { list: ["#352d40", "#40374c", "#4b4158", "#574c65", "#685c78"], rock: ["#1b1622", "#2a2333", "#443b52", "#7a6c8c"], rocky: 0.68 },
    cap: { list: ["#5a5068", "#6c617a", "#7f748c", "#9a8fa8"], rock: ["#241f2d", "#393145", "#5a5068", "#a99fb8"], rocky: 0.76 },
  },
  rift: {
    high: { list: ["#6a43a2", "#7a50b4", "#8a5ec6", "#9b70d4", "#b48ce4"], rock: ["#3a2270", "#4f3494", "#7a5cc4", "#d8c0ff"], rocky: 0.70 },
    cap: { list: ["#c3a8f0", "#d6c2f8", "#e8dafd", "#ffffff"], rock: ["#6a4aa8", "#8a68c8", "#b094e4", "#f4ecff"], rocky: 0.78 },
  },
};

// The shore: dry sand from its dark to its light tone, two wet ones, the line the last tide left, single light grains.
const SHORES = {
  meadow: { dry: ["#d2bb84", "#dcc78f", "#e6d49e", "#f0e2b4"], wet: ["#a98f61", "#bba273"], line: "#8a7a52", grain: "#fff6dc" },
  sand: { dry: ["#e0c38a", "#ead09a", "#f3deac", "#fbedc6"], wet: ["#b8976a", "#caab7a"], line: "#9c8a5a", grain: "#ffffff" },
  snow: { dry: ["#a9b3bf", "#b9c3ce", "#cad3dc", "#dfe6ec"], wet: ["#7f8d9c", "#8f9dac"], line: "#eef5fb", grain: "#ffffff" },
  neon: { dry: ["#2c2a50", "#343260", "#3d3b70", "#4a4884"], wet: ["#1b2350", "#243068"], line: "#5a4a8c", grain: "#6ff0dc" },
  rust: { dry: ["#6b5038", "#7a5d42", "#896b4c", "#9a7c5a"], wet: ["#3a3022", "#4a3e2a"], line: "#a8501e", grain: "#c9a06a" },
  harbor: { dry: ["#c9b98f", "#d6c79c", "#e2d5ac", "#eee4c4"], wet: ["#978a6a", "#a99c7a"], line: "#5f7f5a", grain: "#ffffff" },
  orbit: { dry: ["#7d8190", "#8c909e", "#9b9fac", "#b0b4c0"], wet: ["#524a78", "#645a90"], line: "#a88be8", grain: "#e8ebf2" },
  cave: { dry: ["#3f454c", "#4b5259", "#596168", "#6b747b"], wet: ["#1f444c", "#28565e"], line: "#5fe0d0", grain: "#9ff0e4" },
  rift: { dry: ["#8f6acb", "#a07cda", "#b494e8", "#d0b8f8"], wet: ["#5a3c9c", "#6c4cb2"], line: "#ff9ad8", grain: "#ffffff" },
};

// Rock faces: from the deepest crack to the lit lip; how wide and tall its blocks are; the brink on top.
export const FACES = {
  meadow: { list: ["#46413a", "#5d574c", "#767062", "#918a79", "#ada592"], lip: "#c9d08a", under: "#4a6a34", wide: 13, tall: 11, face: 30 },
  sand: { list: ["#7a4226", "#96562f", "#b56f3f", "#cc8a54", "#e2aa72"], lip: "#fbe2b0", under: "#a5683c", wide: 46, tall: 5, face: 30 },
  snow: { list: ["#3d4a5e", "#526278", "#6c7e96", "#8b9db4", "#adc0d4"], lip: "#ffffff", under: "#c3d6ea", wide: 12, tall: 13, face: 30 },
  neon: { list: ["#14112a", "#1e1a3a", "#2b2650", "#3a3468", "#4d4686"], lip: "#8f86d6", under: "#17132f", wide: 32, tall: 48, face: 30 },
  rust: { list: ["#241811", "#38251a", "#523726", "#6e4b34", "#906748"], lip: "#c08a5a", under: "#33211a", wide: 15, tall: 9, face: 30 },
  harbor: { list: ["#414c50", "#566367", "#6f7d80", "#8d9a9b", "#b0bbb9"], lip: "#e8efe9", under: "#6f9a62", wide: 17, tall: 10, face: 30 },
  orbit: { list: ["#343846", "#474c5c", "#5f6474", "#7f8494", "#a6abb9"], lip: "#f0f2f7", under: "#5a5f6f", wide: 18, tall: 12, face: 28 },
  cave: { list: ["#17121e", "#241d2e", "#362d44", "#4b4060", "#665980"], lip: "#a493c2", under: "#2a2236", wide: 12, tall: 15, face: 34 },
  rift: { list: ["#2f1a62", "#472c8a", "#6545b0", "#8a68d2", "#b898f2"], lip: "#f0e4ff", under: "#4a2f80", wide: 9, tall: 30, face: 32 },
};

// Trodden earth, or what does its job: tones, and what lies in it.
const TRODS = {
  meadow: { list: ["#8f7046", "#a08053", "#b0905f", "#c0a26f"], bits: ["#c9b58c", "#6f5636"] },
  sand: { list: ["#b88f56", "#c49b61", "#cea76c", "#dab87e"], bits: ["#efdcb0", "#97733f"] },
  snow: { list: ["#8f97a6", "#a3abb9", "#b6bdc9", "#c9d0da"], bits: ["#eef3f9", "#6e7686"] },
  neon: { list: ["#3a3a6a", "#43437a", "#4d4e8a", "#5b5d9c"], bits: ["#6ff0dc", "#26244a"] },
  rust: { list: ["#5e3f28", "#6d4a30", "#7d5739", "#8f6646"], bits: ["#a3825f", "#3a2618"] },
  harbor: { list: ["#8a7c60", "#998a6c", "#a89878", "#b9aa89"], bits: ["#d9ceb0", "#6b6048"] },
  orbit: { list: ["#a0a4b1", "#adb1bd", "#b9bdc8", "#c8ccd6"], bits: ["#e4e7ee", "#80849a"] },
  cave: { list: ["#54463b", "#625244", "#70604f", "#82705d"], bits: ["#a08c76", "#372c25"] },
  rift: { list: ["#b8a4ea", "#c9b8f2", "#d9ccf8", "#ece4ff"], bits: ["#8affea", "#9478d4"] },
};

// The railway's bed: three stones, its dark. The sleepers and the rails are drawn along the line (ground-details.js).
const BEDS = {
  meadow: ["#7d7468", "#8f8678", "#a19888", "#5c5448"], sand: ["#a08a66", "#b29b74", "#c4ae86", "#7f6c4c"], snow: ["#8791a0", "#9aa4b2", "#c9d3df", "#66707f"], neon: ["#2a2a4a", "#35355c", "#42426e", "#1a1a32"],
  rust: ["#4a3c32", "#5a4a3e", "#6b5a4c", "#2f241c"], harbor: ["#77736c", "#88847c", "#9a968c", "#585550"], orbit: ["#7a7f8e", "#8a8f9e", "#9ba0ae", "#5a5f6e"], cave: ["#423a42", "#51474f", "#61565e", "#2a232b"], rift: ["#8a6cc8", "#9d80d8", "#b49ae8", "#5f45a0"],
};

// ---- what's sown. A row is 8 px, a plant stands in a cell of its own; "." is the soil. Two pictures of each, so a row
// never repeats itself.
const CROPS = {
  meadow: {
    soil: ["#5f4226", "#76532f", "#8d673c", "#a07a4a"],
    kinds: [
      { grain: ["#a8782a", "#c9983a", "#e0b54c", "#f4d878"] },
      { cell: 9, colors: { g: "#4f8f3a", G: "#6fb04c", l: "#a5d878", d: "#2f5f2c" }, plants: [["..gg...", ".gGGg..", "gGlGGg.", "gGGlGg.", ".gGGg..", "..dd..."], ["..ggg..", ".gGlGg.", ".GlGGg.", ".gGGgd.", "..ddd.."]] },
      { cell: 7, colors: { g: "#5a7a44", p: "#8a68c8", P: "#b49ae8", d: "#4a5a38" }, plants: [["..P..", ".pPp.", ".PpP.", "..p..", ".gg.g", "..d.."], [".P.P.", ".pPp.", ".pp..", "..g..", ".g.g."]] },
      { cell: 8, colors: { g: "#3f7a34", G: "#5f9f45", l: "#8cc665" }, plants: [["l..l..", ".G.g..", "gGGg..", ".gg..."], [".l..l.", "gG.G..", ".gGg..", "..g..."]] },
      { grain: ["#4f8a38", "#66a546", "#83bf58", "#b3dc7e"] },
    ],
  },
  sand: {
    soil: ["#96703c", "#a87f47", "#b98f54", "#caa266"],
    canal: ["#2c7f7a", "#7fd6cc"],
    kinds: [
      { grain: ["#a8903a", "#c4aa4e", "#dcc468", "#f2e29a"] },
      { cell: 10, colors: { g: "#5f8f4a", G: "#7fae5a", l: "#b0d47e", o: "#e0a03a" }, plants: [["..l.g..", ".gGGg..", "gGlGGg.", ".gGoGg.", "..gg..."], [".g..l..", ".gGGgg.", "gGoGlG.", "..gGg.."]] },
      { cell: 8, colors: { g: "#6f9a5a", w: "#f8f2e2", l: "#a5c47e" }, plants: [["..w..", ".gwg.", "wg.gw", ".gg.."], [".w.w.", ".gg..", "..wg.", "..g.."]] },
    ],
  },
  snow: {
    soil: ["#8a7a6c", "#a39688", "#c8ccd2", "#e6edf4"],
    kinds: [
      { cell: 9, colors: { g: "#4f7a6a", G: "#6f9a80", w: "#ffffff" }, plants: [["..ww...", ".wGGw..", "gGGgGg.", ".gGGg..", "..gg..."], [".www...", ".GgGw..", "gGgGg..", ".ggg..."]] },
      { cell: 5, colors: { s: "#a08a5c", S: "#c9b27e" }, plants: [["S.s", "s.S", "..."], [".S.", "s.s"]] },
      { cell: 9, colors: { p: "#8a5a9a", P: "#b080c0", g: "#5f7d6a", w: "#ffffff" }, plants: [[".gwg..", "gpPpg.", ".pPp..", "..p..."], [".ww...", "gPpPg.", ".ppp.."]] },
    ],
  },
  neon: {
    tray: ["#1b1836", "#3a3668", "#55509a", "#2a2650"],
    kinds: [
      { cell: 7, lamp: "#ff5fa2", colors: { g: "#2a8f78", G: "#4fd0a0", l: "#c0ffe0" }, plants: [[".G.g.", "gGlGg", ".gGg."], ["G.lG.", ".gGg.", "..g.."]] },
      { cell: 6, lamp: "#6ff0dc", colors: { g: "#7a3a9a", G: "#c060e0", l: "#ffc0ff" }, plants: [[".l.", "GgG", ".g."], ["l.l", ".G.", "gGg"]] },
      { cell: 8, lamp: "#ffe07a", colors: { g: "#2f8a5a", G: "#58c878", r: "#ff6a5a" }, plants: [["g.G..", "Grg.r", ".gGg."], [".gG.", "rgrG", ".gg."]] },
    ],
  },
  rust: {
    soil: ["#33211a", "#442c1e", "#573a26", "#6a4a32"],
    kinds: [
      { cell: 12, colors: { o: "#d9782a", O: "#f2a04a", d: "#8f4a1c", g: "#6a7a34" }, plants: [["..g.....", ".oOo..g.", "oOOoodg.", "odood...", ".ddd...."], ["g..g....", ".goOo...", ".oOooo..", ".odood..", "..ddd..."]] },
      { cell: 8, colors: { g: "#5f6f2f", G: "#7f8f3f", r: "#9a3a4a" }, plants: [["g..G..", ".gGr..", "gGgg..", "..r..."], [".G..g.", "gg.Gg.", ".rgg.."]] },
      { grain: ["#6a4a24", "#8a6a30", "#a8843e", "#cba85a"] },
    ],
  },
  harbor: {
    soil: ["#6b5c40", "#7f6e4c", "#93815a", "#a7966c"],
    pan: ["#8fc4cc", "#c9e6e8", "#f4faf9", "#a89878"], // salt, drying in shallow squares
    kinds: [
      { cell: 9, colors: { g: "#4f8a5a", G: "#74ab66", l: "#b8dc98", d: "#2f5f44" }, plants: [["..gg...", ".gGGg..", "gGlGGg.", ".gGGg..", "..dd..."], ["..ggg..", ".gGlGg.", ".gGGgd.", "..ddd.."]] },
      { pan: true },
      { cell: 8, colors: { g: "#5f8f56", G: "#8cb878", y: "#ffcf4d" }, plants: [["g..G..", ".Gyg..", "gGgG..", "..g..."], [".G..g.", "gGgGy.", ".ggg.."]] },
    ],
  },
  orbit: {
    tray: ["#565b6c", "#8a90a2", "#c3c8d6", "#6d7284"],
    kinds: [
      { cell: 7, lamp: "#8fe3ff", colors: { g: "#2f8a5a", G: "#5fc88a", l: "#c0f5cc" }, plants: [[".G.g.", "gGlGg", ".gGg."], ["G.lG.", ".gGg.", "..g.."]] },
      { cell: 6, lamp: "#ffab6b", colors: { g: "#3f9a6a", G: "#7fdc9a", l: "#ffe0a0" }, plants: [[".l.", "GgG", ".g."], ["l.G", ".G.", "gGg"]] },
      { grain: ["#2f6d53", "#3f8a6a", "#5aac84", "#8fdcb0"] },
    ],
  },
  cave: {
    soil: ["#241c1a", "#332822", "#43362c", "#564638"],
    kinds: [
      { cell: 10, colors: { c: "#2f9a90", C: "#5fe0d0", w: "#d8fff6", s: "#a8a090" }, plants: [["..ccc...", ".cCwCc..", "cCCCCCc.", "...s....", "...s...."], [".ccc....", "cCwCc...", "..s..cc.", "..s.cCCc", ".....s.."]] },
      { cell: 9, colors: { c: "#a85a2a", C: "#e0903f", w: "#ffd890", s: "#b8a48a" }, plants: [[".ccc...", "cCwCc..", "cCCCc..", "..s....", "..s...."], ["..cc...", ".cCCc..", "..s.cc.", "..s.CC."]] },
      { cell: 7, colors: { m: "#2f6a5a", M: "#5fc0a0", l: "#b0ffe0" }, plants: [[".M.m.", "mMlM.", ".mMm."], ["l.M..", ".MmM.", ".mm.."]] },
    ],
  },
  rift: {
    soil: ["#4a2f88", "#583a9a", "#6848ac", "#7c5abf"],
    kinds: [
      { cell: 9, colors: { p: "#d8559e", P: "#ff8ad0", w: "#ffffff", d: "#8a3a88" }, plants: [["...w...", "..Pwp..", "..Ppd..", ".PPpd..", "..pd..."], ["..w..w.", ".Pp.Ppd", ".PpdPpd", "..pd.d."]] },
      { cell: 8, colors: { t: "#27a89e", T: "#6ff0dc", w: "#ffffff", d: "#1a6a78" }, plants: [["..w..", ".Twt.", ".Tttd", "..td."], [".w.w.", ".TtTd", ".ttd."]] },
      { cell: 10, colors: { y: "#e0a02a", Y: "#ffe07a", w: "#ffffff", d: "#9a5a6a" }, plants: [["..Yy...", ".YwYy..", ".YYyd..", "..yd...", "..d...."], ["..Yy...", ".YYwy..", "..yyd..", "...d..."]] },
    ],
  },
};

// ---- the yards. Each house keeps its own in one of these ways.
const YARDS = {
  meadow: [["mown", ["#5a9c42", "#67aa4c", "#74b657"], "#4a8636", "#a5d878"], ["bloom", ["#5c9b44", "#68a64d", "#74b058"], ["#ffcf4d", "#fff6dc", "#e2443f"], "#3f7a34"], ["raked", ["#a88557", "#b59263", "#c2a072"], "#8f6d44"], ["gravel", ["#bfb39a", "#cfc4ac", "#ddd4be"], "#978b72"]],
  sand: [["raked", ["#d9bc82", "#e3c98f", "#ecd5a0"], "#c4a368"], ["slabs", ["#dcc296", "#d2b688", "#e6d0a8"], "#b89a68", 10], ["gravel", ["#cbb284", "#dac398", "#e8d5ae"], "#a88e60"], ["bloom", ["#a9a14e", "#b5ad58", "#c0b864"], ["#ff7a9a", "#fff6dc", "#c8663a"], "#8d8740"]],
  snow: [["raked", ["#d6e0ea", "#e2eaf2", "#eef4f9"], "#c0cddb"], ["planks", ["#8f7358", "#9b7e62", "#a78a6c"], "#6e5640"], ["gravel", ["#a7b1be", "#bcc6d2", "#dfe7ef"], "#8a95a4"], ["slabs", ["#c6d0dc", "#bac5d3", "#d8e0e9"], "#97a4b6", 12]],
  neon: [["mown", ["#1f5a5a", "#246868", "#2a7676"], "#17474a", "#6ff0dc"], ["slabs", ["#3f3a72", "#474180", "#38336a"], "#2f7f96", 16], ["gravel", ["#33315e", "#403d72", "#524e8c"], "#232044"], ["planks", ["#2f3a6a", "#36437a", "#3e4c8a"], "#1f2650"]],
  rust: [["raked", ["#6b4a30", "#785538", "#856142"], "#54381f"], ["gravel", ["#5c5048", "#6d6056", "#80736a"], "#3c322b"], ["bloom", ["#6f6630", "#7b7138", "#877d42"], ["#ffcf4d", "#e0862a", "#c9a06a"], "#54471f"], ["slabs", ["#8a5a42", "#7d4f38", "#97674c"], "#4e3022", 8]],
  harbor: [["mown", ["#6d9a60", "#78a66a", "#84b276"], "#58804e", "#b8dc98"], ["gravel", ["#c9c6b8", "#d9d6ca", "#ecebe2"], "#a5a294"], ["planks", ["#9a8464", "#a68f6e", "#b29b7a"], "#7a6648"], ["bloom", ["#6f9a62", "#7aa56c", "#86b078"], ["#ffffff", "#5f8fd8", "#ff9a5a"], "#58804e"]],
  orbit: [["mown", ["#388060", "#418d6c", "#4a9a78"], "#2f6d53", "#8fe3ff"], ["zen", ["#8b8f9d", "#979ba8", "#a4a8b4"], "#727686"], ["slabs", ["#b5b9c6", "#aaaebb", "#c3c7d2"], "#858a9a", 16], ["gravel", ["#7f8392", "#9296a4", "#aab0bc"], "#616676"]],
  cave: [["slabs", ["#6b5e56", "#61554e", "#766960"], "#3f6a5c", 11], ["bloom", ["#2c5448", "#33604f", "#3b6d5a"], ["#5fe0d0", "#d8fff6", "#ffb45a"], "#21443b"], ["raked", ["#544840", "#5f5249", "#6b5d53"], "#40362f"], ["gravel", ["#564d5e", "#665c70", "#7a6f86"], "#3a3342"]],
  rift: [["zen", ["#7a52b4", "#8860c4", "#966ed2"], "#5f3d98"], ["slabs", ["#cdbef0", "#c0b0e8", "#ddd0f8"], "#9a84d0", 12], ["bloom", ["#238f92", "#2a9c9e", "#33aaaa"], ["#ff8ad0", "#ffffff", "#ffcf4d"], "#1a7478"], ["raked", ["#8a64c8", "#9872d6", "#a884e2"], "#6c48aa"]],
};
const YARD_KINDS = {
  // mown in stripes, straight along the house
  mown: (list, dark, light) => {
    const t = tones(...list);
    const [dk, lt] = tones(dark, light);
    return (x, y, v, n, r, q) => (r < 4 ? dk : r > 253 ? lt : tone(t, (Math.floor(x / 7) & 1 ? 0.26 : 0.72) + (v - 0.5) * 0.3, q, 0.5));
  },
  bloom: (list, flowers, dark) => {
    const t = tones(...list);
    const f = tones(...flowers);
    const dk = P(dark);
    return (x, y, v, n, r, q) => {
      const cell = hash8(x >> 2, y >> 2, 71);
      if (cell > 214) {
        const [ix, iy] = [x & 3, y & 3];
        if (iy === 1 && ix === 1) return f[cell % f.length];
        if (cell & 2 && ((iy === 1 && (ix === 0 || ix === 2)) || (ix === 1 && (iy === 0 || iy === 2)))) return f[cell % f.length];
        if (iy === 3 && ix === 1) return dk;
      }
      return r < 10 ? dk : tone(t, v * 0.5 + n * 0.5, q);
    };
  },
  raked: (list, line) => {
    const t = tones(...list);
    const dk = P(line);
    return (x, y, v, n, r, q) => (wrap(y + Math.round(Math.sin(x / 9) * 0.8), 4) === 0 && r > 30 ? dk : r < 3 ? dk : tone(t, 0.2 + v * 0.4 + n * 0.3, q));
  },
  // rings around the middle of the yard
  zen: (list, line) => {
    const t = tones(...list);
    const dk = P(line);
    return (x, y, v, n, r, q, yard) => {
      const far = yard ? Math.hypot((x - yard.x - yard.w * 0.4) * 0.9, y - yard.y - yard.h * 0.6) : y;
      return wrap(Math.floor(far + n * 1.6), 5) === 0 ? dk : tone(t, 0.2 + v * 0.4 + n * 0.3, q);
    };
  },
  gravel: (list, dark) => {
    const t = tones(...list);
    const dk = P(dark);
    return (x, y, v, n, r) => {
      const stone = hash8((x + (y >> 1 & 1)) >> 1, y >> 1, 73);
      return stone < 34 || r < 14 ? dk : t[stone % t.length];
    };
  },
  slabs: (list, joint, size) => {
    const t = tones(...list);
    const j = P(joint);
    return (x, y, v, n, r) => {
      const id = slab(x, y, size + 3, size, 5, 75);
      return id < 0 ? j : r < 4 ? j : t[id % t.length];
    };
  },
  planks: (list, gap) => {
    const t = tones(...list);
    const j = P(gap);
    return (x, y, v, n, r) => {
      const row = Math.floor(y / 5);
      return wrap(y, 5) === 4 || wrap(x + hash8(row, 3, 77), 34) === 0 ? j : r < 6 ? j : t[hash8(row, Math.floor((x + hash8(row, 3, 77)) / 34), 79) % t.length];
    };
  },
};

function hillsOf({ list, rock, rocky }) {
  const t = tones(...list);
  const [rim, dark, middle, light] = tones(...rock);
  return (x, y, v, n, r, q, e) => {
    // bare rock comes through on the highest backs only
    const k = n * 0.5 + v * 0.5 + (r - 128) / 5200;
    // (loose stones, thinner towards the edge)
    if (k > rocky - 0.05 && r < (k - rocky + 0.05) * 1500) return r & 8 ? middle : r & 4 ? light : r & 2 ? dark : rim;
    if (r < 3) return dark;
    return tone(t, 0.16 + v * 0.46 + n * 0.14 + e * 2.2, q, 0.8);
  };
}

function shoreOf({ dry, wet, line, grain }) {
  const t = tones(...dry);
  const w = tones(...wet);
  const [tide, speck] = tones(line, grain);
  // s: how much water is around, 0-128 (128: the water's edge)
  return (x, y, v, n, r, q, e, s) => {
    const near = s + (n - 0.5) * 34;
    if (near > 92) return tone(w, 1 - (near - 92) / 44, q, 0.7);
    if (near > 78) return (q & 1) === 0 ? w[1] : t[0];
    // what the last tide left, broken up
    if (near > 56 && near < 60 && r > 70) return tide;
    if (r > 253) return speck;
    const ripple = Math.sin(y * 0.55 + Math.sin(x * 0.05 + v * 6) * 2.2 + n * 2.4);
    return tone(t, 0.2 + v * 0.4 + n * 0.16 + e * 2 + (ripple > 0.86 ? 0.16 : ripple < -0.9 ? -0.14 : 0), q, 0.8);
  };
}

// The colour of a field from far away, for the map: the same crop as close by.
export function cropTint(name, id) {
  const { soil, tray, pan, kinds } = CROPS[name];
  const kind = kinds[id % kinds.length];
  if (kind.grain) return kind.grain[2];
  if (kind.pan) return pan[2] ?? pan[0];
  const { P: bloom, G, g } = kind.colors;
  return mix((soil ?? tray)[2], bloom ?? G ?? g, 0.6);
}

function cropsOf(name, seed) {
  const { soil, tray, canal, pan, kinds } = CROPS[name];
  const earth = tones(...(soil ?? tray));
  const water = canal && tones(...canal);
  const salt = pan && tones(...pan);
  const sown = kinds.map((kind) => {
    if (kind.grain) return { grain: tones(...kind.grain) };
    if (kind.pan) return { pan: true };
    const colors = Object.fromEntries(Object.entries(kind.colors).map(([key, color]) => [key, P(color)]));
    return { cell: kind.cell, lamp: kind.lamp && P(kind.lamp), plants: kind.plants.map((rows) => rows.map((row) => [...row].map((ch) => colors[ch] ?? 0))) };
  });
  return (x, y, v, n, r, q, field) => {
    const kind = sown[(field?.id ?? 0) % sown.length];
    const top = y - (field ? field.y0 * 16 : 0);
    if (kind.pan) {
      // shallow squares with low walls, the salt further along in some
      const [mx, my] = [wrap(x - (field ? field.x0 * 16 : 0), 32), wrap(top, 24)];
      if (mx < 2 || my < 2) return mx === 0 || my === 0 ? salt[3] : earth[3];
      const dry = hash8(Math.floor(x / 32), Math.floor(top / 24), seed + 81) / 255;
      return n * 0.6 + v * 0.4 < dry * 0.9 ? tone([salt[1], salt[2]], n, q) : mx === 2 || my === 2 ? earth[1] : tone([salt[0], salt[1]], v * 0.7, q);
    }
    if (kind.grain) {
      // standing corn: ears in the light, stalks, the gap between two rows
      // every stalk stands a little higher or lower than the next, and the wind goes over them in long waves
      const at = top + (hash8(x, 1, seed + 82) & 3) + Math.round(Math.sin(x * 0.045 + v * 5) * 2);
      const row = Math.floor(at / 7);
      const iy = at - row * 7;
      const wave = Math.sin(x * 0.021 + top * 0.05 + v * 7) * 0.2;
      const h = hash8(x, row, seed + 85) / 255;
      if (iy < 2) return kind.grain[h + wave > 0.34 + iy * 0.2 ? 3 : 2];
      if (iy > 5) return h > 0.72 ? earth[0] : kind.grain[h > 0.3 ? 0 : 1];
      return tone(kind.grain, (h > 0.5 ? 0.58 : 0.4) + wave - iy * 0.05, q, 0.5);
    }
    // plants under lamps stand in white channels, farther apart than what grows in the earth
    const deep = kind.lamp ? 12 : 8;
    const row = Math.floor(top / deep);
    const iy = top - row * deep;
    const shift = x + hash8(row, 5, seed + 83) % kind.cell;
    const cell = Math.floor(shift / kind.cell);
    const h = hash8(cell, row, seed + 84);
    // every fifth furrow in the desert carries water
    if (water && row % 5 === 4) return iy === 0 || iy > 5 ? earth[0] : iy === 2 && h > 90 ? water[1] : water[0];
    if (h > 14) {
      const plant = kind.plants[h & 1];
      const color = plant[iy - 1]?.[shift - cell * kind.cell - (h >> 1 & 1)];
      if (color) return color;
    }
    if (kind.lamp) {
      if (iy === 10) return kind.lamp;
      if (iy > 7 || iy === 0) return iy === 8 ? earth[0] : earth[3];
      return iy === 7 ? earth[1] : iy === 1 ? earth[2] : tone([earth[0], earth[1]], 0.3 + n * 0.5, q);
    }
    // the furrow: its back in the light, its bottom in the shade
    return iy === 7 ? earth[0] : iy === 0 ? earth[1] : r < 14 ? earth[0] : r > 246 ? earth[3] : tone([earth[1], earth[2], earth[3]], 0.62 - Math.abs(iy - 3) * 0.1 + (n - 0.5) * 0.5, q, 0.6);
  };
}

// The face of a rock, seen from the front: blocks with a lit left and upper edge, darker towards the foot. up: px from its
// brink · dn: px from its foot.
export function faceOf(name, seed) {
  const { list, lip, under, wide, tall } = FACES[name];
  const t = tones(...list);
  const [brink, sill] = tones(lip, under);
  const extra = FACE_EXTRAS[name]?.(seed, t);
  const rocks = (x, up, dn, v, n, r, q) => {
    const xx = x + Math.round((n - 0.5) * wide * 0.6);
    const col = Math.floor(xx / wide);
    const fx = xx - col * wide;
    const a = hash8(col, 3, seed + 601);
    const yy = up + (a & 15);
    const row = Math.floor(yy / tall);
    const fy = yy - row * tall;
    const c = hash8(col, row, seed + 602);
    let k = 0.52 + ((c & 63) / 63 - 0.5) * 0.3;
    if (fx < 2) k += 0.2;
    else if (fx > wide - 3) k -= 0.26;
    if (fy < 1.5) k += 0.18;
    else if (fy > tall - 2) k -= 0.24;
    if (r < 10) k -= 0.2;
    return k - (up / (up + dn + 1)) * 0.3;
  };
  const strata = (x, up, dn, v, n, r) => {
    const yy = up + Math.round((n - 0.5) * 5 + (v - 0.5) * 7);
    const row = Math.floor(yy / tall);
    const c = hash8(row, 9, seed + 603);
    let k = 0.34 + (c / 255) * 0.5;
    if (yy - row * tall === 0) k += 0.12;
    if (yy - row * tall === tall - 1) k -= 0.2;
    // gullies the rain has cut
    const cut = wrap(x + Math.round((v - 0.5) * 30), 23) + (hash8(Math.floor(x / 23), 2, seed + 604) & 3);
    if (cut < 2) k -= 0.26;
    else if (cut === 2) k += 0.14;
    return k - (r < 8 ? 0.15 : 0) - (up / (up + dn + 1)) * 0.16;
  };
  const facets = (x, up, dn, v, n, r) => {
    const a = wrap(x + (up >> 1), wide * 2);
    const c = hash8(Math.floor((x + (up >> 1)) / (wide * 2)), Math.floor((up + (x >> 1)) / tall), seed + 605);
    let k = 0.4 + (c / 255 - 0.5) * 0.36 + (a < wide ? 0.2 : -0.12);
    if (a === 0) k = 0.95;
    if (a === wide) k -= 0.2;
    return k - (up / (up + dn + 1)) * 0.3 + (r > 252 ? 0.5 : 0);
  };
  // from above: boulders of every size, packed, each lit from the top left
  const back = (x, y, v, n, r, q) => {
    const gx = Math.floor(x / 15);
    const gy = Math.floor(y / 12);
    let near = 1e9;
    let next = 1e9;
    let id = 0;
    let lit = 0;
    for (let cy = gy - 1; cy <= gy + 1; cy += 1) for (let cx = gx - 1; cx <= gx + 1; cx += 1) {
      const h = hash8(cx, cy, seed + 606);
      const dx = x + 0.5 - (cx + 0.12 + (h & 15) / 20) * 15;
      const dy = (y + 0.5 - (cy + 0.12 + (h >> 4) / 20) * 12) * 1.2;
      const d = Math.hypot(dx, dy) - (h & 3) * 1.3;
      if (d < near) {
        next = near;
        near = d;
        id = h;
        lit = -dx * 0.6 - dy * 0.8;
      } else if (d < next) next = d;
    }
    if (next - near < 1.5) return t[lit > 2 ? 2 : 0];
    return tone(t, 0.5 + (id / 255 - 0.5) * 0.22 + lit * 0.034 + (v - 0.5) * 0.2 - (r < 9 ? 0.2 : 0), q, 0.6);
  };
  const shape = name === "sand" ? strata : name === "rift" ? facets : rocks;
  const front = (x, y, up, dn, v, n, r, q) => {
    const lipHigh = 2 + (n > 0.56 ? 1 : 0);
    if (up < lipHigh) return brink;
    if (up < lipHigh + 1 + (n > 0.5 ? 1 : 0)) return sill;
    const own = extra?.(x, y, up, dn, v, n, r, q);
    if (own) return own;
    return tone(t, shape(x, up, dn, v, n, r, q), q, 0.7);
  };
  return { front, back };
}
// What only one place has on its rocks.
const FACE_EXTRAS = {
  meadow: (seed) => {
    const [ivy, ivyLight, ivyDark] = tones("#4f7f38", "#7aa850", "#38602c");
    return (x, y, up, dn, v, n, r) => {
      const hang = hash8(x >> 3, 1, seed + 611);
      return hang > 170 && up < 6 + (hang & 15) - Math.abs((x & 7) - 3) * 2 ? (r > 180 ? ivyLight : r < 70 ? ivyDark : ivy) : 0;
    };
  },
  snow: (seed) => {
    const [ice, bright, drift] = tones("#cfe6f5", "#ffffff", "#e6eff7");
    return (x, y, up, dn, v, n) => {
      const hang = hash8(x >> 1, 1, seed + 612);
      if (hang > 120 && up < 3 + (hang >> 5) + (n > 0.5 ? 2 : 0)) return x & 1 ? bright : ice; // icicles
      return n > 0.66 && wrap(up + (hash8(x >> 4, 2, seed) & 7), 12) < 3 ? drift : 0; // snow on the ledges
    };
  },
  neon: (seed, t) => {
    const [cyan, pink, amber, dark] = tones("#5fe8d8", "#ff5fa2", "#ffc85a", "#0e0b20");
    return (x, y, up, dn, v, n, r) => {
      const panel = Math.floor(x / 32);
      const mx = wrap(x, 32);
      const h = hash8(panel, 1, seed + 613);
      if (up === 7) return mx < 27 ? (h & 8 ? cyan : pink) : dark; // a strip of light runs along the wall
      if (up === 6 || up === 8) return mx < 27 ? t[4] : 0;
      if (mx === 0) return dark;
      if (mx === 1) return t[4];
      if ((h & 3) === 1 && mx > 8 && mx < 24 && up > 12 && up < 24) return up & 1 ? dark : t[3]; // a vent
      if ((h & 3) === 2 && mx > 11 && mx < 20 && up > 13 && up < 20) return up === 14 || mx === 12 ? t[4] : hash8(x, up, h) > 120 ? amber : dark; // a lit window
      return r < 5 ? dark : t[up > 26 ? 1 : 2];
    };
  },
  rust: (seed) => {
    const [seep, seepDark] = tones("#a8501e", "#7a3414");
    return (x, y, up, dn, v, n, r) => {
      const run = hash8(x >> 2, 1, seed + 614);
      return run > 222 && up > 3 && up < 10 + (run & 15) ? (r > 120 ? seep : seepDark) : 0;
    };
  },
  harbor: (seed) => {
    const [guano, weed, weedDark] = tones("#e8ede8", "#5f8056", "#46643f");
    return (x, y, up, dn, v, n, r) => {
      const run = hash8(x >> 2, 1, seed + 615);
      if (run > 226 && up < 5 + (run & 7)) return guano;
      return dn < 3 + (run & 3) && r > 60 ? (r > 160 ? weed : weedDark) : 0;
    };
  },
  cave: (seed) => {
    // a vein of ore runs through the rock, some of it glows; crystals sit in the cracks
    const [glow, vein, dim, ore] = tones("#8af5e4", "#3fb8ac", "#256a70", "#c98a3a");
    return (x, y, up, dn, v, n, r) => {
      const run = Math.sin(x * 0.045 + v * 9) * 7 + 16 + (n - 0.5) * 9;
      const here = hash8(x >> 5, 1, seed + 616);
      if (here < 104 && Math.abs(up - run) < 1.1) return here < 56 ? (r > 150 ? glow : vein) : ore;
      if (here < 56 && Math.abs(up - run) < 2.6 && (x + up) & 1) return dim;
      return 0;
    };
  },
};

const facing = (name, seed) => {
  const { front, back } = faceOf(name, seed);
  return { face: front, back };
};

// Short grass by the sea, bleached in patches, bent by the wind from the west.
function saltGrass(seed) {
  const turf = tones("#64896c", "#719877", "#7fa680", "#8fb389");
  const [straw, blade, root] = tones("#bcc48e", "#a4c698", "#557a62");
  return (x, y, v, n, r, q) => {
    const row = Math.floor(y / 4);
    const cell = Math.floor((x + hash8(row, 3, seed + 95)) / 9);
    const h = hash8(cell, row, seed + 96);
    const at = x + hash8(row, 3, seed + 95) - cell * 9;
    if (h < 70 && y - row * 4 === (h & 1) + 1 && at > (h >> 4) && at < (h >> 4) + 4) return v > 0.56 ? straw : blade;
    return r < 5 ? root : tone(turf, v * 0.7 + n * 0.36 - 0.04, q);
  };
}

// Everything the land is made of, per place. The painters' inputs are those of surfacesOf(), and e: how the ground rises
// here towards the light · s: how much water is around · a field or a yard.
export function landOf(facts) {
  const name = facts.biome.name;
  const seed = facts.seed;
  const bed = tones(...BEDS[name]);
  const trod = TRODS[name];
  const path = tones(...trod.list);
  const [bitA, bitB] = tones(...trod.bits);
  const yards = YARDS[name].map(([kind, ...rest]) => YARD_KINDS[kind](...rest));
  return {
    country: COUNTRY[name].map(([color, much]) => [P(color), much]),
    beach: shoreOf(SHORES[name]),
    high: hillsOf(HILLS[name].high),
    cap: hillsOf(HILLS[name].cap),
    salt: saltGrass(seed),
    capEdge: P(mix(HILLS[name].cap.list[0], "#3a4a7a", 0.3)),
    crops: cropsOf(name, seed),
    furrowEnd: P(mix((CROPS[name].soil ?? CROPS[name].tray)[0], "#000000", 0.2)),
    garden: (x, y, v, n, r, q, yard) => yards[(yard?.id ?? 0) % yards.length](x, y, v, n, r, q, yard),
    path: (x, y, v, n, r, q, e) => (r < 7 ? bitB : r > 250 ? bitA : tone(path, 0.2 + n * 0.45 + v * 0.2 + e * 2, q, 0.8)),
    rail: (x, y, v, n, r) => {
      const stone = hash8((x + ((y >> 1) & 1)) >> 1, y >> 1, seed + 91);
      return r < 26 || stone < 20 ? bed[3] : bed[stone % 3];
    },
    ...facing(name, seed),
    rock: tones(...FACES[name].list),
    lip: P(FACES[name].lip),
    faceHeight: FACES[name].face,
  };
}
