// Loxper world: the server's writing side. The rest of the server only reads; this part saves the game, takes files and
// starts agents, so every request has to prove it comes from our own page:
//   - Host is 127.0.0.1 or localhost with our port (a foreign name that points here, DNS rebinding, is refused);
//   - Origin and Sec-Fetch-Site, when the browser sends them, say "same page";
//   - x-loxper-key, for GET /api/session, holds the key from the address the server printed. Another account or a
//     container on this computer can reach the port too, but it can't read the terminal or .loxper/world/key;
//   - x-loxper-token holds this start's random token, which GET /api/session gave.
// No CORS header is ever sent. The game is saved in .loxper/world/, a folder that git ignores by itself.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { constants } from "node:fs";
import { access, lstat, mkdir, mkdtemp, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  BLUEPRINT_FORMAT,
  CREW_KEYS,
  PROVIDERS,
  blueprintFixPrompt,
  blueprintPrompt,
  characterPrompt,
  cleanModel,
  cleanProvider,
  createDetector,
  crewModels,
  findJson,
  killLeftovers,
  personaFor,
  readAgentModels,
  startRun,
  turnMessage,
} from "./game-agents.mjs";
import { FolkError, createFolk } from "./game-folk.mjs";
import { createBuilds } from "./game-builds.mjs";

const MB = 1024 * 1024;
const LIMITS = { save: MB, character: 64 * 1024, crew: 16 * 1024, chat: 256 * 1024, small: 16 * 1024, upload: 20 * MB, blueprint: 2 * MB, stored: 8 * MB };
const MAX_MESSAGE = 20_000;
const MAX_ATTACHMENTS = 8;
const MAX_HISTORY = 200;
const MAX_AT_ONCE = 4;
const MINUTE = 60 * 1000;
const TIME_LIMIT = { talk: 5 * MINUTE, work: 30 * MINUTE, character: 5 * MINUTE, blueprint: 15 * MINUTE };
const FIX_ROUNDS = 2;
const BLUEPRINT_PATH = "docs/plan/blueprint.json";

// Shown inside the page. Everything else is only ever offered as a download, SVG and HTML included: they can hold scripts.
const IMAGE_TYPES = { ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" };
const DOCUMENT_TYPES = {
  ".pdf": "application/pdf",
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".csv": "text/csv",
  ".json": "application/json",
  ".html": "text/html",
  ".svg": "image/svg+xml",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

class Refusal extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
// Text from outside for a place that holds one line: a name, a file's name, a thing in the world.
const label = (value, max) => (typeof value === "string" ? value.replace(/[\p{Cc}\p{Cf}<>]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
const isInside = (folder, target) => target === folder || target.startsWith(folder.endsWith(path.sep) ? folder : folder + path.sep);

// ---------------------------------------------------------------- requests and answers

function sameSecret(given, expected) {
  const digest = (value) => createHash("sha256").update(String(value ?? "")).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

function sendJson(response, status, body, headers = {}) {
  if (response.headersSent) return response.end();
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "cross-origin-resource-policy": "same-origin",
    ...headers,
  });
  response.end(JSON.stringify(body));
}

// The body, counted while it comes in: a too big one is refused before it is held in memory.
function readBody(request, limit) {
  return new Promise((resolve, reject) => {
    const tooBig = () => {
      request.removeAllListeners("data");
      request.resume(); // let the rest run off, unread, so the browser gets to hear the answer
      setTimeout(() => request.complete || request.destroy(), 3000).unref();
      reject(new Refusal(413, `That's more than ${limit >= MB ? `${limit / MB} MB` : `${Math.round(limit / 1024)} KB`}.`));
    };
    if (Number(request.headers["content-length"]) > limit) return tooBig();
    const chunks = [];
    let size = 0;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) return tooBig();
      chunks.push(chunk);
    });
    request.on("end", () => resolve(Buffer.concat(chunks)));
    request.on("error", () => reject(new Refusal(400, "The request broke off.")));
  });
}

async function readJsonBody(request, limit) {
  const body = await readBody(request, limit);
  let value;
  try {
    value = JSON.parse(body.toString("utf8"));
  } catch {
    throw new Refusal(400, "That isn't valid JSON.");
  }
  if (!isObject(value)) throw new Refusal(400, "The body has to be a JSON object.");
  return value;
}

// ---------------------------------------------------------------- the saved game

// All files of the game sit in one folder: .loxper/world/ in the project, or a temporary one for --example and for a
// project we can't write to (then `kept` is false and the page says so).
function createStore({ root, example, warn }) {
  let place = null; // { folder, kept, note }
  let opening = null;
  const queues = new Map();

  async function projectFolder() {
    const folder = path.join(root, ".loxper", "world");
    const realRoot = await realpath(root);
    // The nearest folder that exists decides: a link out of the project is refused, and it has to be writable.
    for (let candidate = folder; ; candidate = path.dirname(candidate)) {
      let real;
      try {
        real = await realpath(candidate);
      } catch {
        if (candidate === root) throw new Error("the project folder is gone");
        if (await lstat(candidate).catch(() => null)) throw new Error(`${path.relative(root, candidate)} is a broken link`);
        continue;
      }
      if (!isInside(realRoot, real)) throw new Error(`${path.relative(root, candidate)} points outside the project`);
      if (!(await stat(real)).isDirectory()) throw new Error(`${path.relative(root, candidate)} is not a folder`);
      await access(real, constants.W_OK);
      return folder;
    }
  }

  async function temporaryFolder(note) {
    return { folder: await mkdtemp(path.join(os.tmpdir(), "loxper-world-")), kept: false, note };
  }

  function open() {
    opening ??= (async () => {
      if (example) place = await temporaryFolder("The example's game is forgotten when you stop the server.");
      else {
        try {
          place = { folder: await projectFolder(), kept: true, note: null };
        } catch (error) {
          warn(`.loxper/world can't be used (${error.message}): the game is kept only until the server stops`);
          place = await temporaryFolder("I can't write to .loxper/world in this project, so the game is kept only until you stop the server.");
        }
      }
      return place;
    })();
    return opening;
  }

  async function prepareFolder() {
    const { folder, kept } = await open();
    await mkdir(folder, { recursive: true, mode: 0o700 });
    if (kept) await writeFile(path.join(folder, ".gitignore"), "*\n", { flag: "wx" }).catch(() => {});
    return folder;
  }

  // A file's folder has to be a real one: a project can bring links along.
  const isOurs = async (folder, filePath) => isInside(await realpath(folder), await realpath(path.dirname(filePath)));

  // Writes one of the game's files, readable by nobody else on this computer.
  async function put(name, data) {
    const folder = await prepareFolder();
    const filePath = path.join(folder, name);
    await mkdir(path.dirname(filePath), { recursive: true });
    if (!(await isOurs(folder, filePath))) throw new Refusal(500, `.loxper/world/${path.dirname(name)} points somewhere else, so nothing was saved there. Delete that link.`);
    await writeAtomic(filePath, data, 0o600);
  }

  // A temp file and a rename: a reader, or a crash, never meets half a file.
  async function writeAtomic(filePath, data, mode = 0o666) {
    const temporary = path.join(path.dirname(filePath), `.${path.basename(filePath)}.${randomBytes(6).toString("hex")}.tmp`);
    try {
      await writeFile(temporary, data, { flag: "wx", mode });
      for (let attempt = 0; ; attempt += 1) {
        try {
          await rename(temporary, filePath);
          return;
        } catch (error) {
          // Windows refuses while another program (a virus scanner, an editor) has the file open for a moment.
          if (attempt >= 5 || !["EPERM", "EACCES", "EBUSY"].includes(error.code)) throw error;
          await new Promise((resolve) => setTimeout(resolve, 40 * (attempt + 1)));
        }
      }
    } catch (error) {
      await rm(temporary, { force: true }).catch(() => {});
      throw error;
    }
  }

  // Writes to one file happen in the order they were asked for.
  function inOrder(name, job) {
    const next = (queues.get(name) ?? Promise.resolve()).then(job, job);
    queues.set(name, next.catch(() => {}));
    return next;
  }

  async function read(name) {
    const { folder } = await open();
    const filePath = path.join(folder, name);
    let ours = false;
    try {
      const info = await lstat(filePath);
      ours = info.isFile() && (await isOurs(folder, filePath));
      if (!ours) throw new Error("not a file we wrote");
      if (info.size > LIMITS.stored) throw new Error("too big");
      const text = await readFile(filePath, "utf8");
      const value = JSON.parse(text);
      if (isObject(value)) return value;
      throw new Error("not a JSON object");
    } catch (error) {
      if (error.code === "ENOENT" || error.code === "ENOTDIR") return null;
      warn(`.loxper/world/${name} is broken (${error.message.split("\n")[0]}); it was ignored`);
      // What it held is not lost: the next save would write over it.
      if (ours) await rename(filePath, `${filePath}.${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}.broken`).catch(() => {});
      return null;
    }
  }

  return {
    open,
    read,
    writeAtomic,
    async write(name, value) {
      return inOrder(name, () => put(name, JSON.stringify(value, null, 1)));
    },
    writeData: put,
    async update(name, change) {
      return inOrder(name, async () => {
        const next = change((await read(name)) ?? {});
        await put(name, JSON.stringify(next, null, 1));
        return next;
      });
    },
    async close() {
      if (place && !place.kept) await rm(place.folder, { recursive: true, force: true }).catch(() => {});
    },
  };
}

// ---------------------------------------------------------------- uploaded files

function imageExtension(data) {
  if (data.length > 8 && data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ".png";
  if (data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return ".jpg";
  if (data.length > 6 && /^GIF8[79]a$/.test(data.toString("latin1", 0, 6))) return ".gif";
  if (data.length > 12 && data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") return ".webp";
  return null;
}

// What a file is comes from its bytes for images and from its ending for the rest. A picture's ending on something
// that isn't a picture is dropped.
function describeUpload(givenName, data) {
  const name = label(String(givenName ?? "").split(/[\\/]/).at(-1), 120) || "file";
  const image = imageExtension(data);
  if (image) return { name, extension: image, type: IMAGE_TYPES[image] };
  const ending = name.match(/\.[A-Za-z0-9]{1,10}$/)?.[0].toLowerCase() ?? ".bin";
  const extension = ending in IMAGE_TYPES || ending === ".jpeg" ? ".bin" : ending;
  return { name, extension, type: DOCUMENT_TYPES[extension] ?? "application/octet-stream" };
}

function createUploads(store) {
  const isId = (id) => typeof id === "string" && /^[a-f0-9]{32}$/.test(id);
  return {
    async add(name, data) {
      if (!data.length) throw new Refusal(400, "The file is empty.");
      const { extension, ...described } = describeUpload(name, data);
      const id = randomBytes(16).toString("hex");
      const entry = { ...described, size: data.length, file: `${id}${extension}`, at: new Date().toISOString() };
      await store.writeData(path.join("uploads", entry.file), data);
      await store.update(path.join("uploads", "index.json"), (index) => ({ ...index, [id]: entry }));
      return { id, name: entry.name, type: entry.type, size: entry.size };
    },
    // The index is a file in the project, so nothing in it is trusted: the file has to be the one we'd have written.
    async find(id) {
      if (!isId(id)) return null;
      const entry = (await store.read(path.join("uploads", "index.json")))?.[id];
      const extension = isObject(entry) && typeof entry.file === "string" ? entry.file.match(/^[a-f0-9]{32}(\.[a-z0-9]{1,10})$/)?.[1] : null;
      if (!extension || !entry.file.startsWith(id)) return null;
      const { folder } = await store.open();
      const filePath = path.join(folder, "uploads", entry.file);
      try {
        const info = await lstat(filePath);
        if (!info.isFile() || !isInside(await realpath(folder), await realpath(filePath))) return null;
        const type = IMAGE_TYPES[extension] ?? DOCUMENT_TYPES[extension] ?? "application/octet-stream";
        return { id, name: label(entry.name, 120) || "file", type, size: info.size, path: filePath, inline: extension in IMAGE_TYPES };
      } catch {
        return null;
      }
    },
  };
}

async function sendUpload(response, upload) {
  const data = await readFile(upload.path);
  const asciiName = upload.name.replace(/[^\w. -]/g, "_");
  response.writeHead(200, {
    "content-type": upload.inline ? upload.type : "application/octet-stream",
    "content-length": data.length,
    "content-disposition": `${upload.inline ? "inline" : "attachment"}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(upload.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
    "x-content-type-options": "nosniff",
    "content-security-policy": "sandbox; default-src 'none'",
    "cross-origin-resource-policy": "same-origin",
    "cache-control": "private, no-store",
  });
  response.end(data);
}

// ---------------------------------------------------------------- the other modules

// They run in the browser too; here only their pure parts are used. One that is missing switches off what needs it.
function createLoader(toolDirectory) {
  const loaded = new Map();
  return (fileName) => {
    if (!loaded.has(fileName)) {
      loaded.set(fileName, import(pathToFileURL(path.join(toolDirectory, fileName)).href).catch((error) => {
        loaded.delete(fileName);
        console.warn(`loxper-game: ${fileName} can't be used: ${error.message.split("\n")[0]}`);
        return null;
      }));
    }
    return loaded.get(fileName);
  };
}

// ---------------------------------------------------------------- the game

// root: the project · agentsDirectory: its .claude/agents · toolDirectory: this folder · port(): the one we listen on
// readState(): the state of /state.json · firstCommit(): the repository's first commit, or null
export function createGame({ root, example, agentsDirectory, toolDirectory, port, readState, firstCommit }) {
  const token = randomBytes(32).toString("base64url");
  const warnings = new Set();
  const warn = (message) => {
    if (!warnings.has(message)) console.warn(`loxper-game: ${message}`);
    warnings.add(message);
  };
  const store = createStore({ root, example, warn });
  const uploads = createUploads(store);
  const detector = createDetector(root);
  const loadModule = createLoader(toolDirectory);
  const running = new Map(); // "bram" → its turn; "character" and "blueprint" are turns too
  let closed = false;

  // ------------------------------------------------ who may ask

  // The key in the address we print. It stays the same for a project, so a bookmark keeps working. A key file others
  // could have read or written (one that came along with the project) doesn't count.
  let keyPromise = null;
  async function readOrMakeKey() {
    const { folder } = await store.open();
    const filePath = path.join(folder, "key");
    const info = await lstat(filePath).catch(() => null);
    if (info?.isFile() && info.size < 100 && (process.platform === "win32" || (info.mode & 0o077) === 0)) {
      const known = (await readFile(filePath, "utf8").catch(() => "")).trim();
      if (/^[\w-]{32}$/.test(known)) return known;
    }
    const key = randomBytes(24).toString("base64url");
    await store.writeData("key", `${key}\n`).catch((error) => warn(`the key can't be kept (${error.message}): the address changes with the next start`));
    return key;
  }
  const key = () => (keyPromise ??= readOrMakeKey());

  const isOurHost = (request) => [`127.0.0.1:${port()}`, `localhost:${port()}`].includes(String(request.headers.host ?? "").toLowerCase());

  // A browser says where a request comes from. "none" is the owner opening the address.
  const isOwnPage = (request) => [undefined, "same-origin", "none"].includes(request.headers["sec-fetch-site"]);

  async function guard(request, pathname) {
    if (!isOurHost(request)) throw new Refusal(403, "This server only answers its own address.");
    const { origin } = request.headers;
    if (origin !== undefined && origin !== `http://${String(request.headers.host).toLowerCase()}`) throw new Refusal(403, "Only the game's own page may ask.");
    if (!isOwnPage(request)) throw new Refusal(403, "Only the game's own page may ask.");
    if (pathname === "/api/session" && request.method === "GET") {
      if (sameSecret(request.headers["x-loxper-key"], await key())) return;
      throw new Refusal(401, "Open the world with the address the server printed in the terminal: it has the key in it.", { locked: true });
    }
    if (!sameSecret(request.headers["x-loxper-token"], token)) throw new Refusal(403, "The page is from an earlier start of the server. Reload it.", { reload: true });
  }

  // ------------------------------------------------ the crew

  const savedCrew = () => store.read("crew.json").catch(() => null);

  // What a robot runs on when you talk to it: like crewModels, but always a tool that can really be started, if any is.
  async function resolveCrew() {
    const models = crewModels(await readAgentModels(agentsDirectory), await savedCrew());
    const found = await detector.list();
    const first = found.find((provider) => provider.installed)?.id ?? "claude";
    const isInstalled = (id) => found.some((provider) => provider.id === id && (provider.installed || provider.checking));
    return Object.fromEntries(
      Object.entries(models).map(([who, entry]) => {
        if (entry.source === "saved" || (entry.provider && isInstalled(entry.provider))) return [who, entry];
        return [who, { provider: first, model: null, source: entry.provider ? "fallback" : "default" }];
      }),
    );
  }

  async function saveCrew(body) {
    const changes = {};
    for (const [who, value] of Object.entries(body)) {
      if (!CREW_KEYS.includes(who)) throw new Refusal(400, `There is no robot called "${label(who, 30)}".`);
      if (value === null) {
        changes[who] = null;
        continue;
      }
      const provider = cleanProvider(value?.provider);
      if (!provider || !Object.hasOwn(PROVIDERS, provider)) throw new Refusal(400, `${who}: the tool has to be one of ${Object.keys(PROVIDERS).join(", ")}.`);
      const wanted = value.model ?? "";
      const model = cleanModel(wanted);
      if (!model && wanted !== "" && wanted !== "default") throw new Refusal(400, `${who}: "${label(String(wanted), 60)}" can't be a model's name.`);
      changes[who] = { provider, model };
    }
    await store.update("crew.json", (crew) => {
      const next = { ...crew, ...changes };
      for (const who of Object.keys(next)) if (!next[who]) delete next[who];
      return next;
    });
    return resolveCrew();
  }

  // ------------------------------------------------ turns

  // One turn: at most one per robot, a few at once. `work(turn)` does it and may take several runs of a tool; whoever
  // listens hears its events, and it goes on when nobody does.
  function startTurn(key, details, work) {
    if (closed) throw new Refusal(503, "The server is stopping.");
    if (running.has(key)) throw new Refusal(409, details.kind === "chat" ? "I'm still on your last message." : "That is already being drawn.", { busy: true });
    if (running.size >= MAX_AT_ONCE) throw new Refusal(429, `${MAX_AT_ONCE} robots are already answering. Wait for one of them.`, { busy: true });
    const turn = {
      ...details,
      key,
      startedAt: new Date().toISOString(),
      text: "",
      tools: [],
      listeners: new Set(),
      stopped: false,
      discarded: false,
      run: null,
      emit(event) {
        if (event.type === "text") turn.text += event.delta;
        if (event.type === "tool") turn.tools = [...turn.tools, event.label].slice(-30);
        if (event.type === "start" || event.type === "model") Object.assign(turn, { provider: event.provider ?? turn.provider, model: event.model ?? turn.model });
        for (const listener of turn.listeners) listener(event);
      },
      stop() {
        turn.stopped = true;
        turn.run?.stop();
        turn.wake();
      },
    };
    turn.asleep = new Promise((resolve) => (turn.wake = resolve)); // ends when it is stopped
    running.set(key, turn);
    turn.finished = new Promise((resolve) => setImmediate(resolve)) // the page listens first
      .then(() => work(turn))
      .catch((error) => {
        if (!(error instanceof Refusal)) console.error(`loxper-game: a turn (${key}) failed:`, error);
        turn.emit({ type: "error", message: error instanceof Refusal ? error.message : "Something broke on my side.", hint: error.extra?.hint ?? "Try again." });
      })
      .finally(() => running.delete(key));
    return turn;
  }

  // One run of a tool inside a turn.
  async function runTool(turn, { providerId, model, limitMs, onEvent, ...rest }) {
    const provider = PROVIDERS[providerId];
    const halted = { ok: true, stopped: true, text: "", session: null, error: null };
    const found = await Promise.race([detector.look(providerId), turn.asleep]);
    if (!found) return halted;
    if (!found.installed) return { ok: false, text: "", session: null, error: { code: "not-installed", message: `${provider.label} isn't installed on this computer.`, hint: found.note ?? provider.installHint } };
    // Without a choice it runs on the tool's own default, which some tools let us read.
    if (!model && found.defaultModel) turn.emit({ type: "model", model: found.defaultModel });
    const prepared = await Promise.race([detector.prepare(providerId, found.executable), turn.asleep]);
    if (turn.stopped || closed) return halted;
    turn.run = startRun({ provider, executable: found.executable, root, model, limitMs, onEvent, prepared, defaultModel: found.defaultModel, ...rest });
    // Asked to stop while it was being started
    if (turn.stopped) turn.run.stop();
    const result = await turn.run.finished;
    turn.run = null;
    return result;
  }

  // Sends a turn's events to the page as lines of JSON. The page going away doesn't end the turn.
  function follow(turn, response) {
    response.writeHead(200, {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "cross-origin-resource-policy": "same-origin",
    });
    response.flushHeaders(); // the page knows at once that it was heard
    const listener = (event) => void response.write(`${JSON.stringify(event)}\n`);
    turn.listeners.add(listener);
    response.on("error", () => {});
    response.on("close", () => turn.listeners.delete(listener));
    void turn.finished.then(() => response.end());
  }

  // Where a tool finds an uploaded file. In what it reads the whole path (a model guesses wrong where a relative one
  // starts); as an argument the relative one (Codex splits it at commas, and a project's folder may have one). Outside
  // the project the folder has to be named too.
  async function uploadPlace() {
    const { folder } = await store.open();
    const inside = isInside(root, folder);
    return { argumentFor: (upload) => (inside ? path.relative(root, upload.path) : upload.path), folders: inside ? [] : [path.join(folder, "uploads")] };
  }

  const ownerName = async () => label((await store.read("character.json"))?.name, 40) || null;
  // Which language the project was set up in: for a message that is only a file.
  const ownerLanguage = async () => findJson(await readFile(path.join(root, ".loxper", "manifest.json"), "utf8").catch(() => ""))?.language ?? null;

  // ------------------------------------------------ the chat

  const chatFile = (who) => path.join("chats", `${who}.json`);

  async function readChat(who) {
    const chat = await store.read(chatFile(who));
    return { session: isObject(chat?.session) ? chat.session : null, messages: Array.isArray(chat?.messages) ? chat.messages.filter(isObject) : [] };
  }

  // The last messages that fit into the file: the oldest go first.
  function recent(messages) {
    let room = LIMITS.stored / 2;
    let from = messages.length;
    while (from > 0 && messages.length - from < MAX_HISTORY) {
      room -= Buffer.byteLength(JSON.stringify(messages[from - 1]));
      if (room < 0) break;
      from -= 1;
    }
    return messages.slice(from);
  }

  const remember = (who, message, session) =>
    store.update(chatFile(who), (chat) => ({
      version: 1,
      who,
      session: session === undefined ? chat.session ?? null : session,
      messages: recent([...(Array.isArray(chat.messages) ? chat.messages : []), message]),
    }));

  // The session's ID goes back to the tool as an argument, and the file it comes from is in the project.
  const usableSession = (session, providerId) =>
    session?.provider === providerId && typeof session.id === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{7,99}$/.test(session.id) ? session.id : null;

  const readMilestones = async () => (await readState().catch(() => null))?.milestones ?? [];

  // The statuses of this moment, in every message: a robot that goes on with a conversation remembers yesterday's.
  function describeStatuses(milestones) {
    return milestones.slice(0, 30).map((milestone) => {
      const byStatus = new Map();
      for (const task of milestone.tasks) byStatus.set(task.status, [...(byStatus.get(task.status) ?? []), task.id]);
      const tasks = [...byStatus].map(([status, ids]) => `${ids.length} ${status} (${ids.slice(0, 12).join(" ")}${ids.length > 12 ? " …" : ""})`).join(", ");
      return `${milestone.id}: ${tasks || "no tasks yet"}`;
    }).join("; ") || null;
  }

  // What the owner stands at, by name: looked up in the plan, so a robot can open the right file at once.
  function describePlace(about, milestones) {
    if (!about) return null;
    const { taskId, milestoneId } = about;
    const parts = [];
    if (about.thing) parts.push(about.thing);
    if (taskId) {
      const task = milestones.flatMap((milestone) => milestone.tasks).find((candidate) => candidate.id === taskId);
      parts.push(task ? `task ${taskId} "${label(task.title, 120)}" (${task.status}${task.inFlight ? `, ${label(task.inFlight.role, 40)} at work` : ""}, ${label(task.file, 300)})` : `task ${taskId} (not in the plan)`);
    }
    const milestone = milestones.find((candidate) => candidate.id === milestoneId);
    if (milestoneId) parts.push(milestone ? `milestone ${milestoneId} "${label(milestone.title, 120)}" (${label(milestone.status, 60) || "no status"}, ${label(milestone.directory, 300)})` : `milestone ${milestoneId} (not in the plan)`);
    return parts.join(", ") || null;
  }

  async function readChatRequest(body) {
    const { who, mode = "talk" } = body;
    if (!CREW_KEYS.includes(who)) throw new Refusal(400, `who: one of ${CREW_KEYS.join(", ")}.`);
    if (mode !== "talk" && mode !== "work") throw new Refusal(400, 'mode: "talk" or "work".');
    if (mode === "work" && example) throw new Refusal(400, "This is the example project: there is nothing to change here. Work needs a project of your own.");
    const text = typeof body.text === "string" ? body.text.replaceAll("\0", "").trim() : "";
    if (text.length > MAX_MESSAGE) throw new Refusal(413, `A message can have ${MAX_MESSAGE} characters. Attach the rest as a file.`);
    const ids = body.attachments ?? [];
    if (!Array.isArray(ids) || ids.length > MAX_ATTACHMENTS) throw new Refusal(400, `attachments: a list of at most ${MAX_ATTACHMENTS} files.`);
    const attachments = await Promise.all(ids.map((id) => uploads.find(id)));
    if (attachments.includes(null)) throw new Refusal(400, "One of the attached files isn't here any more. Attach it again.");
    if (!text && !attachments.length) throw new Refusal(400, "The message is empty.");
    const given = isObject(body.about) ? body.about : {};
    const about = {
      taskId: /^T\d{1,6}$/.test(given.taskId ?? "") ? given.taskId : undefined,
      milestoneId: /^M\d{1,4}$/.test(given.milestoneId ?? "") ? given.milestoneId : undefined,
      thing: label(given.thing, 80) || undefined,
    };
    return { who, mode, text, attachments, about: Object.values(about).some(Boolean) ? about : null };
  }

  const shownFile = ({ id, name, type, size }) => ({ id, name, type, size });

  async function chat(asked) {
    const { who, mode, text, attachments, about } = asked;
    return startTurn(who, { kind: "chat", mode }, async (turn) => {
      const [crew, history, name, language, milestones, files] = await Promise.all([resolveCrew(), readChat(who), ownerName(), ownerLanguage(), readMilestones(), uploadPlace()]);
      const place = describePlace(about, milestones);
      const statuses = describeStatuses(milestones);
      const { provider: providerId, model } = crew[who];
      const provider = PROVIDERS[providerId];
      turn.emit({ type: "start", provider: providerId, model });
      await remember(who, { from: "owner", text, mode, at: turn.startedAt, ...(attachments.length ? { attachments: attachments.map(shownFile) } : {}), ...(about ? { about } : {}) });

      const listed = attachments.map((file) => ({ ...shownFile(file), path: file.path }));
      // The owner knows a file by its name, not by the one we store it under.
      const onEvent = (event) => turn.emit(event.type === "tool" ? { ...event, label: attachments.reduce((said, file) => said.replaceAll(path.basename(file.path), file.name), event.label) } : event);
      const run = (session) => {
        // A robot that got another tool, or lost its session, hears what was said before from us.
        const earlier = session ? [] : history.messages.filter((message) => (message.from === "owner" || message.from === "robot") && typeof message.text === "string" && message.text).slice(-12);
        const command = mode === "work" && provider.personaApart && /^\/[a-z]/i.test(text) && !attachments.length;
        return runTool(turn, {
          providerId,
          model,
          kind: mode,
          session,
          persona: provider.personaApart ? personaFor(who) : null,
          // A slash command only counts as one when it is all that is said.
          message: command ? text : turnMessage({ who, provider, mode, text, ownerName: name, language, about: place, statuses, attachments: listed, earlier, resumed: Boolean(session) }),
          images: provider.images ? attachments.filter((file) => file.inline).map(files.argumentFor) : [],
          folders: attachments.length ? files.folders : [],
          limitMs: TIME_LIMIT[mode],
          onEvent,
        });
      };

      const session = usableSession(history.session, providerId);
      let result = await run(session);
      if (session && result.error?.code === "session-lost" && !turn.stopped) result = await run(null);
      if (turn.discarded) return;

      const stopped = Boolean(result.stopped);
      const answer = stopped ? result.text || turn.text.trim() : result.text;
      const message = {
        from: "robot",
        text: answer,
        mode,
        at: new Date().toISOString(),
        provider: providerId,
        model: result.model ?? turn.model ?? null,
        ...(turn.tools.length ? { tools: turn.tools } : {}),
        ...(stopped ? { stopped: true } : {}),
        ...(result.error ? { error: result.error } : {}),
      };
      await remember(who, message, result.session ? { provider: providerId, id: result.session } : undefined).catch((error) => warn(`the chat with ${who} can't be saved: ${error.message.split("\n")[0]}`));
      if (result.error) turn.emit({ type: "error", ...result.error, ...(answer ? { text: answer } : {}) });
      else turn.emit({ type: "done", text: answer, ...(stopped ? { stopped: true } : {}) });
    });
  }

  async function showChat(who) {
    const { messages } = await readChat(who);
    const turn = running.get(who);
    return {
      who,
      messages,
      running: Boolean(turn),
      current: turn ? { mode: turn.mode, provider: turn.provider ?? null, model: turn.model ?? null, text: turn.text, tools: turn.tools, startedAt: turn.startedAt } : null,
    };
  }

  async function forgetChat(who) {
    const turn = running.get(who);
    if (turn) {
      turn.discarded = true;
      turn.stop();
      await turn.finished;
    }
    await store.write(chatFile(who), { version: 1, who, session: null, messages: [] });
  }

  // ------------------------------------------------ drawing the character and the blueprint

  // Sveta's tool, or for a photo the first one that can see.
  async function drawingTool({ needsEyes }) {
    const { provider, model } = (await resolveCrew()).mira;
    const found = await detector.list();
    const fits = (candidate) => candidate.installed && (!needsEyes || candidate.images);
    if (found.some((candidate) => candidate.id === provider && fits(candidate))) return { providerId: provider, model };
    const other = found.find(fits);
    if (other) return { providerId: other.id, model: null };
    return { providerId: provider, model }; // it will say itself what is missing
  }

  // While something is drawn the answer is JSON nobody wants to read: only what the tool does is passed on.
  const onlyTools = (turn) => (event) => void (event.type !== "text" && turn.emit(event));

  async function drawCharacter(body) {
    const photo = await uploads.find(body.upload);
    if (!photo) throw new Refusal(400, "That photo isn't here any more. Choose it again.");
    if (!photo.inline) throw new Refusal(400, "That isn't a picture I can look at. Use a PNG, JPG, WebP or GIF.");
    const art = await loadModule("player-art.js");
    if (!art) throw new Refusal(503, "The drawing part of the game (player-art.js) is missing.");
    return startTurn("character", { kind: "draw" }, async (turn) => {
      const { providerId, model } = await drawingTool({ needsEyes: true });
      const provider = PROVIDERS[providerId];
      const files = await uploadPlace();
      turn.emit({ type: "start", provider: providerId, model });
      turn.emit({ type: "tool", label: "Looking at your photo" });
      const result = await runTool(turn, {
        providerId,
        model,
        kind: "once",
        message: characterPrompt({ imagePath: photo.path, provider, options: art.CHARACTER_OPTIONS }),
        images: [files.argumentFor(photo)],
        folders: files.folders,
        limitMs: TIME_LIMIT.character,
        onEvent: onlyTools(turn),
      });
      if (result.stopped) return turn.emit({ type: "done", text: "", stopped: true });
      if (result.error) return turn.emit({ type: "error", ...result.error });
      const seen = findJson(result.text, (value) => ["skin", "hair", "top", "bottom"].filter((slot) => slot in value).length >= 2);
      if (!seen) return turn.emit({ type: "error", code: "no-drawing", message: "I looked, but I couldn't turn it into a drawing.", hint: "Try once more, try another photo, or put yourself together by hand." });
      const character = await saveCharacter({ ...seen, name: undefined });
      turn.emit({ type: "character", character });
    });
  }

  // The owner's name lives with the character: the drawing part knows nothing of it.
  async function saveCharacter(value) {
    const art = await loadModule("player-art.js");
    const drawn = art ? art.normalizeCharacter(value) : value;
    return store.update("character.json", (before) => {
      const name = label(typeof value.name === "string" ? value.name : before.name, 40);
      return { ...drawn, ...(name ? { name } : {}) };
    });
  }

  // Where the owner chose to build: { place (an environment), build (the kind of build that moved along, or null) }, or
  // null when the project stands where it does by itself.
  async function cleanPlace(value) {
    const [kit, library] = await Promise.all(["city-kit.js", "build-library.js"].map(loadModule));
    if (!kit?.BIOME_NAMES.includes(value?.place)) return null;
    return { place: value.place, build: typeof value.build === "string" && Object.hasOwn(library?.BUILD_KINDS ?? {}, value.build) ? value.build : null };
  }
  const chosenPlace = async () => cleanPlace(await store.read("place.json"));
  async function savePlace(given) {
    const place = await cleanPlace(given);
    if (!place) throw new Refusal(400, "There is no such place.");
    await store.write("place.json", place);
    return place;
  }

  const blueprintFile = async () => (example ? path.join((await store.open()).folder, "blueprint.json") : path.join(root, BLUEPRINT_PATH));

  async function readBlueprint() {
    const builder = await loadModule("build-blueprint.js");
    if (!builder) return { blueprint: null, errors: ["build-blueprint.js is missing"] };
    const realRoot = await realpath(root);
    // The example may bring its own; one drawn while playing comes first.
    for (const candidate of example ? [await blueprintFile(), path.join(root, BLUEPRINT_PATH)] : [await blueprintFile()]) {
      let text;
      try {
        const real = await realpath(candidate);
        if (candidate.startsWith(root) && !isInside(realRoot, real)) return { blueprint: null, errors: [`${BLUEPRINT_PATH} points outside the project`] };
        if ((await stat(real)).size > LIMITS.blueprint) return { blueprint: null, errors: [`${BLUEPRINT_PATH} is over 2 MB`] };
        text = await readFile(real, "utf8");
      } catch (error) {
        if (error.code === "ENOENT" || error.code === "ENOTDIR") continue;
        return { blueprint: null, errors: [`${BLUEPRINT_PATH} can't be read (${error.code ?? error.message})`] };
      }
      const { blueprint, errors, warnings: hints = [] } = builder.validateBlueprint(text);
      return { blueprint, errors, warnings: hints };
    }
    return { blueprint: null, errors: [] };
  }

  async function drawBlueprint(body) {
    const builder = await loadModule("build-blueprint.js");
    if (!builder) throw new Refusal(503, "The drawing part of the game (build-blueprint.js) is missing.");
    const state = await readState();
    if (!state.plan || !state.milestones.length) throw new Refusal(409, "There is no plan yet, so nothing to draw a blueprint for. Start with /plan-project in Claude Code.");
    const exists = async () => Boolean(await lstat(await blueprintFile()).catch(() => null));
    if (body.replace !== true && (await exists())) throw new Refusal(409, "This project already has a blueprint.", { exists: true });
    const wish = label(body.wish, 500);
    return startTurn("blueprint", { kind: "draw" }, async (turn) => {
      const { providerId, model } = await drawingTool({ needsEyes: false });
      turn.emit({ type: "start", provider: providerId, model });
      turn.emit({ type: "tool", label: "Reading the plan" });
      const format = String(builder.BLUEPRINT_GUIDE ?? BLUEPRINT_FORMAT);
      const milestoneIds = state.milestones.map((milestone) => milestone.id);
      const ends = Date.now() + TIME_LIMIT.blueprint;
      const chosen = await chosenPlace();
      const place = chosen && { id: chosen.place, label: (await loadModule("city-kit.js")).BIOMES[chosen.place].label };
      let message = blueprintPrompt({ milestones: state.milestones, wish, format, place });
      let best = null;
      for (let round = 0; round <= FIX_ROUNDS; round += 1) {
        const result = await runTool(turn, { providerId, model, kind: "once", message, images: [], limitMs: Math.max(MINUTE, ends - Date.now()), onEvent: onlyTools(turn) });
        if (result.stopped) return turn.emit({ type: "done", text: "", stopped: true });
        if (result.error) {
          if (best) break; // the last correction failed, the drawing before it is sound
          return turn.emit({ type: "error", ...result.error });
        }
        const drawn = findJson(result.text, (value) => Array.isArray(value.parts));
        const checked = drawn ? builder.validateBlueprint(drawn) : { ok: false, errors: ["The answer held no JSON object with a list of parts."], blueprint: null };
        const used = new Set((checked.blueprint?.parts ?? []).map((part) => part.milestone));
        const missing = milestoneIds.filter((id) => !used.has(id)).map((id) => `No part belongs to ${id}: give at least one part "milestone": "${id}".`);
        const unknown = [...used].filter((id) => id && !milestoneIds.includes(id)).map((id) => `${id} is not a milestone of this plan (they are ${milestoneIds.join(", ")}).`);
        if (checked.ok) best = checked.blueprint;
        // what can be drawn but looks wrong (a part that floats, one nobody sees) is worth one correction, not two
        const mistakes = [...checked.errors, ...missing, ...unknown, ...(round === 0 ? checked.warnings ?? [] : [])];
        if (!mistakes.length || round === FIX_ROUNDS || Date.now() > ends - MINUTE) break;
        turn.emit({ type: "tool", label: `Correcting the drawing: ${mistakes.length} mistake${mistakes.length === 1 ? "" : "s"}` });
        message = drawn ? blueprintFixPrompt({ json: JSON.stringify(drawn), errors: mistakes, format }) : `${message}\n\nYour last answer held no JSON object. Answer with the JSON object only.`;
      }
      if (!best) return turn.emit({ type: "error", code: "no-drawing", message: "I drew something, but it doesn't hold together.", hint: "Try once more, or let the game pick a build." });
      if (body.replace !== true && (await exists())) return turn.emit({ type: "error", code: "exists", message: "Somebody made a blueprint while I was drawing. I left it alone.", hint: "Ask me to replace it if you want mine." });
      if (place) best.scene = place.id;
      await saveBlueprint(best, builder.blueprintText);
      turn.emit({ type: "blueprint", blueprint: best });
    });
  }

  async function saveBlueprint(blueprint, asText = (value) => JSON.stringify(value, null, 2)) {
    const filePath = await blueprintFile();
    if (!example && !isInside(await realpath(root), await realpath(path.dirname(filePath)))) throw new Refusal(500, "docs/plan points outside the project, so I didn't write the blueprint.");
    await store.writeAtomic(filePath, `${asText(blueprint).trimEnd()}\n`);
  }

  // ------------------------------------------------ the collection

  const builds = createBuilds({
    root,
    firstCommit,
    writeAtomic: store.writeAtomic,
    readId: async () => (await store.read("build.json").catch(() => null))?.id ?? null,
    writeId: (id) => store.write("build.json", { id }),
  });
  const nameOf = (state) => (state?.plan?.title && state.plan.title !== "Plan" ? label(state.plan.title, 80) : "") || path.basename(root);

  // How far this project's build is. The page only says which build it draws; what is placed and what is planned is read
  // here. The example adds nothing: it isn't anybody's project.
  async function recordBuild(given) {
    if (example) return { ok: true, kept: false };
    const [builder, rules, art] = await Promise.all(["build-blueprint.js", "game-state.js", "player-art.js"].map(loadModule));
    if (!builder || !rules) throw new Refusal(503, "The drawing part of the game (build-blueprint.js) is missing.");
    const { blueprint, errors } = builder.validateBlueprint(given.blueprint ?? null);
    if (!blueprint || errors.length) throw new Refusal(400, "That isn't a blueprint.");
    const [state, stored, character, chosen] = await Promise.all([readState(), store.read("save.json"), store.read("character.json"), chosenPlace()]);
    const plan = builder.planOf(state);
    const save = rules.readSave(stored);
    const progress = rules.progressOfBuild(save, state, builder.cutPieces(blueprint, plan));
    if (!progress.total) return { ok: true, kept: false }; // no tasks yet: nothing to be far with
    const status = rules.buildStatus(save, state);
    const ids = plan.flatMap((m) => m.taskIds);
    const dates = (list) => list.map((id) => save.placed[id]).filter(Boolean).sort();
    const crew = Object.fromEntries(CREW_KEYS.map((who) => {
      const { provider = null, model = null } = state.crew?.[who] ?? {};
      return [who, { seen: [], set: provider ? { provider, model } : null }];
    }));
    for (const one of state.inFlight) {
      const who = { implementer: "bram", verifier: "toma", reworker: "mendel" }[one.role];
      if (who && one.provider) crew[who].seen.push({ provider: one.provider, model: one.model ?? null });
    }
    const facts = {
      project: nameOf(state),
      place: chosen?.place ?? label(given.biome, 20), // nobody chose: it stands where the page put it
      owner: character ? { name: label(character.name, 40) || null, character: art ? art.normalizeCharacter(character) : null } : null,
      crew,
      complete: progress.complete,
      snapshot: {
        blueprint,
        biome: label(given.biome, 20),
        plan,
        pieces: Object.fromEntries(ids.filter((id) => status(id) !== "missing").map((id) => [id, status(id) === "done" ? "d" : "p"])),
        placed: progress.placed,
        total: progress.total,
        since: dates(ids)[0] ?? null,
        milestones: plan.map((m) => {
          const { placed = 0, total = 0, complete = false } = progress.milestones.get(m.id) ?? {};
          return { id: m.id, title: m.title, placed, total, at: complete ? dates(m.taskIds).at(-1) ?? null : null };
        }),
      },
    };
    try {
      return { ok: true, kept: true, ...(await builds.record(facts, () => builder.finishedPicture(blueprint))) };
    } catch (error) {
      if (!["EACCES", "EPERM", "EROFS", "ENOSPC", "ENOTDIR", "EEXIST"].includes(error.code)) throw error;
      warn(`the collection can't be written (${error.message})`);
      return { ok: true, kept: false, why: `I can't write to ${builds.folder}, so this build isn't in your collection.` };
    }
  }

  // ------------------------------------------------ the routes

  async function showSession() {
    const [folder, providers, crew, character, save, place, state] = await Promise.all([store.open(), detector.list(), resolveCrew(), store.read("character.json"), store.read("save.json"), chosenPlace(), readState().catch(() => null)]);
    return {
      token,
      project: nameOf(state),
      example,
      providers,
      crew,
      character,
      save,
      place,
      saving: { kept: folder.kept, where: folder.kept ? ".loxper/world" : null, note: folder.note },
      busy: [...running.keys()],
      warnings: [...warnings],
    };
  }

  // Someone in town answers with the small model on this computer. When it can't, the page says one of the written lines.
  const folk = createFolk();
  async function folkTalk(given) {
    const text = label(given.text, 400);
    const person = Object.fromEntries([["name", 40], ["job", 40], ["who", 60], ["nature", 20], ["about", 300]].map(([key, most]) => [key, label(given.person?.[key], most)]));
    if (!text || !person.name) throw new Refusal(400, "Who is asked, and what?");
    const facts = (Array.isArray(given.facts) ? given.facts : []).slice(0, 12).map((line) => label(line, 240)).filter(Boolean);
    const history = (Array.isArray(given.history) ? given.history : []).slice(-6).map((m) => ({ from: m?.from === "you" ? "you" : "them", text: label(m?.text, 400) })).filter((m) => m.text);
    try {
      return { line: await folk.talk({ person, facts, history, text, owner: label(given.owner, 40) || "a visitor" }) };
    } catch (error) {
      if (!(error instanceof FolkError)) throw error;
      return { line: null, why: error.kind, reason: error.message };
    }
  }

  const ROUTES = {
    "GET /api/folk": async (request, response) => sendJson(response, 200, await folk.look({ fresh: true })),
    "POST /api/folk/talk": async (request, response) => sendJson(response, 200, await folkTalk(await readJsonBody(request, LIMITS.small))),
    "GET /api/session": async (request, response) => sendJson(response, 200, await showSession()),
    // Two windows can have the game open. A save counts up from the one it was made from; an older window gets the newer
    // game back instead of writing over it.
    "PUT /api/save": async (request, response) => {
      const given = await readJsonBody(request, LIMITS.save);
      const saved = await store.update("save.json", (known) => {
        const [ours, theirs] = [known.rev, given.rev].map((rev) => (Number.isInteger(rev) ? rev : 0));
        if (ours > theirs) throw new Refusal(409, "The game went on in another window.", { newer: true, save: known });
        return { ...given, rev: theirs + 1 };
      });
      sendJson(response, 200, { ok: true, rev: saved.rev });
    },
    "PUT /api/character": async (request, response) => sendJson(response, 200, { ok: true, character: await saveCharacter(await readJsonBody(request, LIMITS.character)) }),
    "PUT /api/place": async (request, response) => sendJson(response, 200, { ok: true, place: await savePlace(await readJsonBody(request, LIMITS.small)) }),
    "GET /api/builds": async (request, response) => sendJson(response, 200, await builds.list(nameOf(await readState().catch(() => null)))),
    "PUT /api/builds": async (request, response) => sendJson(response, 200, await recordBuild(await readJsonBody(request, LIMITS.blueprint))),
    "PUT /api/crew": async (request, response) => sendJson(response, 200, { ok: true, crew: await saveCrew(await readJsonBody(request, LIMITS.crew)) }),
    "POST /api/uploads": async (request, response, url) => sendJson(response, 200, await uploads.add(url.searchParams.get("name"), await readBody(request, LIMITS.upload))),
    "POST /api/chat": async (request, response) => follow(await chat(await readChatRequest(await readJsonBody(request, LIMITS.chat))), response),
    "POST /api/chat/stop": async (request, response) => {
      const { who } = await readJsonBody(request, LIMITS.small);
      const turn = typeof who === "string" ? running.get(who) : undefined;
      turn?.stop();
      sendJson(response, 200, { ok: true, stopped: Boolean(turn) });
    },
    "POST /api/character/draw": async (request, response) => follow(await drawCharacter(await readJsonBody(request, LIMITS.small)), response),
    "POST /api/blueprint/draw": async (request, response) => follow(await drawBlueprint(await readJsonBody(request, LIMITS.small)), response),
  };

  // The routes with a name at the end: only names we made ourselves get through.
  const NAMED = [
    [/^\/api\/uploads\/([a-f0-9]{32})$/, {
      GET: async (response, id) => {
        const upload = await uploads.find(id);
        if (!upload) throw new Refusal(404, "That file isn't here.");
        await sendUpload(response, upload);
      },
    }],
    [/^\/api\/builds\/([a-z0-9][a-z0-9-]{0,63})$/, {
      GET: async (response, id) => {
        const build = await builds.get(id);
        if (!build) throw new Refusal(404, "That build isn't here any more.");
        sendJson(response, 200, build);
      },
      DELETE: async (response, id) => {
        const how = await builds.remove(id);
        if (how === "here") throw new Refusal(409, "That's the project you're in: it would come back at once.");
        if (how === "unknown") throw new Refusal(404, "That build isn't here any more.");
        sendJson(response, 200, { ok: true });
      },
    }],
    [new RegExp(`^/api/chat/(${CREW_KEYS.join("|")})$`), {
      GET: async (response, who) => sendJson(response, 200, await showChat(who)),
      DELETE: async (response, who) => {
        await forgetChat(who);
        sendJson(response, 200, { ok: true });
      },
    }],
  ];

  async function route(request, response, url) {
    const { pathname } = url;
    await guard(request, pathname);
    const direct = ROUTES[`${request.method} ${pathname}`];
    if (direct) return direct(request, response, url);
    for (const [pattern, methods] of NAMED) {
      const name = pathname.match(pattern)?.[1];
      if (!name) continue;
      if (methods[request.method]) return methods[request.method](response, name);
      throw new Refusal(405, "Not that way.", { allow: Object.keys(methods).join(", ") });
    }
    const allowed = Object.keys(ROUTES).filter((key) => key.endsWith(` ${pathname}`)).map((key) => key.split(" ")[0]);
    if (allowed.length) throw new Refusal(405, "Not that way.", { allow: allowed.join(", ") });
    throw new Refusal(404, "There is nothing here.");
  }

  return {
    isOurHost,
    isOwnPage,
    key,
    savedCrew,
    warmUp: detector.warmUp,
    // Answers /api/* and /blueprint.json; false for anything else.
    async handle(request, response, url) {
      const isBlueprint = url.pathname === "/blueprint.json";
      if (!isBlueprint && !url.pathname.startsWith("/api/")) return false;
      try {
        if (isBlueprint) {
          if (!isOurHost(request) || !isOwnPage(request)) throw new Refusal(403, "This server only answers its own address.");
          if (request.method !== "GET" && request.method !== "HEAD") throw new Refusal(405, "Not that way.", { allow: "GET, HEAD" });
          sendJson(response, 200, await readBlueprint());
        } else await route(request, response, url);
      } catch (error) {
        const refusal = error instanceof Refusal ? error : new Refusal(500, ["ENOSPC", "EACCES", "EPERM", "EROFS"].includes(error.code) ? `The game can't be saved: ${error.code}.` : "Something broke on the server's side.");
        // The path only: what was asked may hold the owner's words.
        if (refusal !== error) console.error(`loxper-game: ${request.method} ${url.pathname} failed:`, error);
        const { allow, ...extra } = refusal.extra;
        sendJson(response, refusal.status, { error: refusal.message, ...extra }, allow ? { allow } : {});
      }
      return true;
    },
    // Ends every agent we started. `now` is for the moment the process itself goes.
    close({ now = false } = {}) {
      closed = true;
      folk.stop();
      for (const turn of running.values()) {
        turn.stopped = true;
        if (now) turn.run?.killNow();
        else turn.stop();
      }
      if (now) killLeftovers();
      return now ? undefined : store.close();
    },
  };
}
