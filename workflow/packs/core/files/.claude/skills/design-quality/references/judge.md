# The judge: ten questions before the owner looks

A script finds a wrong color. It doesn't see that a screen is dull, crowded or could belong to anybody. Somebody has to look, and never the one who drew it.

**When:** the screens in Studio (`studio.md`), or the brand sheet and the first screens, before the owner sees them, and at the end of a milestone **only the screens the owner hasn't seen.** A screen with the owner's yes isn't judged again.
**Who:** in planning, a fresh subagent that gets this file, `docs/design/style.json` when it exists, the pages or their pictures, and nothing about how they were made. At the end of a milestone, the milestone verifier.

## How

1. Take the screenshots first: a phone and a computer, light and dark if there is a dark version, and also the loading, empty and failed state of one screen. Put two or three screens next to each other.
2. Give each question 1 to 5, **with the picture it was seen on**. No score without a picture. In doubt, the lower one.
3. **Anything under 4 goes back,** with what's wrong and where, not with a solution. For Studio's screens once; elsewhere three rounds at most. Then the owner gets it with what's left, said plainly.

| # | Question | 5 | 1 |
|---|---|---|---|
| 1 | **Is it only theirs?** Swap the name for another product's. Does it still fit? | It can't belong to anybody else | A template |
| 2 | **Signs of a generated design** (`signs.md`) | None | Three or more on one screen |
| 3 | **Do the screens belong together?** | One hand drew them all | Each has its own buttons, spaces and tone |
| 4 | **Does it say what to do next?** Half-closed eyes, three seconds | One thing stands out, and it's the right one | Everything is equally loud, or nothing is |
| 5 | **Letters** | One clear scale, every letter of the language drawn right | Sizes by feel, missing letters |
| 6 | **Space** | Close things belong together, and it can breathe | Even gaps everywhere, holes, crowding |
| 7 | **The states** | Loading, empty and failed are drawn with the same care, and nothing jumps | Only the full screen was drawn |
| 8 | **Can everybody use it?** | Contrast 4.5 to 1, 44 px to press, the keyboard, a visible focus | Any of them fails |
| 9 | **The phone and the dark** | As good as the large, light one | Squeezed, or forgotten |
| 10 | **The words** (`copywriting`) | Said the way their customers talk | "Seamless", "Submit", "Something went wrong" |

**When the app has a website of its own, it's judged apart,** with a score of its own for each question it touches, never averaged with the app's screens. Three more questions, and under 4 on any of them sends the page back:

| # | Question | 5 | 1 |
|---|---|---|---|
| 11 | **Would they show it to somebody?** Next to two sites the brief names or the owner would admire | It holds its own | It looks like the app's leftover |
| 12 | **The first screen:** what is it, who's it for, what do I do? Five seconds, by somebody who came by accident | All three, and a picture only this product could have | A slogan, two buttons, a picture of the app |
| 13 | **Is there a surprise on the way down?** | Every part has its own layout, and one is remembered tomorrow | Cards, rows and bands, one after another |

**And two for every app:**

| # | Question | 5 | 1 |
|---|---|---|---|
| 14 | **The sign,** at 16 px and in one color: what is it? Say the first word that comes to you, before you read the app's name | The word is right | "A shape" |
| 15 | **Is there more than the plan promises?** Go through the plan's Includes: what's on a screen and not in them, without a note? | Nothing | A whole feature nobody asked for |

Questions 2, 5 and 8 are measured, not felt: count the signs, read the sizes from the page, work out the contrast.

## What comes back

```
JUDGE <screens | website | brand sheet | first screens | M02> | round <n> | lowest: <score, question>
1 | 4 | <one line> | <picture>
…
BACK: <none | the questions under 4, each with where and what>
```

A score under 4 at the end of a milestone is **Major** for questions 3, 7 and 8, and Minor for the others: written in the report, with its picture, and it doesn't stop the milestone.
