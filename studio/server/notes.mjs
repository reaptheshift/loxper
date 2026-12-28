/* The notes on the screens. The person leaves one for whoever builds the app, and the designer leaves one where something was assumed or
   added, for a yes. They're in the app's folder, so they go into the project's git and the plan is made from them */
import fs from "node:fs";
import path from "node:path";
import { readJson } from "./requests.mjs";

export const NOTES_FILE = "notes.json";
const text = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);
/* A designer's note is open until somebody answers. The person's own words need nobody's yes */
export const readNotes = (folder) => { const kept = readJson(path.join(folder, NOTES_FILE), []); return Array.isArray(kept) ? kept.filter((n) => n?.id && n.route && n.words) : []; };
const save = (folder, notes) => fs.writeFileSync(path.join(folder, NOTES_FILE), JSON.stringify(notes, null, 2) + "\n");
export const openNotes = (folder) => readNotes(folder).filter((n) => n.state === "open");
const routesOf = (app) => app.flows.flatMap((f) => f.screens.map(([route]) => route));

export function addNote(folder, app, by, { route, words, path: at, name, text: says }) {
  const said = text(words, 2000);
  if (!said) return { error: "Nothing was written." };
  if (!routesOf(app).includes(route)) return { error: `There's no screen ${route}. The screens are: ${routesOf(app).join(", ")}` };
  const notes = readNotes(folder), id = "n" + (1 + Math.max(0, ...notes.map((n) => +n.id.slice(1) || 0)));
  save(folder, [...notes, { id, by, state: by === "designer" ? "open" : "kept", route, at: text(at, 400), name: text(name, 80), text: text(says, 80), words: said }]);
  return { id };
}
/* Yes, or what it should be instead. A correction is also a request, so the screen changes with it (server.mjs sends it on) */
export function answerNote(folder, id, words) {
  const notes = readNotes(folder), note = notes.find((n) => n.id === id && n.by === "designer"), answer = text(words, 2000);
  if (!note) return { error: "This note isn't there anymore." };
  delete note.answer;
  Object.assign(note, answer ? { state: "corrected", answer } : { state: "agreed" });
  save(folder, notes);
  return { ok: true, note };
}
export function dropNote(folder, id) {
  const notes = readNotes(folder), left = notes.filter((n) => n.id !== id || n.by === "designer");
  if (left.length === notes.length) return { error: "Only your own notes can be taken away." };
  save(folder, left);
  return { ok: true };
}
/* For the agent that writes the plan */
export function notesAsText(folder, app) {
  const names = new Map(app.flows.flatMap((f) => f.screens)), notes = readNotes(folder);
  const line = (n) => `- ${n.id} · ${names.get(n.route) ?? n.route} (${n.route})${n.name ? `, ${n.name}${n.text ? ` “${n.text}”` : ""}` : ""}: ${n.words}${n.answer ? `\n  Corrected by the owner: ${n.answer}` : ""}`;
  const part = (title, list) => (list.length ? `${title}\n${list.map(line).join("\n")}` : "");
  return [part("Still open, the owner hasn't answered:", notes.filter((n) => n.state === "open")), part("The owner's own notes:", notes.filter((n) => n.state === "kept")), part("The designer's, answered:", notes.filter((n) => n.state === "agreed" || n.state === "corrected"))].filter(Boolean).join("\n\n") || "No notes.";
}
