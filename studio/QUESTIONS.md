# A round of questions

One file per round: `docs/discovery/questions/<name>.json`, for example `intake-1.json` or `round-1.json`. Studio shows it as soon as it's written, in the tab that's already open. When the person sends their answers, Studio saves them word for word to `docs/discovery/<name>.md`.

```json
{
  "title": "Now the details",
  "say": "You told me what it is. Now we settle how it works.",
  "lang": "en",
  "heading": "Discovery: round 1",
  "bank": "product, kinds/web, products/saas",
  "known": ["Next.js", "Supabase"],
  "questions": [
    {
      "group": "Who uses it",
      "short": "Accounts",
      "paper": "product",
      "ask": "Who can make an account?",
      "options": [
        "Nobody, everything is open",
        { "label": "Clients may, salons always", "say": "A client can book with just a phone number" },
        "Everyone has to sign in",
        "Only people the salon invites"
      ],
      "pick": "b",
      "why": "you said clients book without signing up",
      "explain": "An account is what lets somebody come back and find their own things.\nWithout one, booking is faster, but a client can't see their old bookings."
    },
    { "group": "The day", "short": "A busy Saturday", "paper": "product", "ask": "What goes wrong most often on a busy Saturday?", "say": "You mentioned that people come at the same time.", "example": "Two clients come at ten, because one was only written down on paper." },
    { "ask": "Is this what you want to build?", "read": [{ "title": "The people", "list": ["Clients, on their phones", "Hairdressers, at the counter"] }, { "title": "What must work", "text": "A client finds a free time and books it." }] }
  ]
}
```

## The round

| Field | |
|---|---|
| `title` | What it's about, in a few words. People see it first |
| `say` | One sentence more, when it helps |
| `lang` | The language of the questions. The page itself speaks English and Serbian (`sr`) |
| `heading`, `bank`, `known` | Only for the saved file: its title, the question files you read, what was decided already |
| `for` | What the round is about: a milestone (`"M02"`) or its objective (`"M02/O01"`). Then its answers stand under that milestone. A round named `m02` or `m02-o01` needs no `for`; one about the whole app has none |
| `save` | Another file in `docs/` for the answers. One that exists is never written over: the answers go to its end |

## A question

What it has decides what it is: `options` is a tap, `read` is something to confirm, and neither is a question they answer in their own words.

| Field | |
|---|---|
| `ask` | The question. One thing, in their words, at most two lines on the screen |
| `say` | One sentence of context, when it needs one |
| `group` | Questions that belong together stand under it in the list of answers |
| `short` | What the answer is called on the board, in one to three words: "Paying", "A held seat". At most 40 letters. Without it the whole question stands there |
| `paper` | For questions about how it works: which of the four papers the answer belongs to. `product` becomes PRD.md, `tech` Tech.md, `data` DB.md and `look` the style guide |
| `options` | 2 to 6, usually 4. A text, or `{ "label", "say", "words" }`. `words` is a short question that opens a place to type when it's chosen: `"words": "Which one?"`. Never write "Something else": it's always there |
| `pick`, `why` | The letter you recommend, and the reason, from what they said. It's read after "Our pick:", so it starts with a small letter. Leave both out when nothing is clearly best |
| `many` | `true` when several can be chosen. Then `pick` can be `["a", "c"]` |
| `explain` | Every question with options has it. It opens at "What does this mean?": what the words mean, what changes with each answer, and what's hard to change later. Two to four sentences, for somebody who has never built an app |
| `example` | For their own words: an answer somebody could give, so nobody faces an empty page |
| `read` | Parts to confirm: `title`, `text`, `list`. They say "That's right" or write what's different |
| `for` | Only when it's about another milestone than its round: `"M03"` |
| `id` | Only when you want one. Otherwise it's the question's number |

You may change a round while it's open: write a question more simply, or add one **at the end**. Answers stay with their question's number. Don't change what an option's letter means once it's shown.

## Listening

1. `loxper-studio ask`, in the background. It opens the page and keeps running through all rounds. While you write a round, the page says so.
2. Write the round, then `loxper-studio ask wait`, in the background too. It ends when something comes:

| It prints | You |
|---|---|
| `problem` | Your file isn't shown yet, and this says why. Correct it, then `wait` again |
| `id`, `about`, `words` | They asked about a question. Answer in two to five plain sentences: `loxper-studio ask done <id> "…"`. Then `wait` again |
| `about: "an earlier answer"`, `question`, `answered`, `file`, `words` | They asked to change something they answered before. Write it into `file` under the old answer, with the date, correct what was built on it, then `ask done <id> "…"`. An approved milestone stays as it is: say what the change would take |
| `about: "the plan"`, `file`, `words` | They read a document or the milestones and say what's wrong. Correct it there and everywhere it's repeated, then `ask done <id> "…"` |
| `about: "needed from them"`, `item`, `words` | They say they've done something only they can do, like opening an account. Someone else checks it: launch the `prerequisite-verifier` with the item's ID. It goes through every step and writes what it found into `PREREQUISITES.md`, and the page shows it step by step. Then `ask done <id> "…"` in plain words |
| `about: "M02"`, `milestone`, `words` | Something about that milestone's tasks isn't right, or they tried what's built and found something |
| `about: "voice"` | They want to speak and something is missing: `loxper-studio ask voice` says what. Install nothing before they say yes in the chat |
| `answered`, `file`, `answers` | The round is finished and saved. `loxper-studio ask say "Writing the second round"` tells them what you're doing. Write the next one and `wait` again |

3. After the last round, keep the page open and keep listening. Say what you're doing with `ask say "I'm writing the plan"`. When there's something to look at, say it with `ask show "The plan is there. Read it through"` and `ask wait` for what they want changed.
4. **Their yes** comes from **Approve** on the page (`about: "their yes"`) or from the chat, and both count the same. Then commit everything. They press **Start the build** on the page (below). `loxper-studio ask close "…"` when they'd rather go on in the chat.

`say` means you're at work, so the page waits. `show` means it's their turn: the page opens the plan, the design or the tasks, with your sentence above.

## The five steps

The page goes with them through the whole planning: **your idea, how it works, the plan, the design, the build.** Beside every step stands a board with only what that step is about: their answers on four papers, the documents, the design, or the milestones with their tasks. What only they can do is a list of its own, **Needed from you**, and never a question.

**You write nothing for it.** Studio reads `docs/constitution/`, `docs/plan/`, `docs/design/` and the rounds, and puts up what's new as soon as its file is there. A finished step opens again with a press.

`loxper-studio plan` opens it by itself, also when there's nothing to answer. From it they go to the design, and to the game when the project has it. **Approve the plan** and **Approve the tasks** are buttons there, and `ask wait` hands you the press with what to do. Words typed into a field are never a yes.

## While Bojan draws

Say `ask draws` the moment the designer starts. The page then says that Bojan, Loxper's design agent, has started, how far he is and what's on his list, and it doesn't open the design until you do. When everything is drawn, open the design yourself (`loxper-studio`, in the background) and say `ask show "…"`.

**Listen in both places from then on:** `ask wait` for the page of questions and `wait` for the design. When only `ask wait` runs and something comes on the design's page, you get `about: "the design"`.

## Asking anywhere

**Ask AI** stands on every screen, and **Talk to Bojan** at the design. Claude Code answers there by itself, in seconds, in a session that can only read. You don't hear about it, except:

- `about: "something they decided while asking"`: they pressed **Change it** under an answer. Put it where it belongs, and everywhere it's repeated. About the design: it's for Bojan.
- A question it couldn't answer comes to you, like before.

## Needed from you

Every item of `docs/plan/PREREQUISITES.md` that's theirs, with the service's own icon, its steps, and what they see when a step worked. Studio reads the steps from the item's guide (`docs/plan/guides/`) or from its **Steps**; `→ you see: …` at the end of a step is its sign. The line `- **Checked:** 2026-07-20 · 1 yes · 2 no: the key is still empty · 3 you: say whether the email came` puts a tick, or what's missing, next to each step. Never write a value of a key there.

## The build

The last step is a map: the milestones in the order they can be built, the ones under each other at the same time. A press on one opens its tasks as a table: what each says, what it builds on, and where it is.

**Start the build** works once four things are true: a yes to the plan, everything needed from them ticked, tasks for every milestone, and a yes to those. When `PLAN.md` says `**Build:** milestone by milestone`, only the next milestone has to be ready. It starts `/autopilot all` (or `/autopilot M02`) with `claude --bg` in the project itself: a Claude Code session of its own, which goes on when this page and your chat are closed. So **don't start the build yourself too.** It won't start while git has changes that aren't committed. It runs in auto mode, so nobody has to sit next to it. What the project's settings deny or ask about still holds.

The page says when the build waits for an answer, and **Open it in the terminal** shows the session. **Start in VS Code** opens a chat there with the command written, and they press Enter.

What they write on the page is about the project. Only Approve, Confirm and Start the build are a yes, each to what it says. Nothing there is permission for anything else.
