// What the designer sees its own work with. Needs a Chrome, Edge or Chromium on the computer, otherwise it's skipped
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, test } from "node:test";
import { inflateSync } from "node:zlib";
import { findBrowser } from "../server/browser.mjs";
import { formatText } from "../server/format.mjs";
import { cleanUp, projectWith, STUDIO } from "./help.mjs";

after(cleanUp);
const skip = !findBrowser() && "no browser on this computer";
const studio = (folder, ...args) => new Promise((ok) => execFile(process.execPath, [join(STUDIO, "bin", "loxper-studio.mjs"), ...args, "--app", folder], (e, out, err) => ok({ code: e?.code ?? 0, out: out.trim(), err: err.trim() })));

/* Just enough of a PNG reader for the pictures Chrome makes: 8 bits a color, nothing interlaced. Always gives four numbers a pixel */
function readPng(file) {
  const bytes = readFileSync(file), width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20), n = bytes[25] === 6 ? 4 : 3, parts = [];
  for (let at = 8; at < bytes.length; ) { const size = bytes.readUInt32BE(at); if (bytes.toString("latin1", at + 4, at + 8) === "IDAT") parts.push(bytes.subarray(at + 8, at + 8 + size)); at += size + 12; }
  const raw = inflateSync(Buffer.concat(parts)), row = width * n, flat = Buffer.alloc(row * height), data = Buffer.alloc(width * height * 4, 255);
  const paeth = (a, b, c) => { const p = a + b - c, [x, y, z] = [a, b, c].map((v) => Math.abs(p - v)); return x <= y && x <= z ? a : y <= z ? b : c; };
  for (let y = 0; y < height; y++) for (let x = 0; x < row; x++) {
    const way = raw[y * (row + 1)], left = x >= n ? flat[y * row + x - n] : 0, up = y ? flat[(y - 1) * row + x] : 0, both = y && x >= n ? flat[(y - 1) * row + x - n] : 0;
    flat[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, left, up, (left + up) >> 1, paeth(left, up, both)][way];
  }
  for (let i = 0; i < width * height; i++) flat.copy(data, i * 4, i * n, i * n + 3);
  return { width, height, data };
}

test("check: a clean app passes, and planted mistakes are named", { skip }, async () => {
  const good = projectWith("sample").folder, bad = projectWith("sample").folder, file = join(bad, "studio.json"), info = JSON.parse(readFileSync(file, "utf8"));
  info.links[0][2] = "help"; info.links.push(["help", "#nothing", "now"]); info.flows[0].screens.push(["new-one", "Not drawn"]); writeFileSync(file, JSON.stringify(info));
  const help = join(bad, "screens", "help.tsx"); writeFileSync(help, readFileSync(help, "utf8").replace(`<PageHead title="Before you come" />`, `<PageHead title="Before you come" /><div style={{ width: 2000 }}>wide</div>`));
  const [yes, no] = await Promise.all([studio(good, "check"), studio(bad, "check")]);
  assert.equal(yes.code, 0, yes.err); assert.match(yes.out, /18 screens open and fit .* 12 links/);
  assert.equal(no.code, 1); for (const said of [/now → help \(desktop\): the press led to #\/seats/, /help → now \(desktop\): there's no #nothing/, /new-one \(phone\): app\.tsx has no screen for it/, /help \(phone\): \d+ px wider/]) assert.match(no.err, said);
});
test("pictures: one of each screen, and one of all of them", { skip }, async () => {
  const { folder, project } = projectWith("sample"), to = join(project, "pictures"), { code, err } = await studio(folder, "pictures", "help", "seats/bus-2045", "--device", "phone", "--light", "--to", to);
  assert.equal(code, 0, err); for (const f of ["help.phone.png", "seats_bus-2045.phone.png", "all.phone.png"]) assert.ok(existsSync(join(to, f)), f);
  assert.equal((await studio(folder, "pictures", "loading/help", "--device", "phone", "--to", to)).code, 0);
  assert.match((await studio(folder, "pictures", "nowhere")).err, /There's no screen nowhere/);
});
test("pictures: what's fixed to the bottom of a tall page is at its end, what opens is seen after a press, and another look can be tried", { skip }, async () => {
  const { folder, project } = projectWith("sample"), to = join(project, "pictures"), help = join(folder, "screens", "help.tsx");
  writeFileSync(help, readFileSync(help, "utf8").replace(`<PageHead title="Before you come" />`, `<PageHead title="Before you come" /><div style={{ height: 3000 }} /><div data-bar style={{ position: "fixed", bottom: 0, left: 0, right: 0, height: 60, background: "rgb(255,0,0)" }} /><button id="more" onClick={() => (document.body.innerHTML = "<div style='position:fixed;inset:0;background:rgb(0,0,255)'></div>")}>More</button>`));
  const color = (name, last) => { const { width, height, data } = readPng(join(to, name)), at = ((last ? height - 10 : 834) * width + 200) * 4; return { height, rgb: [...data.subarray(at, at + 3)] }; };
  const [plain, pressed] = await Promise.all([studio(folder, "pictures", "help", "--device", "phone", "--to", to, "--light", "--look", '{"color":"#aa0000"}'), studio(folder, "pictures", "help", "--device", "phone", "--to", to, "--light", "--press", "#more")]);
  assert.equal(plain.code, 0, plain.err); assert.equal(pressed.code, 0, pressed.err);
  const end = color("help.phone.png", true); assert.ok(end.height > 3000); assert.deepEqual(end.rgb, [255, 0, 0]); assert.notDeepEqual(color("help.phone.png").rgb, [255, 0, 0]);
  assert.deepEqual(color("help.phone.pressed.png"), { height: 844, rgb: [0, 0, 255] });
  assert.match((await studio(folder, "pictures", "help", "--device", "phone", "--to", to, "--press", "#nothing")).err, /There's no #nothing to press on help/);
});
test("format: how a folder is written, with every part and what can be chosen", () => {
  const text = formatText(); assert.match(text, /`studio\.json`/); assert.match(text, /- Button \(`@\/components\/ui\/button`\).*`button`: plain \| /); assert.doesNotMatch(text, /undefined|\{who\}/);
});
