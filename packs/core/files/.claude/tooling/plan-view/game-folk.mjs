// Loxper world: the townspeople thinking for themselves, when the owner switches that on: a small model that already runs
// on this computer, in Ollama (https://ollama.com). Nothing is downloaded and nothing leaves the computer: only a
// server on this machine is asked, and Ollama's cloud models are left out. Only for talking with the owner: between
// themselves people say written lines (folk-voice.js), which are funnier and always true. Without a model, those answer too.
// Node 20+, built-in modules only.

const USUAL = "http://127.0.0.1:11434";
const SECOND = 1000;
const LIMIT = 40 * SECOND; // the first answer also loads the model
const TOO_BIG = 8.5e9; // bytes: a model for small talk has to leave the computer to its owner
const TOO_SMALL = 0.45e9; // these can't hold a conversation
// The ones that did well as townspeople, best first; any other model is taken by its size.
const LIKED = [/^gemma3(:latest|:4b|n)/, /^gemma4:e2b/, /^llama3\.2/, /^qwen3(\.5)?:4b/, /^gemma3/, /^mistral/, /^qwen3/];

// Where Ollama listens: OLLAMA_HOST when that is this computer, else the usual place.
export function ollamaAddress(env = process.env) {
  const given = String(env.OLLAMA_HOST ?? "").trim();
  if (!given) return USUAL;
  try {
    const { hostname, port } = new URL(/^https?:\/\//.test(given) ? given : `http://${given}`);
    if (["127.0.0.1", "localhost", "[::1]", "0.0.0.0"].includes(hostname)) return `http://127.0.0.1:${port || 11434}`;
  } catch {
    // not an address
  }
  return USUAL;
}

const isLocal = (model) => !model.remote_host && !model.remote_model && !/[-:]cloud$/.test(model.name ?? "");
const canTalk = (model) => !/embed|bge|minilm|rerank|code|vision-only|ocr/i.test(model.name ?? "") && !/bert/i.test(model.details?.family ?? "") && model.size >= TOO_SMALL && model.size <= TOO_BIG;

export function chooseModel(models, wanted = null) {
  const usable = (Array.isArray(models) ? models : []).filter((m) => typeof m?.name === "string" && isLocal(m) && canTalk(m));
  if (wanted) return usable.find((m) => m.name === wanted || m.name === `${wanted}:latest`) ?? null;
  for (const like of LIKED) {
    const found = usable.filter((m) => like.test(m.name)).sort((a, b) => a.size - b.size)[0];
    if (found) return found;
  }
  return usable.sort((a, b) => a.size - b.size)[0] ?? null;
}

// What a small model wrote, made fit for a speech bubble: no thinking out loud, no stage directions, no emoji.
export function cleanLine(text, { name = "", most = 200 } = {}) {
  let line = String(text ?? "")
    .replace(/<think>[\s\S]*?(<\/think>|$)/gi, " ")
    .replace(/\*\*/g, "")
    .replace(/\*[^*\n]{1,80}\*|\([^()\n]{1,80}\)|\[[^\]\n]{1,80}\]/g, " ")
    .replace(/[\p{Extended_Pictographic}\u200d\ufe0f*_#`]/gu, "")
    .replace(/[“”„]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/\s*[—–]\s*/g, ", ")
    .replace(/[\p{Cc}\p{Cf}<>]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (name) line = line.replace(new RegExp(`^"?${name.replace(/[^\p{L}\p{N} ]/gu, "")}"?\\s*:\\s*`, "iu"), "");
  line = line.replace(/^"([^"]*)"$/, "$1").trim();
  if (line.length <= most) return line;
  const cut = line.slice(0, most);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "), /[.!?]$/.test(cut) ? cut.length - 1 : -1);
  return end > most * 0.35 ? cut.slice(0, end + 1) : `${cut.replace(/\s+\S*$/, "")}…`;
}

const RULES = "Speak plainly and warmly, like a real person in the street. No emojis, no stage directions, no lists, no quotation marks. You know only what is written here about the building work: never make up anything else about it, and say that you don't know when you don't.";
// Who it is comes right after the name: a small model otherwise guesses from the name, and gets it wrong.
const describe = (p) => `${p.name}, ${p.who ? `${p.who}, ` : ""}${p.job} in a small pixel-art town (${p.nature}). About the work ${p.name} says: "${p.about}"`;
const asWho = (p) => (!p.who ? "" : /^a (girl|boy) of/.test(p.who) ? ` Talk like the child you are: ${p.who}.` : ` You are ${p.who}: whatever you say about yourself agrees with that.`);

export function talkPrompt({ person, facts, owner }) {
  return `You are ${describe(person)}\nYou are talking to ${owner}, who has just stopped to speak to you.\nWhat you know:\n- ${facts.join("\n- ")}\n${RULES} Answer in one or two short sentences, 30 words at most, in the language ${owner} speaks to you.${asWho(person)}`;
}

export class FolkError extends Error {
  constructor(kind, message) {
    super(message);
    this.kind = kind; // "off" (no Ollama, no model) | "busy" | "slow" | "failed"
  }
}

export function createFolk({ env = process.env, fetch: fetchFn = globalThis.fetch } = {}) {
  const base = ollamaAddress(env);
  const wanted = String(env.LOXPER_FOLK_MODEL ?? "").trim() || null;
  let known = null; // { at, answer }
  let running = null; // the question being answered: its AbortController

  // { model: { name, gb } | null, reason }
  async function look({ fresh = false } = {}) {
    if (!fresh && known && Date.now() - known.at < 20 * SECOND) return known.answer;
    let answer;
    try {
      const response = await fetchFn(`${base}/api/tags`, { signal: AbortSignal.timeout(900), redirect: "error" });
      const { models } = await response.json();
      const model = chooseModel(models, wanted);
      answer = model ? { model: { name: model.name, gb: Math.round(model.size / 1e8) / 10 }, reason: null } : { model: null, reason: wanted ? `Ollama doesn't have ${wanted}.` : "Ollama has no small model yet." };
    } catch {
      answer = { model: null, reason: "Ollama isn't running on this computer." };
    }
    known = { at: Date.now(), answer };
    return answer;
  }

  async function ask(messages) {
    const { model, reason } = await look();
    if (!model) throw new FolkError("off", reason);
    if (running) throw new FolkError("busy", "Someone else is thinking.");
    const turn = (running = new AbortController());
    const timer = setTimeout(() => turn.abort(), LIMIT);
    try {
      const response = await fetchFn(`${base}/api/chat`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        redirect: "error",
        signal: turn.signal,
        body: JSON.stringify({ model: model.name, stream: false, think: false, keep_alive: "5m", messages, options: { num_predict: 90, num_ctx: 2048, temperature: 0.85 } }),
      });
      if (!response.ok) throw new FolkError("failed", `The model answered with ${response.status}.`);
      return String((await response.json())?.message?.content ?? "");
    } catch (error) {
      if (error instanceof FolkError) throw error;
      if (turn.signal.aborted) throw new FolkError("slow", "The model took too long.");
      known = null; // it may have been closed: look again next time
      throw new FolkError("off", "Ollama stopped answering.");
    } finally {
      clearTimeout(timer);
      if (running === turn) running = null;
    }
  }

  return {
    look,
    async talk({ person, facts, owner, history, text }) {
      const messages = [{ role: "system", content: talkPrompt({ person, facts, owner }) }, ...history.map((m) => ({ role: m.from === "you" ? "user" : "assistant", content: m.text })), { role: "user", content: text }];
      const line = cleanLine(await ask(messages), { name: person.name });
      if (!line) throw new FolkError("failed", "No words came out.");
      return line;
    },
    stop: () => running?.abort(),
  };
}
