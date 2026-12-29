// Loxper world: the songs. They're too big for a project, so they live once per computer, in ~/.loxper/music (or where
// LOXPER_MUSIC says), named for when they play: meadow-calm-1.mp3, meadow-work-1.mp3, neon-city-1.mp3, journey-1.mp3,
// title-1.mp3, finale-1.mp3.
// This file only reads that folder, and only files with such a name.

import { constants } from "node:fs";
import { lstat, open, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { songOf } from "./sound-recipes.js";

const TYPES = { ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".opus": "audio/ogg" };
export const musicFolder = (env = process.env) => (env.LOXPER_MUSIC ? path.resolve(env.LOXPER_MUSIC) : path.join(os.homedir(), ".loxper", "music"));

export async function listSongs(folder = musicFolder()) {
  let entries = [];
  try {
    entries = await readdir(folder, { withFileTypes: true });
  } catch {
    // no folder, no songs
  }
  return entries.filter((e) => e.isFile() && songOf(e.name)).map((e) => e.name).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
}

// "bytes=0-499", "bytes=500-", "bytes=-500" → { start, end } | null (all of it) | "bad"
export function readRange(header, size) {
  if (!header) return null;
  const found = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!found || (!found[1] && !found[2])) return null; // several ranges, or something else: all of it is a fine answer
  const start = found[1] ? Number(found[1]) : Math.max(0, size - Number(found[2]));
  const end = found[1] && found[2] ? Math.min(size - 1, Number(found[2])) : size - 1;
  return start < size && start <= end ? { start, end } : "bad";
}

// Answers one song, whole or the part the browser asks for (Safari always asks for parts). False when there's no such song.
export async function sendSong(request, response, name, folder = musicFolder()) {
  if (!songOf(name)) return false;
  const place = path.join(folder, name);
  let file;
  try {
    if (!(await lstat(place)).isFile()) return false; // a link leads out of the folder, and Windows has no O_NOFOLLOW
    file = await open(place, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  } catch {
    return false;
  }
  const info = await file.stat();
  if (!info.isFile()) {
    await file.close();
    return false;
  }
  const headers = { "content-type": TYPES[path.extname(name)], "accept-ranges": "bytes", "cache-control": "no-cache", "x-content-type-options": "nosniff", "cross-origin-resource-policy": "same-origin" };
  const range = readRange(request.headers.range, info.size);
  if (range === "bad") {
    await file.close();
    response.writeHead(416, { ...headers, "content-range": `bytes */${info.size}` });
    response.end();
    return true;
  }
  const { start, end } = range ?? { start: 0, end: info.size - 1 };
  response.writeHead(range ? 206 : 200, { ...headers, "content-length": Math.max(0, end - start + 1), ...(range ? { "content-range": `bytes ${start}-${end}/${info.size}` } : {}) });
  if (request.method === "HEAD" || !info.size) {
    await file.close();
    response.end();
    return true;
  }
  const stream = file.createReadStream({ start, end }); // closes the file when it's done
  stream.on("error", () => response.destroy());
  response.on("close", () => stream.destroy());
  stream.pipe(response);
  return true;
}
