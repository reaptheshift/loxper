---
name: copywriting
description: How every text people read is written and cleaned - headlines, page copy, buttons, labels, errors, empty states, emails, product and case study texts, in English, Serbian and other languages. Facts first, then the sentence, then removing what sounds like a machine wrote it. Load for every task that writes or changes visible text, in planning when texts are drafted, and in verifiers when judging them.
---

# Copywriting

For every text people read on a website, in an app or in an email. **When the owner brings finished texts, those are the texts:** only **The cleaning** applies, and only when they ask for it.

| Now | Read |
|---|---|
| A page that has to convince: the order of sections, proof, doubts, the offer, prices | `marketing` skill |
| Words in an interface: buttons, errors, empty states, confirmations, emails | `references/interface.md` |
| **Text in Serbian** | `references/serbian.md` |

## 1. Two steps, never one

1. **Write** from the facts. Is this true, about this business, and useful to this person?
2. **Clean** it. Would anybody think a machine wrote it?

The second step changes how a sentence sounds, never what it says. Compare the two versions after it: every fact, number, name, condition and quote is still there.

## 2. Facts first

1. **Collect before writing:** `docs/discovery/`, the brand sheet, what the owner sent.
2. **Never invent** a number, a customer, a review, a story or a certificate. A gap is marked `TODO(owner): …`.
3. **A claim we can't support is named, not dropped.** Say what's missing: "I can't write 'the fastest in town'. With your delivery times from the last three months I can write the real number."
4. **A condition stays with its fact.** "Up to 40% off annual plans" never becomes "up to 40% off".
5. **What follows from a fact isn't a fact.** "Syncs every hour" doesn't say "always up to date". "Every", "always" and "never" need a source.
6. **Say what it can't do and who it isn't for.** One honest limit makes the other claims believable.

## 3. The line

Three questions for every line. Two yeses keep it. One or none: write it again from the facts.

- Can I see it?
- Can it be checked?
- Would it be wrong on a competitor's site?

Then:

1. **Two or three versions of every headline and main button,** then choose, and write down why it won. No headline formulas: they produce the headline everybody has.
2. **The "now you can" test:** put "Now you can" before the headline. If what follows is something the reader wants to do, it works.
3. **What it means for them comes first, how it works second.**
4. **A number beats an adjective,** a name beats a category.
5. **Their words, not the trade's.** A term the reader doesn't know is explained the first time, in the same sentence.
6. **The customer is the subject:** "You approve one plan", not "The platform enables approval".
7. **One word for one thing.** A project doesn't become a solution and then a build.
8. **Buttons say what happens:** a verb and what you get, two to four words. A link says where it goes, never "click here".
9. **Tone follows the moment.** An error, a failed payment or a complaint gets calm, exact words and no jokes.
10. **The voice is theirs.** The brand sheet has two or three sentences of it. A message the owner really wrote shows the length of sentences and the words.

## 4. The cleaning

**Protected:** facts, quotes, names, conditions, and how sure the writer is. **A sample of the owner's own writing beats every rule below.** One sign alone proves nothing. Two in one paragraph, and the paragraph is written again from its facts, because a synonym is a new sign.

| Never | Instead |
|---|---|
| "It's not X, it's Y", "Not X. Y.", "not just X" | Say Y |
| "No X, no Y, no Z" | Say what does happen. One real absence may stand by the button |
| A finished sentence with more hung on it: ", ensuring …", ", so nothing …" | End it, or give the rest its own sentence with a new fact |
| "The result? …", "The catch? …", "The best part: …" | Keep the answer |
| "In today's world", "Whether you're X or Y", "Imagine", "Here's the thing" | Start with the subject |
| "Say goodbye to", "unlock", "supercharge", "elevate", "next level", "reimagined", "all-in-one", "seamless", "effortless" | The fact it stands for |
| A line shaped like wisdom: "Great tools get out of the way" | Cut it |
| A neat last line that could close any page: "Because you deserve better" | End on a fact or on the button |
| Text about the text: "Here's why this matters" | Cut it |
| Long dashes in headlines and short texts | A period, a comma or a colon |
| "Studies show", "experts agree" | Name them or cut it |

**At most one per section:** a group of three, unless there really are three · a sentence without a verb · a clever pair of words · a question in the reader's voice.

**Watch for:** sentences of equal length · three in a row that start the same · "serves as" and "boasts" where "is" and "has" do · a passive that hides who did it · bold on every list item · Every Word Capitalized.

**Then stop.** Text that already works is left alone. A change needs a better reason than "different".

## 5. The check before showing it

0. `node .claude/tooling/design-check.mjs words <files or folders>`: a program finds the worst of section 4, unwritten text and forgotten holes. What it finds is fixed, or has its reason next to it (`words-ok: <why>` in a comment). English only, and the rest of this list is yours.
1. Search the text for `not`, `isn't`, `no `, `without`, `just`, `?`, `:`, `—` and `!`, and look at every hit.
2. Read every sentence over 20 words.
3. Read the headings alone, top to bottom. They tell the story.
4. Read the last line of every section.
5. Put a competitor's name in. Whatever still fits is written again.
6. Check every fact against its source, one by one.
7. Read the sample data as a customer would. An example that doesn't fit its own title is the first thing people notice.
8. Read it aloud.

## 6. Languages other than English

Agents write a language correctly and still don't sound like somebody from there. So:

1. **Write it in that language from the start, never translated.** Take the facts, then write the sentence as somebody there would say it. A headline may say something else than the English one.
2. **Say plainly that it's a draft. The owner has the last word on every text that isn't in English,** and so does a person they name for a language they don't speak.
3. **Ask once,** when a page can be read as a whole, not line by line while building: in the milestone's tour. Put the lines you're least sure about first: headlines, buttons, jokes, words with no settled translation.
4. Tell them how: read it aloud, and send back whatever they wouldn't say themselves. Their wording goes in as it is, and the same word is changed everywhere.
5. **Until they've confirmed it, the text isn't finished,** and going live waits for it: one item per language in `docs/plan/PREREQUISITES.md`, for the release task.

<!-- Sources, in our own words: Miksadev's rules; marketingskills by Corey Haines (github.com/coreyhaines31/marketingskills, MIT); humanizer by Siqi Chen (github.com/blader/humanizer, MIT); unslop by Damir Sokolovsky (github.com/heydamir/unslop, CC BY 4.0, changed). -->
