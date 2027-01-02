// The style guide's guard (.claude/tooling/design-check.mjs): planted mistakes are found, a clean screen passes, and what the
// owner confirmed can't change quietly. The page part needs Playwright: LOXPER_PLAYWRIGHT=<a node_modules folder that has it>.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { workflowFiles } from "../dist/packs.js";

const CORE = join(import.meta.dirname, "..", "packs", "core", "files", ".claude"), TOOL = join(CORE, "tooling", "design-check.mjs"), RULE = ".claude/rules/project/design.md";
const read = (...p) => readFileSync(join(CORE, ...p), "utf8");
const STYLE = {
  name: "Test shop",
  colors: { page: { light: "#ffffff", dark: "#101214", for: "behind everything" }, card: { light: "#f1f3f5", dark: "#1c2024", for: "cards" }, ink: { light: "#14181d", dark: "#f4f6f8", for: "words" }, main: { light: "#2275b5", dark: "#5fb0ea", for: "the main button" }, on: { light: "#ffffff", dark: "#0b1a26", for: "words on the main color" } },
  fonts: ["Arial"], sizes: { h1: [40, 32], text: [17, 17], small: [15, 15] }, spaces: [4, 8, 16, 24, 32], corners: [12, "round", "30%"], shadows: ["inset 0 -3px 0 var(--main)"], lines: ["table"], own: ["Buttons say what they do."], tokens: ["src/tokens.css"],
  parts: [{ name: "Button", file: "src/button.tsx", use: "One main one on a screen" }],
};
const TOKENS = ":root { --page: #ffffff; --card: #f1f3f5; --ink: #14181d; --main: #2275b5; --on: #ffffff; } .dark { --page: #101214; --card: #1c2024; --ink: #f4f6f8; --main: #5fb0ea; --on: #0b1a26; }\n";
const made = [];
after(() => made.forEach((d) => rmSync(d, { recursive: true, force: true })));
function project(files = {}, style = STYLE) {
  const dir = mkdtempSync(join(tmpdir(), "loxper-design-"));
  made.push(dir);
  const all = { "package.json": "{}", "src/tokens.css": TOKENS, ...(style ? { "docs/design/style.json": JSON.stringify(style, null, 2) } : {}), ...files };
  for (const [name, text] of Object.entries(all)) { mkdirSync(dirname(join(dir, name)), { recursive: true }); writeFileSync(join(dir, name), text); }
  const run = (...args) => { const r = spawnSync(process.execPath, [TOOL, ...args], { cwd: dir, encoding: "utf8" }); return { code: r.status, text: r.stdout + r.stderr }; };
  return { dir, run, read: (f) => readFileSync(join(dir, f), "utf8"), write: (f, t) => writeFileSync(join(dir, f), t), style: (change) => { const s = JSON.parse(readFileSync(join(dir, "docs/design/style.json"), "utf8")); change(s); writeFileSync(join(dir, "docs/design/style.json"), JSON.stringify(s)); } };
}

test("the owner's yes writes the rule, and after it only parts can be added", () => {
  const p = project();
  assert.equal(p.run("rule").code, 2, "no rule before the yes");
  assert.ok(!existsSync(join(p.dir, RULE)));
  assert.equal(p.run("confirm").code, 0);
  const rule = p.read(RULE);
  assert.match(rule, /^---\ndescription: [^\n]+\n---\n/);
  assert.doesNotMatch(rule.split("---")[1], /paths:/, "always loaded");
  for (const said of ["`main` | #2275b5 | #5fb0ea", "h1 | 40 px | 32 px", "No gradients", "Only these have lines: `table`", "Buttons say what they do", "src/button.tsx", "never over `.claude/rules/general/interface.md`"]) assert.ok(rule.includes(said), said);
  assert.ok(rule.split("\n").length < 90, "it's in every session: keep it short");
  assert.equal(p.run("code").code, 0, p.run("code").text);

  p.style((s) => (s.waiting = [{ name: "Tooltip", from: "the card's color", task: "T012" }]));
  assert.match(p.run("code").text, /old rule/);
  assert.equal(p.run("rule").code, 0);
  assert.match(p.read(RULE), /waiting for the owner's yes[^]*\*\*Tooltip\*\*: made from the card's color, T012/);
  assert.equal(p.run("code").code, 0);

  p.style((s) => (s.colors.extra = "#7a5cff"));
  assert.match(p.run("code").text, /changed after the owner's yes/);
  assert.equal(p.run("rule").code, 2, "a new color can't be written into the rule");
});

test("without a style guide, or with a broken one, it says why it can't check", () => {
  assert.match(project({}, null).run("code").text, /doesn't exist/);
  const p = project({}, { ...STYLE, sizes: { h1: "40px" }, corners: undefined });
  const r = p.run("code");
  assert.equal(r.code, 2);
  assert.match(r.text, /sizes\.h1, corners/);
});

test("in the code: every planted mistake is found, with its line", () => {
  const p = project({
    "src/bad.css": ".a {\n  color: #7a5cff;\n  background: linear-gradient(120deg, var(--main), var(--card));\n  font-size: 13px;\n  border-radius: 7px;\n  box-shadow: 0 8px 20px rgb(0 0 0 / .2);\n  border-color: tomato;\n}\n",
    "src/bad.tsx": `export const Bad = () => (\n  <div className="bg-violet-500 text-[13px] rounded-[7px]">\n    <p className="text-white/80 bg-gradient-to-r">a</p>\n    <i style={{ fontSize: 13, color: "#abcdef" }} />\n  </div>\n);\n`,
  });
  const { code, text } = p.run("code");
  assert.equal(code, 1);
  for (const [kind, where, what] of [["color", "bad.css:2", "#7a5cff"], ["gradient", "bad.css:3", "linear-gradient"], ["size", "bad.css:4", "font-size: 13px"], ["corner", "bad.css:5", "border-radius: 7px"], ["shadow", "bad.css:6", "box-shadow"], ["color", "bad.css:7", "tomato"], ["color", "bad.tsx:2", "bg-violet-500"], ["size", "bad.tsx:2", "text-[13px]"], ["corner", "bad.tsx:2", "rounded-[7px]"], ["color", "bad.tsx:3", "text-white/80"], ["gradient", "bad.tsx:3", "bg-gradient-to-r"], ["size", "bad.tsx:4", "fontSize: 13"], ["color", "bad.tsx:4", "#abcdef"]]) {
    assert.ok(text.split("\n").some((l) => l.startsWith(`FIX   ${kind}`) && l.includes(where) && l.includes(what)), `${kind} ${where} ${what}\n${text}`);
  }
});

test("in the code: what only looks like a mistake passes, and an exception needs its reason", () => {
  const p = project({
    "src/good.css": "/* was #7a5cff */\n#fade { color: var(--ink); }\n.a { border-radius: 50%; font-size: 1em; box-shadow: 0 0 0 3px var(--main); background: url(#abc); }\n.b { font-size: var(--h1); transition: color .1s; white-space: nowrap; }\n",
    "src/good.tsx": `// see #1234, bg-red-500\nexport const Good = () => (\n  <a href="#faded" id="abc" className="bg-main text-ink w-[240px] rounded-[var(--r)] whitespace-nowrap">\n    {document.querySelector("#add") ? "&#123;" : "https://x.example/#beef"}\n    {/* design-ok: Google's own colors, their brand rules ask for them */}\n    <path fill="#4285f4" />\n  </a>\n);\n`,
  });
  const { code, text } = p.run("code");
  assert.equal(code, 0, text);
  assert.match(text, /^OK {4}color +src\/good\.tsx:6 {2}Google's own colors, their brand rules ask for them/m);
  p.write("src/good.tsx", `<path fill="#4285f4" /> // design-ok:\n`);
  assert.equal(p.run("code").code, 1, "no reason, no exception");
});

test("only what a task changed, with git", () => {
  const p = project({ "src/old.css": ".a { color: #7a5cff; }\n" }), git = (...a) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...a], { cwd: p.dir, encoding: "utf8" });
  git("init", "-q"); git("add", "-A"); git("commit", "-qm", "a");
  p.write("src/new.css", ".b { color: #123456; }\n");
  const { text } = p.run("code", "--since", "HEAD");
  assert.match(text, /new\.css:1/);
  assert.doesNotMatch(text, /old\.css/);
  assert.equal(p.run("code", "--since", "nowhere").code, 2);
});

test("emails: what mail programs drop is found, and a letter made of tables passes", () => {
  const p = project({
    "bad.html": `<style>.a { color: var(--ink) }</style>\n<div style="display:flex"><svg></svg><img src="a.svg"><button>Go</button><a href="#/x">x</a><b style="color:#7a5cff">!</b></div>`,
    "good.html": `<!--[if mso]><v:roundrect href="https://a.example"><![endif]--><table><tr><td bgcolor="#2275b5" style="background-color:#2275b5"><a href="https://a.example" style="color:#ffffff">Open</a></td></tr></table><img src="https://a.example/a.png" alt="A">`,
  });
  const { code, text } = p.run("mails", "bad.html");
  assert.equal(code, 1);
  for (const said of [/SVG:/, /a variable/, /flex or grid/, /without alt/, /a button or a form/, /without a full address/, /#7a5cff isn't/]) assert.match(text, said);
  assert.equal(p.run("mails", "good.html").code, 0, p.run("mails", "good.html").text);
});

test("the words: empty phrases and forgotten text are found, plain ones pass, and it needs no style guide", () => {
  const bad = ["<h1>Supercharge your clinic</h1>", "<p>Lorem ipsum dolor sit amet</p>", "<p>Something went wrong.</p>", "<button> Submit </button>", "<p>It’s not just a calendar.</p>", "<p>Whether you're a nurse or a doctor, read on.</p>", "<p>Call [your phone number]</p>", 'const t = "Fast — and free for you";'];
  const p = project({ "src/page.tsx": `${bad.join("\n")}\n`, "src/fine.tsx": ["// a seamless comment", "const [name, setName] = useState([company]);", "<p>Never a joke when something went wrong at the door.</p>", "<button>Send the invoice</button>", "<p>The next level is on the second floor.</p>", "<td>—</td>", '<p>Nije samo kalendar — to je raspored.</p>', "{/* words-ok: the product's own name */}", "<p>Effortless Mornings</p>"].join("\n"), "tests/page.test.ts": "Lorem ipsum" }, null);
  const found = p.run("words");
  assert.equal(found.code, 1);
  bad.forEach((_, i) => assert.match(found.text, new RegExp(`src/page\\.tsx:${i + 1}\\b`), bad[i]));
  const fine = p.run("words", "src/fine.tsx").text;
  assert.deepEqual([...fine.matchAll(/^FIX.*$/gm)].map((m) => m[0]), [], fine);
  assert.match(fine, /OK +words +src\/fine\.tsx:9/);
  assert.equal(p.run("words", "nowhere").code, 2);
});

test("the words: a check that read nothing never says that everything is fine", () => {
  const p = project({ "docs/design/studio/studio.json": "{}", "docs/design/studio/screens/home.tsx": "<h1>Supercharge your clinic</h1>", "docs/empty/a.txt": "x" }, null);
  const nothing = p.run("words");
  assert.equal(nothing.code, 2, nothing.text);
  assert.match(nothing.text, /nothing was checked[^]*words docs\/design\/studio/, "it says where the design is");
  assert.doesNotMatch(nothing.text, /No empty phrases/);
  assert.equal(p.run("words", "docs/empty").code, 2);
  assert.equal(p.run("words", "docs/design/studio").code, 1);
});

test("the rule, the script and the judge reach everybody who draws, builds or checks", () => {
  for (const packs of [["core"], ["core", "web-app"], ["core", "website"]]) {
    const files = workflowFiles(packs);
    for (const rel of ["tooling/design-check.mjs", "skills/design-quality/references/style.md", "skills/design-quality/references/judge.md"]) assert.ok(files.has(`.claude/${rel}`), `${packs}: ${rel}`);
  }
  for (const who of ["agents/task-verifier.md", "agents/reworker.md", "agents/milestone-verifier.md", "agents/implementer.md", "commands/implement.md"]) assert.match(read(...who.split("/")), /design-check\.mjs/, who);
  assert.match(read("agents", "milestone-verifier.md"), /judge\.md/);
  assert.match(read("agents", "qa-tester.md"), /rules\/project\/design\.md/);
  for (const who of ["commands/plan-project.md", "commands/autopilot.md", "commands/verify-milestone.md", "skills/design-quality/SKILL.md"]) assert.match(read(...who.split("/")), /style\.md/, who);
  const judge = read("skills", "design-quality", "references", "judge.md");
  for (let i = 1; i <= 10; i++) assert.match(judge, new RegExp(`^\\| ${i} \\|`, "m"));
  /* The example in style.md is a style guide the tool accepts */
  const example = read("skills", "design-quality", "references", "style.md").match(/```json\n([^]*?)\n```/)[1], p = project({}, JSON.parse(example));
  assert.equal(p.run("confirm").code, 0, p.run("confirm").text);
});

const PLAYWRIGHT = process.env.LOXPER_PLAYWRIGHT;
test("on the finished page: planted mistakes are found in light and dark, a clean page passes", { skip: !PLAYWRIGHT && "set LOXPER_PLAYWRIGHT" }, async () => {
  const page = (css, body) => `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>t</title><style>${TOKENS} * { margin: 0; } body { font: 17px/1.5 Arial; background: var(--page); color: var(--ink); padding: 24px; } h1 { font-size: 40px; } @media (max-width: 800px) { h1 { font-size: 32px; } } .card { background: var(--card); border-radius: 12px; padding: 24px; margin: 16px 0; } .btn { background: var(--main); color: var(--on); font: 17px Arial; border: 0; border-radius: 12px; padding: 12px 24px; } .pill { background: var(--main); color: var(--on); border-radius: 99px; font-size: 15px; padding: 4px 12px; } td { border-bottom: 1px solid var(--card); } .night { background: var(--page); color: var(--ink); padding: 16px; } .face { width: 60px; height: 60px; border-radius: 30%; background: var(--card); } .here { box-shadow: inset 0 -3px 0 var(--main); } .veil { background: color-mix(in oklab, var(--main) 40%, transparent); height: 20px; width: 200px; } ${css}</style></head><body>${body}</body></html>`;
  const clean = `<h1>Shop</h1><div class="card"><p>Words</p><button class="btn">Buy</button> <span class="pill">New</span></div><table><tr><td>One</td></tr></table><div class="veil"></div><div class="dark night"><p>Always dark</p></div><div class="face"></div><b class="here">Here</b><label style="position:absolute;width:1px;height:1px;overflow:hidden;background:#7a5cff">Search</label><svg width="24" height="24"><path d="M0 0h20v20z" fill="currentColor"/></svg><div data-design-ok="A photograph's own colors" style="background:#7a5cff;width:50px;height:50px"></div>`;
  const pages = {
    "/": page("", clean),
    "/bad": page(".g { background: linear-gradient(90deg, #7a5cff, #2275b5); height: 80px; border-radius: 12px; } .row { border-bottom: 1px solid var(--card); padding: 12px; } .tiny { font-size: 12px; } .odd { background: #7a5cff; border-radius: 7px; box-shadow: 0 4px 12px #0004; } .serif { font-family: Georgia; } .cream { background: #f1f3f5; padding: 8px; } .leaf { width: 60px; height: 60px; border-radius: 40%; background: var(--card); }", `${clean}<div class="g"></div><div class="row">Row</div><p class="tiny">Tiny</p><div class="card odd">Odd</div><p class="serif">Serif</p><select><option>a</option></select><div class="dark"><div class="cream">Light in the dark</div></div><div class="leaf"></div>`),
    "/half": page(".light-only { background: #ffffff; padding: 24px; }", `${clean}<div class="light-only">Always white</div>`),
  };
  const server = createServer((q, r) => { if (q.url === "/away") return r.writeHead(302, { location: "/" }).end(); r.writeHead(pages[q.url] ? 200 : 404, { "content-type": "text/html" }).end(pages[q.url] ?? "no"); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const p = project(), base = `http://127.0.0.1:${server.address().port}`;
  symlinkSync(PLAYWRIGHT, join(p.dir, "node_modules"), "dir");
  const run = (routes) => new Promise((r) => { const c = spawn(process.execPath, [TOOL, "pages", "--base-url", base, "--routes", routes, "--out", "out"], { cwd: p.dir }); let text = ""; c.stdout.on("data", (d) => (text += d)); c.stderr.on("data", (d) => (text += d)); c.on("close", (code) => r({ code, text })); });
  try {
    const good = await run("/");
    assert.equal(good.code, 0, good.text);
    assert.match(good.text, /OK +excused.*photograph's own colors/);
    const bad = await run("/bad");
    assert.equal(bad.code, 1);
    for (const said of [/gradient +a gradient {2}\/bad div\.g/, /divider +a line between things {2}\/bad div\.row/, /size +12 px letters {2}\/bad p\.tiny/, /color +#7a5cff behind {2}\/bad div\.card\.odd/, /corner +7 px {2}\/bad div\.card\.odd/, /shadow +rgba.* {2}\/bad div\.card\.odd/, /font +georgia {2}\/bad p\.serif/, /color +#f1f3f5 behind {2}\/bad div\.cream/, /corner +40% {2}\/bad div\.leaf/, /browser +the browser draws this list {2}\/bad select/]) assert.match(bad.text, said);
    assert.doesNotMatch(bad.text, /FIX.*(h1|\.btn|\.pill|td|svg|\.night|\.face|\.here|label)/, "nothing clean is blamed");
    for (const f of ["design-bad@1440.png", "design-bad@360-dark.png", "design.json"]) assert.ok(existsSync(join(p.dir, "out", f)), f);
    const half = await run("/half,/away,/gone");
    const found = JSON.parse(p.read("out/design.json")).findings.find((f) => f.where.includes("light-only"));
    assert.deepEqual(found.on.sort(), ["desktop dark", "phone dark"], "white is right in light and wrong in dark");
    assert.match(half.text, /leads to \/, so.*\/away/);
    assert.match(half.text, /answers 404.*\/gone/);
  } finally { server.close(); if (process.env.KEEP) console.log(p.dir, made.splice(made.indexOf(p.dir), 1)); }
});
