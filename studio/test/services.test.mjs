// The icons of real services: the right one for what's needed, nobody's logo made up, and only plain drawings in the file
import assert from "node:assert/strict";
import { test } from "node:test";
import { BRANDS } from "../app/questions/brands.js";
globalThis.document = { querySelector: () => null, querySelectorAll: () => [] }; globalThis.matchMedia = () => ({ matches: false });
const { kindOf, serviceIcon, serviceOf } = await import("../app/questions/services.js");

test("a thing they have to do shows the service it's about", () => {
  for (const [text, name] of [["Supabase account and dev project", "Supabase"], ["Sender domain verified in Resend", "Resend"], ["Google Maps key", "Google Maps"], ["Google Analytics property", "Google Analytics"], ["GitHub repository", "GitHub"], ["Next.js 16", "Next.js"], ["Postgres backup", "PostgreSQL"], ["X account", "X"], ["Render account", "Render"], ["Stripe test keys, then Vercel", "Stripe"]]) assert.equal(serviceOf(text), name, text);
  for (const text of ["Postmark account", "A square photo", "Render the first page", "Linear steps", "Production domain", "X-ray", "A notion of the look", "OpenAI API key"]) assert.equal(serviceOf(text), "", text);
  assert.match(serviceIcon({ name: "Resend account and API key" }), /aria-label="Resend"/);
});
test("a service without an icon at the source gets one of what it does", () => {
  assert.deepEqual(["Postmark account", "Production domain", "Bank account", "A key for the map", "The texts of the first page"].map(kindOf), ["letter", "links", "money", "key", "write"]);
  assert.doesNotMatch(serviceIcon({ name: "Postmark account" }), /aria-label/);
});
test("the file holds drawings and where they're from, and nothing that could run", () => {
  assert.ok(Object.keys(BRANDS).length > 80);
  for (const [name, [path, from]] of Object.entries(BRANDS)) { assert.match(path, /^[\dMmLlHhVvCcSsQqTtAaZzEe.,\s+-]+$/, name); assert.match(from, /^https:\/\//, name); }
  for (const missing of ["Postmark", "OpenAI", "Slack", "Twilio"]) assert.ok(!Object.hasOwn(BRANDS, missing), missing);
});
