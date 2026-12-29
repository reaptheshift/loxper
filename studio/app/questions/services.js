/* Which service a thing they have to do is about, and its real icon. Where Simple Icons has none (Postmark, OpenAI, Slack…), an icon of what it does */
import { esc } from "../dom.js";
import { icon } from "../icons.js";
import { BRANDS } from "./brands.js";

/* Names that are also everyday words count only with what makes them a service */
const WORDS = { X: /\bX (?:account|API|app|developer)/, Square: /\bSquare (?:account|payments|API)/, Render: /\bRender (?:account|project|service|API)/, Wise: /\bWise (?:account|API)/, Linear: /\bLinear (?:account|project|workspace|API)/, Meta: /\bMeta (?:account|app|business|pixel|developer)/i, Notion: /\bNotion\b/, "Next.js": /\bnext\.?js\b/i, "Node.js": /\bnode\.?js\b/i, PostgreSQL: /\bpostgres(?:ql)?\b/i, "Tailwind CSS": /\btailwind\b/i, "shadcn/ui": /\bshadcn\b/i, "Plausible Analytics": /\bPlausible (?:Analytics|account)/, Claude: /\bClaude (?:API|account|key)\b/ };
const cased = (name) => new RegExp(`(?<![\\w.])${name.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")}(?![\\w-])`), FIND = Object.keys(BRANDS).map((name) => [name, WORDS[name] ?? cased(name)]);
/** The service a text names first. "Google Maps key" is Google Maps, not Google */
export function serviceOf(...texts) {
  for (const text of texts) { const found = FIND.map(([name, re]) => { const m = text.match(re); return m && { name, at: m.index, long: name.length }; }).filter(Boolean).sort((a, b) => a.at - b.at || b.long - a.long)[0]; if (found) return found.name; }
  return "";
}
const KINDS = [[/postmark|sendgrid|mailjet|amazon ses|e-?mail|smtp|inbox|sender/i, "letter"], [/domain|\bdns\b|web address/i, "links"], [/pay|bank|card|billing|invoice/i, "money"], [/openai|\bai\b|language model/i, "star"], [/slack|twilio|\bsms\b|messages?\b/i, "chat"], [/backup|database/i, "box"], [/phone|device/i, "phone"], [/decid|decision|text|copy|photo|logo|content|legal/i, "write"], [/account|people|person/i, "person"]];
export const kindOf = (text) => KINDS.find(([re]) => re.test(text))?.[1] ?? "key";
/** For something from the list of what's needed from them */
export function serviceIcon(need) {
  const name = serviceOf(need.name, need.what ?? "");
  return name ? `<svg class="i brand" viewBox="0 0 24 24" fill="currentColor" role="img" aria-label="${esc(name)}"><path d="${BRANDS[name][0]}"/></svg>` : icon(kindOf(need.name + " " + (need.what ?? "")));
}
