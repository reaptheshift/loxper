/* Speaking instead of typing. The page records, Studio's server writes it down on this computer. A microphone sits in every place to type, on the
   questions' page and on the board: voiced(place) draws it, and the words come to the end of what's there. Every place has a name of its own, so
   what's said lands where it was said for, also when somebody already went on */
import { $, $$, actions, calm, esc, say } from "./dom.js";
import { icon } from "./icons.js";
import { t } from "./questions/words.js";

/* What each page knows about it. voice(): what this computer has. waits(): the agent was asked to set it up. setUp(): ask it.
   land(place, words): the place isn't on the page any more, and true says it took them */
const page = { voice: () => ({ state: "no program" }), waits: () => false, setUp() {}, land: () => false };
export const openVoices = (given) => Object.assign(page, given);
/* Words whose place was gone wait here until it's back */
const kept = new Map();
export const add = (old, words) => [old.trimEnd(), words].filter(Boolean).join(" ");
export const waiting = (place) => { const words = kept.get(place) ?? ""; kept.delete(place); return words; };

/* what: "", asking (it needs something first), hearing, writing, or a sentence about what went wrong */
const mic = { what: "", place: "", since: 0, problem: "" };
let recorder = null, sound = null;
const BARS = 24;
export const voiced = (place) => `<div class="voice" data-place="${place}">${inside(place)}</div>`;
export const hearing = () => mic.what === "hearing";
/** Sending in the middle of a sentence: it's written down first, so everybody sees what they send. True means wait */
export const midway = () => { if (hearing()) recorder.stop(); return mic.what === "hearing" || mic.what === "writing"; };
export const drawVoice = () => $$(".voice").forEach((el) => { const html = inside(el.dataset.place); if (el.dataset.now !== html) { const had = el.contains(document.activeElement); el.dataset.now = html; el.innerHTML = html; if (had) $("button", el)?.focus({ preventScroll: true }); } });
const speakButton = (place) => `<button type="button" class="mic" data-do="speak:${place}">${icon("mic")}<span>${t.speak}</span></button>`;
function inside(place) {
  if (mic.place !== place || !mic.what) return speakButton(place);
  const voice = page.voice();
  if (mic.what === "hearing") return `<button type="button" class="mic on" data-do="hush">${icon("stop")}<span>${t.stop}</span></button><span class="bars" aria-hidden="true">${"<i></i>".repeat(BARS)}</span><span class="sr">${t.listening}</span>`;
  if (mic.what === "writing") return `<p>${t.writing}<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span></p>`;
  if (mic.what === "asking") {
    if (voice.state === "loading") return `<p>${t.getting(Math.floor((voice.done / voice.size) * 100))}</p>`;
    if (voice.state === "no model") return `<div class="needs"><p>${voice.problem ? esc(voice.problem) + ". " : ""}${t.model(esc(voice.folder))}</p><div><button type="button" class="main" data-do="model">${t.get}</button><button type="button" class="second" data-do="quiet">${t.notToday}</button></div></div>`;
    if (voice.state === "no program") return page.waits() ? `<p>${t.setting}</p>` : `<div class="needs"><p>${t.program}</p><div><button type="button" class="main" data-do="setup">${t.setUp}</button><button type="button" class="second" data-do="quiet">${t.notToday}</button></div></div>`;
  }
  return `${speakButton(place)}${mic.problem ? `<p role="alert">${mic.problem}</p>` : ""}`;
}
const set = (what, more = {}) => { Object.assign(mic, { what, problem: "" }, more); drawVoice(); };
const fieldOf = (place) => $(`textarea[data-place="${place}"]`);

/* 16 kHz, one channel, 16 bits: what Whisper listens to */
async function wavOf(blob) {
  const context = new AudioContext(), whole = await context.decodeAudioData(await blob.arrayBuffer()); context.close();
  const small = new OfflineAudioContext(1, Math.max(1, Math.ceil(whole.duration * 16000)), 16000), from = small.createBufferSource(); from.buffer = whole; from.connect(small.destination); from.start();
  const data = (await small.startRendering()).getChannelData(0), bytes = new DataView(new ArrayBuffer(44 + data.length * 2)), put = (at, word) => [...word].forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
  put(0, "RIFF"); bytes.setUint32(4, 36 + data.length * 2, true); put(8, "WAVEfmt "); bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 1, true); bytes.setUint32(24, 16000, true); bytes.setUint32(28, 32000, true); bytes.setUint16(32, 2, true); bytes.setUint16(34, 16, true); put(36, "data"); bytes.setUint32(40, data.length * 2, true);
  let loud = 0; data.forEach((v, i) => { loud = Math.max(loud, Math.abs(v)); bytes.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true); });
  return { wav: bytes.buffer, loud };
}
/* The bars follow the voice, so it's seen that it hears */
function follow(stream) {
  sound = new AudioContext(); const ear = sound.createAnalyser(), data = new Uint8Array((ear.fftSize = 512)), past = Array(BARS).fill(0); sound.createMediaStreamSource(stream).connect(ear); let n = 0;
  const step = () => {
    if (mic.what !== "hearing") return;
    /* The place to type was closed: nobody sees that it listens, so it stops and forgets */
    if (!$$(".voice").some((el) => el.dataset.place === mic.place && el.offsetParent)) return hushAll();
    if (n++ % 4 === 0) { ear.getByteTimeDomainData(data); past.push(Math.min(1, Math.max(...data.map((v) => Math.abs(v - 128))) / 50)); past.shift(); if (!calm.matches || n % 24 === 1) $$(".bars i").forEach((b, i) => (b.style.height = 4 + Math.round(past[i] * 5) * 4 + "px")); }
    requestAnimationFrame(step);
  };
  step();
}
async function write(blob, place) {
  set("writing"); say(t.writing);
  try {
    const { wav, loud } = await wavOf(blob), said = loud < 0.012 ? { words: "" } : await fetch("/api/voice", { method: "POST", body: wav }).then((r) => r.json());
    if (said.error || !said.words) return set("sorry", { problem: said.error ? esc(said.error) : t.heardNothing });
    set(""); say(said.words); const field = fieldOf(place), at = document.activeElement; if (!field) return void (page.land(place, said.words) || kept.set(place, add(kept.get(place) ?? "", said.words)));
    field.value = add(field.value, said.words); field.dispatchEvent(new Event("input", { bubbles: true })); if (!at || at === document.body || at.closest(".voice")) field.focus({ preventScroll: true }); field.scrollTop = field.scrollHeight;
  } catch { set("sorry", { problem: t.heardNothing }); }
}
Object.assign(actions, {
  async speak(place) {
    if (recorder) return;
    if (page.voice().state !== "ready") return set("asking", { place });
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); } catch { return set("sorry", { place, problem: t.noMic }); }
    const parts = []; recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => parts.push(e.data);
    recorder.onstop = () => { const kind = recorder.mimeType, wanted = mic.what === "hearing"; recorder = null; sound?.close(); stream.getTracks().forEach((one) => one.stop()); if (wanted) write(new Blob(parts, { type: kind }), place); };
    recorder.start(); set("hearing", { place }); say(t.listening); follow(stream);
    const mine = recorder; setTimeout(() => { if (recorder === mine) recorder.stop(); }, 9 * 60000);
  },
  hush: () => recorder?.stop(), quiet: () => set(""),
  model: () => fetch("/api/model", { method: "POST", body: "{}" }), setup: () => page.setUp(),
});
/** Leaving a question while it listens: the recording is thrown away */
export function hushAll() { if (mic.what === "asking" && page.voice().state === "loading") return; mic.what = ""; mic.problem = ""; recorder?.stop(); drawVoice(); }
/** The download is finished: the microphone is there again */
export const voiceNews = () => { if (mic.what === "asking" && page.voice().state === "ready") set(""); else drawVoice(); };
