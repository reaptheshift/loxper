/* What the agent that draws reads first: how an app's folder is written, from FORMAT.md, and the parts there are, from the same list the
   style guide is made of. Both come with this version of Studio, so they're never older than it */
import fs from "node:fs";
import path from "node:path";
import { STUDIO } from "./app-folder.mjs";
import { kitOf } from "../look/parts.mjs";
import { lookOf } from "../look/look.mjs";

const NO_APP = { name: "", lang: "en", colors: [["#000000", ""]], fonts: [{ id: "x", name: "" }], flows: [] };
/* "button" plain | soft | …: what can stand under this name in studio.json's look */
const ways = (part) => part.ctl.map((c) => (c[0] === "pick" ? `\`${c[1]}\`: ${c[3].map(([v]) => v).join(" | ")}` : c[0] === "slide" ? `\`${c[1]}\`: ${c[3]} to ${c[4]}` : "")).filter(Boolean).join("; ");
export function formatText() {
  const kit = kitOf(NO_APP), start = Object.entries(lookOf(NO_APP, {})).filter(([, v]) => v !== "" && v !== 0).map(([k, v]) => `${k}: ${v}`).join(", ");
  return `${fs.readFileSync(path.join(STUDIO, "FORMAT.md"), "utf8").trim()}

## The parts

Import them as \`@/components/…\`. Their code is in \`${path.join(STUDIO, "parts")}\`: read a part before you use it the first time.

${kit.filter((g) => g.group !== "For the agents").map((g) => `**${g.group}**\n\n${g.list.map((p) => `- ${p.name}${p.file ? ` (\`@/${p.file.replace(/\.tsx$/, "")}\`)` : ""}: ${p.say.replace(/\{who\}/g, "the designer")}${ways(p) ? ` ${ways(p)}` : ""}`).join("\n")}`).join("\n\n")}

The look starts with: ${start}

## A finished example

\`${path.join(STUDIO, "sample")}\` is Stalls, a box office for small cinemas. Read it for how things are written, never for how they look: an app that resembles it has failed.
`;
}
