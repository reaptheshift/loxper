# Notes: how Loxper writes text (draft to review)

The second half of task 9 in `tasks.md`, next to `design-principles.md`. **Built into the packs on 2026-12-24** (`copywriting`, `marketing`): change the rules there, this stays as the record of where each came from. Not shipped.

For every text people read on a website or in an app. When the owner brings finished texts, those are the texts: only section 5 applies, and only when they ask for it.

Where each line comes from:

- **No mark:** the owner agreed to it (2026-12-24), or Loxper already had it.
- **[C]:** from [marketingskills](https://github.com/coreyhaines31/marketingskills) by Corey Haines (MIT), in our own words.
- **[H]:** from [humanizer](https://github.com/blader/humanizer) by Siqi Chen (MIT), in our own words.
- **[D]:** from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0), in our own words.
- **[?]:** a suggestion to correct. All of the Serbian rules are.

We install none of the three. If any of their text ships, the credit, the license and a note about our changes ship with it.

# 1. Two steps, never one

| | Step | Question it answers |
|---|---|---|
| 1 | **Write** from the briefing (sections 2–4) | Is this true, about this business, and useful to this visitor? |
| 2 | **Clean** (section 5) | Would anybody think a machine wrote it? |

The second step changes how a sentence sounds, never what it says. After it, compare the two versions: every fact, number, name, condition and quote is still there **[H]**.

# 2. Facts first

1. **Collect before writing.** Facts come from `docs/discovery/` and from what the owner sent. There is no second file for "marketing context".
2. **Never invent** a number, a customer, a review, a story or a certificate. A gap is marked `TODO(owner): …`.
3. **A claim we can't support is named, not dropped** **[C]**. Say what's missing and what would unlock it: "I can't write 'the fastest in town'. With your delivery times from the last three months I can write the real number."
4. **A condition stays with its fact** **[C]**. "Up to 40% off annual plans" never becomes "up to 40% off".
5. **What follows from a fact isn't a fact** **[C]**. "Syncs every hour" doesn't say "always up to date". "Every", "always" and "never" need a source.
6. **Only real deadlines and limits.** No invented urgency, no countdown that starts over.
7. **Say what it can't do and who it isn't for** **[C]**. One honest limit makes the other claims believable.

# 3. The page

1. **One page, one reader, one action.** The same action is repeated down a landing page, with the same words on the button.
2. **The order follows the reader's questions** (`design-principles.md`, 2.3). Write the list of questions first. Each section answers one.
3. **One idea per section** **[C]**. The heading says the idea, and the first sentence adds to it. It never repeats it **[H]**.
4. **Proof stands next to the claim it proves** **[C]**. No proof, no proof section.
5. **Lengths differ.** The section with most to say is the longest. Equal sections with equal bullets look generated **[C]**.
6. **The hero goes from where they are to where they'd like to be, and shows the way** **[C]**: what bothers them, what's better, the button.
7. **No small label above the main headline.** The line under it says what the thing is and who it's for.
8. **Use the ten questions** (`design-principles.md`, Part 5):

   | Question | What it gives the text |
   |---|---|
   | 1. A real message | The voice: length of sentences, *ti* or *vi*, their words |
   | 3. Before and after | The worry the hero starts from, and the relief it ends with |
   | 4. The price | The doubt the FAQ has to answer |
   | 5. What a happy customer says | The headline, often almost word for word |
   | 6. What they'd never do | The difference |
   | 9. The one thing people remember | The idea the whole page repeats |

# 4. The line

**Three questions for every line [C].** Two yeses keep it. One or none: write it again from the facts.

1. Can I see it?
2. Can it be checked?
3. Would it be wrong on a competitor's site?

Then:

1. **Two or three versions of every headline and button** **[C]**, then choose. Write down why the chosen one won. No headline formulas: they produce the headline everybody has.
2. **The "now you can" test** **[C]:** put "Now you can" before the headline. If what follows is something the reader wants to do, it works.
3. **What it means for them comes first, how it works second** **[C]**.
4. **A number beats an adjective,** a name beats a category.
5. **Their words, not the trade's.** A term the reader doesn't know is explained the first time, in the same sentence.
6. **The customer is the subject:** "You approve one plan", not "The platform enables approval".
7. **One word for one thing** **[C]**. A project doesn't become a solution and then a build.
8. **Buttons say what happens:** a verb and what you get, two to four words. A link says where it goes, never "click here".
9. **Tone follows the moment** **[C]**. An error, a failed payment or a complaint gets calm, exact words and no jokes.

**Interface words [D]:** no exclamation marks and no greeting as a page title. Labels are as short as they can be and stay clear. Headlines, buttons and labels have no period, unless the headline is two sentences. A change says compared to what. Sample data looks real.

# 5. The cleaning

**What's protected [H]:** facts, quotes, names, conditions, and how sure the writer is. **A sample of the owner's own writing beats every rule below.** One sign alone proves nothing; two in one paragraph and the paragraph is written again from its facts, because a synonym is a new sign **[C]**.

**Never:**

| Sign | Instead |
|---|---|
| "It's not X, it's Y", "Not X. Y.", "not just X" | Say Y |
| "No X, no Y, no Z" | Say what does happen. One real absence may stand by the button |
| A finished sentence with more hung on it: ", ensuring …", ", so nothing …" | End it, or give the rest its own sentence with a new fact |
| "The result? …", "The catch? …" | Keep the answer |
| "The best part: …" | A normal sentence |
| "In today's world", "Whether you're X or Y", "Imagine", "Here's the thing" | Start with the subject |
| "Say goodbye to", "unlock", "supercharge", "next level", "reimagined", "all-in-one", "seamless", "effortless" | The fact it stands for |
| A line shaped like wisdom: "Great tools get out of the way" | Cut it |
| A neat last line that could close any page: "Because you deserve better" | End on a fact or on the button |
| Text about the text: "Here's why this matters" | Cut it |
| Long dashes in headlines and short texts | A period, a comma or a colon |
| "Studies show", "experts agree" | Name them or cut it |

**At most one per section:** a group of three, unless there really are three · a sentence without a verb · a clever pair of words · a question in the reader's voice.

**Watch for:** sentences of equal length · three in a row that start the same · "serves as" and "boasts" where "is" and "has" do · a passive that hides who did it · bold on every list item · Every Word Capitalized · a hyphenated pair in every line.

**Then stop.** Text that already works is left alone **[H]**. A change needs a better reason than "different" **[C]**.

## The check before showing it

1. Search the text for `not`, `isn't`, `no `, `without`, `just`, `?`, `:`, `—` and `!`, and look at every hit.
2. Read every sentence over 20 words.
3. Read the headings alone, top to bottom. They tell the story.
4. Read the last line of every section.
5. Put a competitor's name in. Whatever still fits is written again.
6. Check every fact against its source, one by one.
7. Read it aloud.
8. **Read the sample data as a customer would.** An example that doesn't fit its own title is the first thing people notice.

# 6. Languages other than English

The owner's rule (2026-12-24), from Loxper's own Serbian page:

1. Write it as well as you can, in that language from the start, and say plainly that it's a draft.
2. **The person has the last word on every text that isn't in English.** Expect corrections: the text is often right and still doesn't sound like somebody from there.
3. Ask for it once, when the page can be read as a whole, not line by line while building. Put the lines you're least sure about first: headlines, buttons, jokes, and words with no settled translation.
4. Tell them how: read it aloud, and send back whatever they wouldn't say themselves. Their wording goes in as it is, and the same word is changed everywhere.
5. Until they've confirmed it, the text isn't finished, and going live waits for it.

## Serbian [?]

**Written in Serbian from the start, never translated.** Translate the facts, then write the sentence as somebody here would say it. A headline may say something else than the English one: "Another asks for proof" became "Drugi mu ne veruje na reč". Test: cover the English text and read only the Serbian aloud. The English rules hold too, and these come on top:

1. ***Ti* or *vi*, decided once** from the audience (question 1 shows it) and kept everywhere: buttons, errors, emails. *Vi* is small inside a sentence on a website, and *Vi* only in a letter to one person.
2. **Nothing guesses the reader's gender.** "Poruka je poslata", not "Poslao si poruku". "Javi se kad ti odgovara", not "kad budeš spreman".
3. **Verbs, not nouns made from verbs.** "Pravimo sajtove", not "Vršimo izradu sajtova". "Zakaži", not "Izvrši zakazivanje".
4. **Only the first word of a heading has a capital letter.** "Kako radimo", not "Kako Radimo".
5. „Navodnici" stand low, then high. All of č ć š ž đ are there. Numbers: 1.500,00 RSD. Dates: 24. 12. 2026.
6. **Word order carries the weight,** so the new thing goes last. English order copied word by word is how a translation sounds.
7. **Pronouns mostly go.** "Šaljemo ponudu za dva dana", not "Mi vam šaljemo našu ponudu".
8. **English words only where people here say them:** *sajt*, *link*, *mejl* are fine. "Kontaktirajte naš support tim" isn't.
9. **A noun after a number has its right form:** 1 sajt, 2 sajta, 5 sajtova. In an app this is code, not a guess.

**Never:** "vaš pouzdan partner" · "vrhunski kvalitet" · "individualni pristup" · "širok spektar usluga" · "u današnjem ubrzanom svetu" · "nije samo X, već i Y" · "inovativna rešenja" · "podignite na viši nivo" · "tu smo za vas" · "sve na jednom mestu" · "Dobro došli na naš sajt" · "Saznajte više" as the only words on a button.

# 7. Where the three guides disagreed, and what holds

| About | We do |
|---|---|
| A label above the main headline | None. The line below says what it is |
| Headline formulas | None. The tests stay |
| Customer logos under the hero | Only when they're real, and where the story needs them |
| Urgency | Only real deadlines and limits |
| Borders on cards | None (`design-principles.md`, 8.3) |
| Text on one side, picture on the other | Never as the finished hero (11.3) |
| One accent color | Dashboards: one. Websites: 60-30-10 |

Their sales figures ("+81% conversions" from clearer text) aren't quoted anywhere: we couldn't check them.

# 8. What this changes in Loxper

| Where | What |
|---|---|
| `packs/website/…/website-planning/` and the check before going live | Text that isn't in English waits for the owner's yes (section 6) |
| New skill in `packs/core/…/skills/`: `copywriting` | Sections 1–5, for websites and apps. English and Serbian in two `references/` files, so a project loads only its language |
| `packs/website/…/skills/site-content/SKILL.md`, § Writing | Points to it. Its rules already agree |
| `packs/core/…/skills/design-quality/SKILL.md` | Its lines about text move there |
| `packs/lang-sr/` | Stays about how the agents talk to the owner. The site's Serbian is in the new skill |
| The verifiers | Check 1 of section 5 can be done by a script, the rest by reading |

# 9. The test

Tried on a landing page for Loxper itself (2026-12-24), in English and Serbian. The owner liked where it went, and the page was removed after the test. What it showed is in the rules above.
