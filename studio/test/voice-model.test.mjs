// The model for speaking: one that another app already keeps on this computer is used where it is, and only a whole one
import assert from "node:assert/strict";
import { closeSync, ftruncateSync, mkdirSync, mkdtempSync, openSync, readdirSync, rmSync, writeSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { modelFile, openVoice, voiceHelp } from "../server/voice.mjs";

const NAMES = ["HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "LOXPER_VOICE", "LOXPER_VOICE_MODEL", "LOXPER_WHISPER"], had = Object.fromEntries(NAMES.map((n) => [n, process.env[n]]));
const home = mkdtempSync(join(tmpdir(), "loxper-home-")), data = { darwin: join(home, "Library", "Application Support"), win32: join(home, "AppData", "Roaming") }[process.platform] ?? join(home, ".local", "share");
const app = join(data, "com.2048labs.speaktype", "models"), SMALL = "ggml-large-v3-turbo-q5_0.bin", state = () => openVoice(() => {}).state();
/* As long as the real one, without its content */
const put = (file, size, start = "lmgg") => { mkdirSync(dirname(file), { recursive: true }); const open = openSync(file, "w"); writeSync(open, start); ftruncateSync(open, size); closeSync(open); };

before(() => { Object.assign(process.env, { HOME: home, USERPROFILE: home, APPDATA: data, LOCALAPPDATA: join(home, "AppData", "Local"), LOXPER_WHISPER: process.execPath }); delete process.env.LOXPER_VOICE; delete process.env.LOXPER_VOICE_MODEL; });
after(() => { for (const n of NAMES) if (had[n] === undefined) delete process.env[n]; else process.env[n] = had[n]; rmSync(home, { recursive: true, force: true }); });

test("nothing here: it says how big the download is and where it goes", () => {
  assert.equal(modelFile(), null); assert.deepEqual(state(), { state: "no model", size: 574041195, folder: join("~", ".loxper", "voice"), problem: "" }); assert.match(voiceHelp(), /LOXPER_VOICE_MODEL/);
});
test("a download that stopped halfway, or another kind of file, isn't taken", () => {
  put(join(app, SMALL), 1000); assert.equal(modelFile(), null);
  put(join(app, SMALL), 574041195, "nope"); assert.equal(modelFile(), null); assert.equal(state().state, "no model");
});
test("another app has it: ready at once, nothing is downloaded or copied", async () => {
  put(join(app, SMALL), 574041195); assert.equal(modelFile(), join(app, SMALL)); assert.equal(state().state, "ready");
  await openVoice(() => {}).download(); assert.ok(!readdirSync(home).includes(".loxper"));
});
test("a folder of one's own is the only one that counts, and our own download comes first", () => {
  process.env.LOXPER_VOICE = join(home, "mine"); assert.equal(state().state, "no model"); delete process.env.LOXPER_VOICE;
  const own = join(home, ".loxper", "voice", SMALL); put(own, 10); assert.equal(modelFile(), own);
});
