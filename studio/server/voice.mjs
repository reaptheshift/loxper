/* What somebody says instead of typing. whisper.cpp writes it down on this computer, with Whisper Large V3 Turbo, and the recording is
   deleted right after. A model that another app already keeps here is used where it is. Only without one it's downloaded, once, after a press
   on a button that says how big it is */
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";

/* One exact file: its address names the version, and a file with another checksum is thrown away */
const MODEL = { name: "ggml-large-v3-turbo-q5_0.bin", size: 574041195, sum: "394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2", from: "https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-large-v3-turbo-q5_0.bin" };
/* The most a page may send: ten minutes of speaking */
export const TEN_MINUTES = 20e6;
export const voiceFolder = () => (process.env.LOXPER_VOICE ? path.resolve(process.env.LOXPER_VOICE) : path.join(os.homedir(), ".loxper", "voice"));
const ownModel = () => process.env.LOXPER_VOICE_MODEL || path.join(voiceFolder(), MODEL.name);
/* The same model in its three sizes. The exact size tells a whole file from a download that stopped halfway */
const WHOLE = { "ggml-large-v3-turbo-q5_0.bin": MODEL.size, "ggml-large-v3-turbo-q8_0.bin": 874188075, "ggml-large-v3-turbo.bin": 1624555275 };
/* Apps for speaking that keep it as a plain file. Only these folders are looked into, never the rest of the computer */
const APPS = ["com.2048labs.speaktype/models", "com.pais.handy/models", "com.prakashjoshipax.VoiceInk/WhisperModels", "MacWhisper/models", "superwhisper"];
function appFolders() {
  const home = os.homedir(), data = { darwin: [path.join(home, "Library", "Application Support")], win32: [process.env.APPDATA, process.env.LOCALAPPDATA].filter(Boolean) }[process.platform] ?? [path.join(home, ".local", "share"), path.join(home, ".config")];
  return data.flatMap((at) => APPS.map((app) => path.join(at, app)));
}
function isWhole(file, size) {
  try {
    if (fs.statSync(file).size !== size) return false;
    const open = fs.openSync(file, "r"), start = Buffer.alloc(4);
    try { fs.readSync(open, start, 0, 4, 0); } finally { fs.closeSync(open); }
    return start.toString("latin1") === "lmgg";
  } catch { return false; }
}
/* Read where it is, never changed or copied. A folder or a file named in LOXPER_VOICE or LOXPER_VOICE_MODEL is the only one that counts */
const othersModel = () => (process.env.LOXPER_VOICE || process.env.LOXPER_VOICE_MODEL ? null : appFolders().flatMap((at) => Object.entries(WHOLE).map(([name, size]) => [path.join(at, name), size])).find(([file, size]) => isWhole(file, size))?.[0] ?? null);
/** The model to listen with, or null when there's none on this computer */
export const modelFile = () => (fs.existsSync(ownModel()) ? ownModel() : othersModel());
/** As people write it: ~/.loxper/voice */
const shortFolder = () => { const at = path.dirname(ownModel()), home = os.homedir() + path.sep; return at.startsWith(home) ? path.join("~", at.slice(home.length)) : at; };
const PROGRAM = process.platform === "win32" ? "whisper-cli.exe" : "whisper-cli";
function program() {
  if (process.env.LOXPER_WHISPER) return fs.existsSync(process.env.LOXPER_WHISPER) ? process.env.LOXPER_WHISPER : null;
  const folders = [path.join(voiceFolder(), "whisper"), ...(process.env.PATH ?? "").split(path.delimiter).filter(path.isAbsolute), "/opt/homebrew/bin", "/usr/local/bin"];
  return folders.map((f) => path.join(f, PROGRAM)).find((f) => fs.existsSync(f)) ?? null;
}
const GET = {
  darwin: "brew install whisper-cpp",
  win32: `download whisper-bin-x64.zip from https://github.com/ggml-org/whisper.cpp/releases and unpack it so that ${path.join("whisper", PROGRAM)} is in the voice folder below`,
}, OTHER = "build whisper.cpp (https://github.com/ggml-org/whisper.cpp, its README says how) and put whisper-cli on the PATH, or name it in LOXPER_WHISPER";
/** For the agent, when the person asked for help with it */
export const voiceHelp = () => `Voice needs two things on this computer:\n1. whisper.cpp, the program whisper-cli: ${program() ?? `missing. To get it: ${GET[process.platform] ?? OTHER}`}\n2. The model Whisper Large V3 Turbo: ${modelFile() ?? `missing, also in the apps for speaking we know. The page downloads it after a press on its button (574 MB, once). Already here somewhere else? Name the file in LOXPER_VOICE_MODEL`}\nVoice folder: ${voiceFolder()}\nInstall a program only after the owner said yes. Nothing that's said leaves this computer.`;

const CYRILLIC = { а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "đ", е: "e", ж: "ž", з: "z", и: "i", ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r", с: "s", т: "t", ћ: "ć", у: "u", ф: "f", х: "h", ц: "c", ч: "č", џ: "dž", ш: "š" };
/** Whisper writes spoken Serbian in either script. In a project that's written in Latin, so are the answers */
export const inLatin = (words) => words.replace(/[\u0400-\u04ff]/g, (c) => { const low = c.toLowerCase(), to = CYRILLIC[low] ?? c; return c === low ? to : to.charAt(0).toUpperCase() + to.slice(1); });

export function openVoice(tell) {
  let loading = null, problem = "", busy = Promise.resolve();
  const state = () => (!program() ? { state: "no program" } : loading ? { state: "loading", ...loading } : modelFile() ? { state: "ready" } : { state: "no model", size: MODEL.size, folder: shortFolder(), problem });
  async function download() {
    if (loading || state().state !== "no model") return { ok: true };
    const part = path.join(voiceFolder(), `${MODEL.name}.${process.pid}.part`);
    loading = { done: 0, size: MODEL.size }; problem = ""; tell();
    try {
      fs.mkdirSync(voiceFolder(), { recursive: true });
      const res = await fetch(MODEL.from), sum = createHash("sha256");
      if (!res.ok) throw new Error(`the server answered ${res.status}`);
      const file = fs.createWriteStream(part); let told = 0;
      for await (const bytes of Readable.fromWeb(res.body)) {
        sum.update(bytes); loading.done += bytes.length;
        if (!file.write(bytes)) await new Promise((ok, no) => { file.once("drain", ok); file.once("error", no); });
        if (loading.done - told > MODEL.size / 100) { told = loading.done; tell(); }
      }
      await new Promise((ok, no) => { file.on("error", no); file.end(ok); });
      if (sum.digest("hex") !== MODEL.sum) throw new Error("it isn't the file we expected, so it was deleted");
      fs.renameSync(part, ownModel());
    } catch (e) { problem = `The download stopped: ${e.message}`; fs.rmSync(part, { force: true }); }
    loading = null; tell();
    return { ok: true };
  }
  const run = (args) => new Promise((ok, no) => {
    const child = spawn(program(), args, { stdio: ["ignore", "ignore", "pipe"], windowsHide: true }), late = setTimeout(() => child.kill(), 180000); let said = "";
    child.stderr.on("data", (c) => (said = (said + c).slice(-600))); child.on("error", no);
    child.on("exit", (code) => { clearTimeout(late); code === 0 ? ok() : no(new Error(said.trim().split("\n").pop() || "it stopped")); });
  });
  /** wav: 16 kHz, one channel. Whisper gets no hint about the question: with one it leaves out the full stops and the capitals */
  async function write(wav, { latin = true } = {}) {
    if (state().state !== "ready") return { error: "Voice isn't ready on this computer yet." };
    if (wav.length < 44 || wav.toString("latin1", 0, 4) !== "RIFF" || wav.toString("latin1", 8, 12) !== "WAVE") return { error: "That isn't a recording." };
    const room = fs.mkdtempSync(path.join(os.tmpdir(), "loxper-voice-")), at = path.join(room, "said.wav");
    try {
      fs.writeFileSync(at, wav, { mode: 0o600 });
      await run(["-m", modelFile(), "-f", at, "-l", "auto", "-nt", "-np", "-sns", "-oj", "-of", path.join(room, "said")]);
      const { transcription = [], result } = JSON.parse(fs.readFileSync(path.join(room, "said.json"), "utf8")), words = transcription.map((t) => t.text).join("").replace(/\[[A-Z_ ]+\]/g, "").trim();
      return { words: latin && ["sr", "bs", "hr"].includes(result?.language) ? inLatin(words) : words };
    } catch (e) { return { error: `That couldn't be written down: ${e.message}` }; } finally { fs.rmSync(room, { recursive: true, force: true }); }
  }
  /* One at a time: it takes the whole computer for a moment */
  return { state, download, write: (...given) => (busy = busy.then(() => write(...given))) };
}
