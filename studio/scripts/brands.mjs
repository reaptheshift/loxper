/* The icons of real services, for "Needed from you" (app/questions/brands.js). They come from Simple Icons, at one version, and every one keeps the
   address its drawing was taken from. Only the drawing is taken, nothing else in the file.
     node scripts/brands.mjs           writes them again
     node scripts/brands.mjs --check   compares what we ship with the source, letter for letter
   Another service: add its name as Simple Icons writes it. The ones it doesn't have (Postmark, OpenAI, Slack, Twilio, SendGrid, AWS) get an icon of
   what they do instead: nobody's logo is drawn by hand */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const VERSION = "16.40.0", FROM = `https://cdn.jsdelivr.net/npm/simple-icons@${VERSION}`, TO = fileURLToPath(new URL("../app/questions/brands.js", import.meta.url));
const NAMES = ["Next.js", "React", "TypeScript", "Tailwind CSS", "shadcn/ui", "Node.js", "Astro", "Vite", "Expo", "Docker", "Supabase", "PostgreSQL", "Firebase", "Convex", "Neon", "PlanetScale", "Turso", "Prisma", "MongoDB", "Redis", "Upstash", "Vercel", "Netlify", "Cloudflare", "Railway", "Render", "Fly.io", "Hetzner", "DigitalOcean", "Google Cloud", "Stripe", "Paddle", "Lemon Squeezy", "PayPal", "Klarna", "Square", "Wise", "Resend", "Mailgun", "Mailchimp", "Brevo", "Clerk", "Auth0", "GitHub", "GitLab", "Bitbucket", "Sentry", "PostHog", "Google Analytics", "Google Search Console", "Plausible Analytics", "Umami", "Hotjar", "Claude", "Anthropic", "Google Gemini", "Mistral AI", "Replicate", "Hugging Face", "ElevenLabs", "DeepL", "Google Maps", "Mapbox", "OpenStreetMap", "Algolia", "Cloudinary", "Vimeo", "YouTube", "Sanity", "Contentful", "Notion", "Airtable", "Webflow", "WordPress", "Shopify", "Figma", "Linear", "Intercom", "Calendly", "Cal.com", "Zoom", "Google Calendar", "Google Sheets", "Google Drive", "Gmail", "Google", "Apple", "App Store", "Google Play", "Zapier", "n8n", "Discord", "Telegram", "WhatsApp", "Instagram", "Facebook", "Meta", "TikTok", "X", "Namecheap", "GoDaddy", "Porkbun", "Squarespace"];

const get = async (at) => { const r = await fetch(`${FROM}/${at}`); if (!r.ok) throw new Error(`${at}: ${r.status}`); return r.text(); };
const slugOf = (title) => title.toLowerCase().replace(/\+/g, "plus").replace(/\./g, "dot").replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
const all = JSON.parse(await get("data/simple-icons.json")), known = new Map((Array.isArray(all) ? all : all.icons).map((one) => [one.title.toLowerCase(), one]));
const lines = await Promise.all(NAMES.map(async (name) => {
  const one = known.get(name.toLowerCase()); if (!one) throw new Error(`Simple Icons ${VERSION} has no “${name}”.`);
  const svg = await get(`icons/${one.slug ?? slugOf(name)}.svg`), path = svg.match(/^<svg role="img" viewBox="0 0 24 24" xmlns="http:\/\/www\.w3\.org\/2000\/svg"><title>[^<]*<\/title><path d="([\dMmLlHhVvCcSsQqTtAaZzEe.,\s+-]+)"\/><\/svg>\s*$/)?.[1];
  if (!path) throw new Error(`${name}: the drawing isn't one plain path.`);
  return `  ${JSON.stringify(name)}: ${JSON.stringify([path, one.source])},`;
}));
const text = `/* Written by scripts/brands.mjs, never by hand. Simple Icons ${VERSION} (CC0-1.0, simpleicons.org): [the drawing on 24 by 24, where it was taken from].
   The marks belong to their owners. Here each one only says which service is meant */
export const BRANDS = {
${lines.join("\n")}
};
`;
if (process.argv.includes("--check")) { const same = readFileSync(TO, "utf8") === text; console.log(same ? `All ${NAMES.length} icons are the same as at ${FROM}` : "They're different from the source. Run it without --check and look at what changed."); process.exit(same ? 0 : 1); }
writeFileSync(TO, text); console.log(`${NAMES.length} icons, ${Math.round(text.length / 1024)} KB`);
