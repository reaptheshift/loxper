# When there's no design: from a conversation to a look

The look comes from the answers, never from habit. For anything people look at, when there's no design to follow. A brand that exists (a logo, colors, characters) stays: the questions are still asked, and the brand sheet writes down what's there and fills only the holes.

**The owner** is the person using Loxper. **The audience** is who it's for: the owner's customers or, when the owner builds for a client, that client's customers.

| | Step | When | What comes out |
|---|---|---|---|
| 1 | **Briefing** | `/plan-project`, after round 2 | What we're building, for whom and why |
| 2 | **Personality,** read from it | Right after | Twelve scales, each with its reason |
| 3 | **Brand sheet** | With the plan | The owner's yes, together with the plan |
| 4 | **First screens:** two or three real ones | The end of M01 | The owner's yes. From here on they are the design |

**An app in a browser takes only steps 1 and 2 from here.** Then the owner sees every screen in Studio (`studio.md`), and that replaces the brand sheet and the first screens.

## 1. The briefing

A conversation, not a form. What the intake and the rounds already said isn't asked again.

| Part | What we need to know |
|---|---|
| **Who is this?** | What they do, what they value, how they talk, where they stand in the market. Who decides. What's special about the trade |
| **What do they want?** | The goal, and how they'll know it worked. Limits: an existing brand, budget, rules |
| **Who are their customers?** | Who they are, what they need, what worries them. How they solve it today |
| **Who's the competition?** | The main ones, what they do well, where they're weak |

Then the questions in `brand-questions.md`: six to eight for a website, chosen by what isn't known yet. **An internal tool or an app** needs fewer, and others: `app-design` skill, `references/start.md`. After them comes the map of screens (`map.md` there), before the brand sheet.

**The audience decides.** Color, type, pictures and tone follow who it's for. The owner's own taste comes second: when the two disagree, say so and recommend. Never design from a stereotype, such as "women like pastels": ask who the real customers are.

## 2. The personality

Each scale goes from 0 to 100, and 50 is neutral. The owner is never asked to place themselves on one.

| 0 | 100 | Toward 0 | Toward 100 |
|---|---|---|---|
| Minimalistic | Expressive | Few elements, one or two colors, lots of space | Rich color, decoration, varied layouts |
| Serious | Playful | Straight shapes, plain words | Unusual shapes, illustrations, humor, livelier motion |
| Professional | Casual | Precise text, arranged photos | Spoken language, photos from everyday work |
| Corporate | Human | "The company", facts, structure | Faces, names, "we" and "I" |
| Calm | Energetic | Soft colors, slow motion, space | Strong colors, high contrast, faster motion |
| Premium | Accessible | One thing at a time, large pictures, few words | Prices and offers in view, more on each screen |
| Classic | Modern | Serif headings, symmetry | Sans or display headings, asymmetry |
| Safe | Bold | A familiar first screen, little accent | A daring first screen, whole sections in color |
| Simple | Experimental | Layouts people know | One surprising way to move or browse |
| Elegant | Raw | Thin lines, fine type, polished photos | Heavy type, texture, unpolished photos |
| Friendly | Authoritative | Warm words, softer corners | Proof, numbers, credentials up front |
| Subtle | Attention-grabbing | Smaller type, quiet accents | Very large type, one loud moment |

1. Place all twelve, each with the owner's words that led there: *Premium 20: "we take four clients a year"*. One without a reason is marked as a guess.
2. **The two or three furthest from neutral lead the look.** Those near 50 decide nothing. Everything near neutral means we asked too little: ask two more questions.
3. Check it against the audience. A playful brand whose customers come worried needs a calmer page than the owner imagines.
4. Two that pull apart, such as Subtle and Bold, aren't a mistake. Say where each shows: quiet pages, one daring first screen.

## 3. The brand sheet

One page the owner opens in a browser: copy `brand-sheet.html` (next to this file) to `docs/design/brand-sheet.html` and fill it in. It holds:

- **The direction in five lines:**
  - **Product:** what it does, for whom.
  - **Character:** two or three concrete words. "Clean", "modern", "minimal", "sleek" and "premium" don't count: they fit everything.
  - **World:** the place or material it belongs to. Color, pictures and texture come from it.
  - **Moments:** the one or two places that get the most craft.
  - **Signature:** one small detail only this product would have. In an app it's the idea of the look they chose on `docs/design/taste-ideas.html` (`app-design` → `taste.md`, 7), and this whole sheet follows that look.
- The twelve scales, with the reasons, guesses marked.
- The logo they have. With no logo, the name set in the heading font: a drawn logo is a separate job.
- The colors in their 60-30-10 proportion, with the contrast of each text pair.
- Headings and body text in the project's own words.
- Buttons with their hover, corners, icons.
- What pictures look like here.
- How it moves: the one movement that belongs to this brand.
- How it talks: two or three real sentences, and one it would never say.

Take screenshots on a phone and a desktop width and look at them. Then the judge does (`judge.md`): a fresh subagent that doesn't know how it was made. What scores under 4 is changed before the owner sees it. Then ask **one question: is this you?** What they correct changes the scales first, then the look that follows from them.

**With their yes the sheet becomes a rule:** write its values to `docs/design/style.json` and run `confirm` (`style.md`, 1). From then on every agent has it, and every screen is checked against it.

## 4. The first screens

1. The first screen and one or two parts of a different kind, in real words, on a phone and on a desktop. For an app: the main screen, one form, one empty state.
2. They're the last design task of M01. **The run stops there for the owner's yes** (the plan says `**Look:** approve after M01`), whatever was chosen about manual QA.
3. Ask what feels right and what doesn't. "I don't like it" is an answer: ask which part, then change the shared values (colors, type, space), not that one section.
4. After the yes, screenshots go to `docs/design/screens/`, and what they changed goes into `docs/design/style.json`, with `confirm` again (`style.md`). The rest follows them, and nothing about the look is asked again.
