# Notes: Loxper's design principles (draft to review)

Working notes for task 9 in `tasks.md`, from the owner's dictations and design course on 2026-12-24. **Built into the packs on 2026-12-24** (`design-quality`, `app-design`, `site-design`, `site-components`, `site-motion`): change the rules there, this stays as the record of where each came from. Not shipped.

**This is the guide for a project without a design.** It needs no Figma and no other design tool. When there is a design, that design is the answer: the briefing still covers the business, and the brand personality, the brand sheet and every choice of look below are skipped.

Where each line comes from:

- **No mark:** the owner's rule, from the dictations or the course, tidied up, or a suggestion they said yes to.
- **[D]:** an idea from [unslop](https://github.com/heydamir/unslop) by Damir Sokolovsky (CC BY 4.0), in our own words. We don't install it; we take ideas from it. If any of his text ships, the credit, the link, the license and a note about our changes ship with it.
- **[U]:** a rule we wrote from a known law of perception or behavior, found through [Laws of UX](https://lawsofux.com/) by Jon Yablonski (the owner's pick, 2026-12-24). His texts and pictures are CC BY-NC-ND 4.0: **never copy, translate or reword them into a pack.** The laws are public research, so we name the law and write our own rule.
- **[?]:** a suggestion that fills a gap. Not decided until the owner says yes.

How text is written has its own draft: `copy-principles.md`. Both were tried on a landing page for Loxper itself (2026-12-24). The owner liked where it went, and the page was removed after the test. For websites this guide is enough to build from.

**The owner** is the person using Loxper. **The audience** is who the site is for: the owner's customers or, when the owner builds for a client, that client's customers.

# Part 1. The principles

## 1. Before any design: who is this?

**A brand that already exists stays [?].** A logo, colors, characters or a look people know: the questions are still asked, but the brand sheet writes down what's there and fills only the holes.

The look comes from the answers, never from habit. Four steps, in this order:

| | Step | What comes out |
|---|---|---|
| 1 | **Briefing:** a real conversation about the business, its customers and its competition (Part 5) | What we're building, for whom and why |
| 2 | **Brand personality:** read from that conversation, never asked for directly (Part 5) | Twelve scales, each with its reason |
| 3 | **Brand sheet:** one page that shows the brand before the website exists | The owner's yes, or what to change |
| 4 | **First sections:** two or three real ones | The owner's yes. From here on they are the design |

1. **The audience decides.** Color, type, pictures and tone follow who the site is for: their age, culture, situation and what they expect. The owner's own taste comes second. When the two disagree, say so and recommend.
2. **Never design from a stereotype,** such as "women like pastels". Ask who the real customers are.
3. **No abstract questions.** People can't say whether their brand is "expressive or minimalistic". Ask about their work, their customers and real situations, then draw the conclusion yourself.
4. Write the direction in five lines, at the top of the brand sheet **[D]**:
   - **Product:** what it does, for whom.
   - **Character:** two or three concrete words. "Clean", "modern", "minimal", "sleek" and "premium" don't count: they fit everything.
   - **World:** the place or material the product belongs to. Color, pictures and texture come from it.
   - **Moments:** the one or two places that get the richest color and craft.
   - **Signature:** one small detail only this product would have.
5. Everything then matches that direction: type, corners, icons, pictures, motion. One style, not a mix.
6. The last test: swap the product's name for another one. If the page still fits, it isn't designed yet **[D]**.

### The brand sheet

One HTML page the owner opens in a browser. It holds **[?]**:

- What we understood: the five lines, and who the audience is.
- The brand personality, drawn as the twelve scales.
- The logo they have. With no logo, the name set in the heading font. A drawn logo is a separate job.
- The colors in their 60-30-10 proportion, with the contrast of each text pair.
- Headings and body text in the site's own words, not lorem ipsum.
- Buttons with their hover, corners, the icon pack.
- What pictures look like here, with two or three examples.
- How the brand talks: two or three real sentences, and one it would never say.

The owner answers one question: is this you? What they correct changes the scales first, then the look that follows from them.

### The first sections

1. The hero and one or two sections of a different kind, in real words, on a phone and on a desktop.
2. Show them and ask what feels right and what doesn't. "I don't like it" is an answer: ask which part, then change the shared values (colors, type, spacing), not that one section.
3. After the yes, the other pages follow them and nothing about the look is asked again.
4. **When** (the owner, 2026-12-24): the brand sheet is approved during planning, together with the plan. The first sections are the first design task, right after setup. `/autopilot` starts on the rest only after the yes.

## 2. Pages and sections tell a story

1. The sitemap comes first: which pages, why each exists, what each one has to achieve.
2. Each page is a conversation with a person who doesn't know you. Say who you are and what you offer before asking for anything.
3. Every section has a reason to be there and a reason for its place. Write the flow down before building: what the visitor knows now, what they ask next, which section answers it.
4. Example for a home page: what we offer → the exact offer → testimonials → work → … → the call. The order follows the story, not a template.
5. Not every section needs its own layout, but the page can't be one layout repeated.
6. Every site informs, sells, entertains, or mixes them. Decide which before the sitemap.
7. A landing page is different: one goal, one action repeated, usually longer, often without a menu.
8. Structure before look: first the sitemap, then each page as plain gray blocks, for desktop and phone. Fonts and colors come after.
9. Build from small to large: elements → components → sections → pages. A component is used in several places, and some sections (the call to action, the footer) repeat across pages.

## 3. Spacing

1. Everything divides by 4: margins, padding, gaps, heights of controls, container widths.
2. Font sizes and line heights follow section 6, not this grid **[?]**.
3. The stronger the connection, the closer two things stand. Less space inside a group than between groups.
4. The same things get the same size: rows in a list, cards in a row **[D]**.
5. Start with plenty of space, then reduce. Space leads attention, and a lot of it feels expensive.
6. One spacing scale for the whole site. Good models: IBM Carbon for websites, Atlassian for apps.
7. **The eye beats the ruler.** Text carries empty space above its letters, so 18 px above a heading can look equal to 24 px beside it. A circle needs to be slightly larger than a square to look the same size.

Defaults on a desktop:

| Where | Space |
|---|---|
| Section, above and below | 112 px, smaller on phones (64 px **[?]**) |
| Text to the picture next to it | 80 px |
| Card padding | 32 px |
| Between components | 24 px |
| Inside a component | 16 px |

## 4. Containers (websites)

A design brings its own widths. **Without one, there is one default: 1312 px,** which is a 1440 px page with 64 px on each side. Every section uses it, so all the edges line up from the header to the footer.

Two narrower ones for content that would be too wide in it. Suggested values **[?]**:

| | Width | For |
|---|---|---|
| **Large, the default** | 1312 px | Everything, unless there's a reason |
| Medium | 960 px | Text with a picture, testimonials |
| Small | 672 px | Reading, forms, FAQ |

1. Content sits on 12 columns: pictures take 6, 4 or 3, a button 2.
2. Backgrounds and pictures may run edge to edge; the content still sits in one of the three.
3. On phones the sides are 16–24 px **[?]**.

## 5. Color

1. **60-30-10.** 60% is the leading color, usually one. 30% is secondary and can be two colors. 10% is accent and can be up to three or four, when the site is complex enough to need them.
2. It's a proportion to judge by eye, not to measure.
3. Three colors is not a must; the leading color always is.
4. **Contrast first.** Check every text and background pair: 4.5:1 for text, 3:1 for large text (WCAG AA), everywhere. For long text aim for 7:1 (AAA). Fix a weak pair by changing how light or dark a color is, not the color itself.
5. **Text isn't all one color.** What must be read now is the darkest. What can wait is grayer, and still passes contrast. Three steps are enough: main, secondary, muted **[D]**.
6. On a colored background, softer text is a shade of that background's color, never plain gray **[?]**.
7. **Gradients: no,** unless the owner asks or the direction needs one. Then only from the site's own colors, in one or two places. Never the purple one.
8. **How many:** three to five colors, six at most. The upper limits in 5.1 don't all apply at once.
9. **What colors do:** strong ones bring energy, soft ones calm. Light opens a page up, dark closes it in and feels serious. A good palette mixes light with dark and warm with cold.
10. **A color harmony is only a start.** Never use it raw: change how strong and how light each color is until they work together.
11. No two strong colors that vibrate against each other, such as pure red on pure blue.
12. **Colors inside pictures don't count [?]**, as long as they stay there. A mascot can be red on a page without red.
13. **Colors mean different things in different cultures.** White is for weddings in the West and for mourning in China and Japan. Check it for the audience (1.1).

### Tokens

1. Two layers. **Primitives** name the color (`blue-100`, `blue-200`), **semantic** tokens name the job (`page`, `surface`, `text`, `accent`).
2. Components use only semantic tokens.
3. As few primitives as possible: a shade nobody uses isn't added.
4. Neutrals are welcome. Every app has system colors: red for errors, green for success, yellow for warnings.
5. Light and dark only when the owner wants both. The semantic names stay; only which primitive they point to changes.

## 6. Type

1. **Not the default fonts.** Choose from a wide list by character (Part 4).
2. **Body text is always sans serif.** Readability comes first. Headings may be serif, sans or display.
3. **Display fonts only for headings, and only big.** If the hero uses one, the words are big, well broken into lines and well placed.
4. **One style per heading level,** H1 to H6, the same on every page. H1 to H3 do most of the work, H4 sometimes, H5 and H6 rarely.
5. **Body sizes:** large 18, medium 16, small 14, micro 12.
   - Anything meant to be read is 16, above all on phones.
   - Buttons in all caps and the navigation button may be 14 on phones too, at least 44 px high. Menu links on a phone are 16 or more, because they're tapped.
   - 14 is for secondary things, depending on how large the font looks. 12 is for tiny labels only.
   - Form fields are always 16, or iPhones zoom in **[?]**.
6. **Few weights:** normal and bold. Another only with a reason.
7. **Italics:** never in headings. Rarely in text; quotes are a good use.
8. **Navigation:** links are 14, all caps or not. It doesn't need to attract attention: people know what a menu is.
9. All caps is a choice for the whole style, in navigation and buttons only. Not for small labels above headings **[?]**.
10. **Two typefaces per site at most, one is often enough.** Look at how a typeface is used on real sites before choosing it (fontsinuse.com, typewolf.com).
11. **Heading sizes come from a scale,** 1.25 or 1.333, starting at 16 px. A section heading on a desktop is around 48 px. Fonts differ in size at the same number: compare the height of the capital letters with a common sans at 48 px, and go up or down the scale until they match **[?]**.
12. **Line height:** 130–150% for body text, 110–120% for headings. It differs from font to font, so look at it. Very large display type goes down to 90–100% **[?]**.
13. **Letter spacing:** only big headings get tighter, down to −5%. Body text stays as it is, or within 1–2%.
14. **Line length:** 45–75 characters, about 9–12 words.
15. **Alignment:** left by default. Centered for headings and short text, four or five lines at most. Right only as an accent. **Never justified:** it leaves uneven holes between words.
16. **Line endings:** the uneven edge stays calm, and no single word is left alone on the last line. Fix it by changing the words.
17. Short paragraphs, one idea each.
18. One word of a headline may have another color. It may not be in italics (6.7).
19. A real italic from the font, never one slanted by the browser.
20. Script fonts only in small doses, as decoration.
21. **Code [?]:** a command or two is set in the body font. A site full of code gets a monospace font as the third typeface, for code only.

## 7. Buttons

1. Buttons lead people through the site, so they're designed as part of the look, not taken from a kit.
2. Text: 16 with a capital first letter, 14 in all caps. The button in the navigation is 14 and a bit smaller than the others.
3. **Hover, the default:** the color goes darker, with a short transition. A dark button goes lighter **[?]**.
4. When the site's character allows it, one more personal hover, invented for this site and used on every main button.
5. **The second button is filled too, only quieter:** a softer color, not an outline.
6. Hover, focus, pressed and disabled all exist. Touch has no hover, so pressed answers there (already a rule in the website template).

## 8. Shape and style

1. Corners follow the style. **Rounded isn't the default.** An elegant site with serif headings usually wants straight or barely rounded corners.
2. Nested corners: the inner radius is the outer one minus the padding between them **[D]**.
3. **No borders on cards and sections.** Separate with space and background. The exception: the card has the same color as the background and can't be told apart. Then one barely visible line.
4. Form fields and tables may have borders **[?]**.
5. **No dividers by default.** A thin line needs a job: separating the rows of a list, leading the eye from left to right, or an elegant, line-based style. A divider goes *between* items: never above the first or below the last. An FAQ has none at its top and bottom.

Starting points for matching a style **[?]**, to correct:

| Style | Headings | Corners | Lines | Icons |
|---|---|---|---|---|
| Elegant, editorial | Serif | 0–4 | Allowed, thin | Thin line |
| Friendly, warm | Rounded or soft sans | 12–20 | None | Rounded line or filled |
| Technical, exact | Grotesk | 4–8 | Few | Even 1.5 line |
| Loud, bold | Display, very large | 0 or full, never between | None | Heavy or none |

## 9. Icons

1. One icon pack for the whole project.
2. The pack matches the style: line weight, corners, filled or not.
3. One size and one line weight per use **[D]**. No emoji as icons **[D]**.
4. SVG files. Not Google's Material Icons: everybody has them.

## 10. Pictures, decoration, backgrounds

1. Pictures, patterns and backgrounds use the site's colors and its mood. One that doesn't match is changed, recolored or left out.
2. Not always a plain rectangle: a shape that belongs to the style (a rhomboid, an arch, a cut corner), pictures stacked or overlapping, a loose group.
3. One treatment for the whole site, not a new shape in every section **[?]**.
4. You can say in one sentence what a picture shows and why it's here **[D]**.
5. No text, buttons or logos baked into pictures **[D]**.
6. A generated picture: show the prompt and the price first **[D]** (the website template already does).
7. Photos for things you can touch, illustrations for ideas and services you can't.
8. The owner's own photos before stock ones. Always sharp.
9. **A picture points at the content:** a face or an object looks toward the text, not off the page.

## 11. The hero

1. The most interesting layout on the site, decided from the owner's answers.
2. **Not text on the left and a picture on the right** by default.
3. Text left and picture right is fine as a gray sketch, never as the finished hero. Overlap something, change the shape, break the grid on purpose.
4. Pick from a list of layouts (Part 3), and say in one line why this one fits this brand and this audience.
5. **One or two buttons.** The headline already says who you are and what you offer, so a button here isn't too early. The section that asks for the call still comes last.
6. The hero makes people scroll: its shape narrows toward the bottom or something continues below the edge.

## 12. Motion

A site is never without motion, and motion is never invented page by page. Every movement belongs to one of three groups.

| Group | What's in it | How much |
|---|---|---|
| **1. Always** | What the recipes in `site-components` and `site-motion` already describe: the header that hides on the way down and returns on the way up, answers whose height opens and closes, buttons that react, sections that rise once, pages that fade into each other | All of it, on every site. Nobody decides, nobody asks |
| **2. The product, working** | Films of the real thing | Wherever the page talks about something people can see |
| **3. The site's own trait** **[?]** | One movement that belongs to this brand and no other. It comes from the brand sheet. Loxper: the robots speak, so every bubble pops up and its words arrive one by one | One idea, used everywhere it fits. Never three ideas |

**Showing the product**

1. **A film first.** Whenever a page shows part of an app, a game or a process, it's a video of it working.
2. If it can't be recorded, or doesn't exist yet: an animation in HTML and CSS.
3. A still picture only when neither is possible.

What makes a film work **[?]**:

- It shows one thing from start to finish, in 5 to 25 seconds, without sound, and starts again by itself.
- The text next to it says what to look at. A longer film gets chapters: buttons that show which part is on and jump to it.
- Phones get their own recording, closer in, when there's text in the picture.
- It loads when it comes near and plays only while it's seen. Until then, and for people who asked for less motion, its picture is there.
- One format is enough: MP4 (H.264). Aim for under 4 MB per film.

**The rules that keep it simple [?]**

- **Three times, one curve, one distance**, as tokens: 150 ms for a reaction, 350 ms for opening and closing, 600 ms for arriving, 24 px of rise. A new number needs a reason. The brand's own trait may move in its own way: pixel art moves in steps.
- **CSS moves, the script only says when.** It sets an attribute, and CSS does the rest. A library (GSAP) only when something has to follow the scroll or a path, which most sites don't need.
- **What loops** has a meaning **[D]**, stops when it's off the screen, and stops with one pause button for the whole page.
- **Nothing hides behind motion.** Without scripts, and with reduced motion, everything is there and readable.

**In practice:** the agent opens the recipe of every component it builds, on every page, a test page too. Then it runs that recipe's own test list. A component written from memory is how the first landing page got a menu that stayed behind and answers that jumped open.

## 13. Composition

1. **One focal point per screen.** The eye goes to what differs: in size, color, shape, position or the space around it. When everything is important, nothing is.
2. **Attract, intrigue, explain,** in that order. A video pulls more than a picture, a picture more than text.
3. **Hierarchy** comes from size, color, style and position. Headings heavier, body text lighter.
4. **Balance.** Symmetric is calm but can be dull. Asymmetric gives order and energy. Around a center suits things that belong together. Unbalanced on purpose is allowed.
5. **People scan a page like an F:** along the top, then down the left side. The important things sit there.
6. **Rhythm is consistency.** The same kind of thing looks the same on every page. Most design mistakes are broken consistency.
7. **Movement down the page:** wide and narrow sections take turns, so the eye is led on. Light and dark ones can too.
8. Give people a rest. Section after section of full content, with no direction, uses up their attention.

## 14. How people use it [U]

For websites and apps. Unlike the look, most of this holds when there's a design too: it's about behavior.

**Finding the way**

| Rule | Law |
|---|---|
| The menu, the logo that leads home, the cart, the search and the forms work as on every other site. Surprise people in the hero, not in the navigation | Jakob's law, mental model |
| Few choices at a time. When there are many, recommend one, or let people filter | Hick's law, choice overload |
| The most important menu items stand first and last, the least important in the middle | Serial position |
| Long content is cut into groups with a heading each. Seven isn't a limit to design by: a menu may have eight items if they're clear | Chunking, Miller's law |
| Nothing important looks like an ad or a banner: people skip those without noticing | Selective attention |

**Seeing what belongs together**

| Rule | Law |
|---|---|
| Group with space first, then with a shared background. A border is the last choice (8.3) | Proximity, common region |
| Things that do the same look the same, and things that do something else don't. A link never looks like plain text | Similarity |
| Steps of one process are visibly connected | Uniform connectedness |
| One thing per screen stands out, and never by color alone | Von Restorff |
| Remove whatever can go without losing meaning | Occam's razor, Prägnanz, cognitive load |

**Doing something**

| Rule | Law |
|---|---|
| Things to tap are large, apart from each other and easy to reach with a thumb | Fitts's law |
| Every action gets a visible answer within 0.4 seconds. Longer work shows that it's going on | Doherty threshold |
| Forms accept what people type (spaces in a phone number, any date format) and tidy it up themselves. An error says how to fix it | Postel's law |
| The hard part is ours: fill in what we know, support autofill, ask only for what's needed | Tesler's law, Parkinson's law |
| Nobody has to remember something from the previous screen: carry it over, mark what was already seen | Working memory |
| Several steps show how far along you are | Goal gradient, Zeigarnik |
| Help stands where it's needed. Nobody reads instructions first | Paradox of the active user |

**What stays with people**

| Rule | Law |
|---|---|
| The best moment and the last one get the most care: the message after a sent form, the order confirmation, the empty and the error pages | Peak-end rule |
| Most effort goes to the few pages and actions most people use | Pareto principle |
| A good look hides problems. So it's tested by doing the task, not by looking at the page | Aesthetic-usability effect |

**Left out on purpose [?]:** progress that isn't real and waiting added to look thorough. Both are known tricks based on these laws, and both mislead people.

## Web apps

Sections 3, 5, 6, 7, 8, 9 and 14 apply. The full talk about apps is still to come; this is the part the owner agreed to on 2026-12-24.

### Dashboards [D]

From unslop's guide for dashboards, in our words. His thin borders on cards became steps between surfaces (8.3).

**The screen**

1. **One main chart,** the biggest thing there: at least two thirds of the content's width, 280–360 px tall. It answers the question the person opens the page with.
2. The second block is a list or a table, never another chart of the same size.
3. Cards come in different sizes, by importance. Equal ones only for the row of numbers.
4. Page padding 24–32 px, content up to 1440–1600 px wide. A dashboard uses the screen, so the 1312 px website container doesn't apply.

**Color**

5. Neutral gray surfaces, one accent. Any other color means something: red is a problem, green is done.
6. A card differs from the page by one step of lightness.

**Numbers**

7. A number card has a label, the number and the change, and says compared to what: "+12% vs. November". Nothing else: no tiny chart, no icon.
8. Three or four in a row, all the same height.
9. `tabular-nums` for every number in a column. One format in the whole app for money, dates and decimals.

**Charts**

10. The kind follows the question: a line for change over time, bars for comparing, one stacked bar or a list with bars for shares, one bar for progress to a goal.
11. One series has the accent, the others are neutral. The grid is barely visible.

**The sidebar and the table**

12. Sidebar 240–280 px. Rows 32–36 px with 2–4 px between them; a group label has 24 px above and 8 px below.
13. The active item is a small step of the surface, with no colored bar at its edge.
14. A row has a visible hover, selected and focus state, and they differ from each other. Empty, loading and error are designed too.
15. Sample data looks like real data from that business.

# Part 2. Signs of slop

Every sign from Damir's list, in our words, then what his list misses. **Verdict** is a proposal: *Take*, *Change* (yours differs, or ours should) or *Skip*.

## A. Surfaces and color

| # | Sign | Verdict |
|---|---|---|
| A1 | Purple-blue or violet-pink gradients on backgrounds, cards, buttons, active items | Take |
| A2 | Gradient text in headings, numbers or the logo | Take |
| A3 | Colored glows around cards, buttons, icons | Take |
| A4 | Blurred color blobs behind the content | Take |
| A5 | Neon or bright borders | Take, and no card borders at all (8.3) |
| A6 | Many almost equal tints for text | Take: three text colors |
| A7 | Everything highlighted, so nothing stands out | Change: he allows one accent, we allow up to 10% (5.1) |
| A8 | Glass cards with a white inner edge and colored shadow | Change: a plain surface, without his thin border |

## B. Type

| # | Sign | Verdict |
|---|---|---|
| B1 | Headings at weight 800–900 | Change: a heavy display font can be right; heavy by default isn't |
| B2 | Small all-caps labels with wide spacing | Change: all caps is allowed in navigation and buttons (6.9) |
| B3 | Too many sizes and weights on one screen | Take |
| B4 | Numbers in mixed formats (`$48,210` next to `$124,860.40`, `07`) | Take |
| B5 | Tight letter spacing on small text | Take |
| B6 | Italics for emphasis | Change: quotes may, headings never |

## C. Icons

| # | Sign | Verdict |
|---|---|---|
| C1 | Emoji as icons, labels or status | Take |
| C2 | Emoji inside pills and counts | Take |
| C3 | Icons in many sizes and colors | Take |
| C4 | Icons that don't line up in a column | Take |
| C5 | A sparkle for anything AI | Take |

## D. Spacing

| # | Sign | Verdict |
|---|---|---|
| D1 | Random values (13, 7, 31 px) | Take: the rule of 4 |
| D2 | Rows of one list with different heights or gaps | Take |
| D3 | A group closer to its neighbor than to its own items | Take |
| D4 | Uneven padding in cards of the same kind | Take |
| D5 | A big hole above a section and no room below it | Take |

## E. Copy

| # | Sign | Verdict |
|---|---|---|
| E1 | "Welcome back, Ana! 👋" as a page title | Take |
| E2 | Exclamation marks | Take |
| E3 | A change that doesn't say compared to what (`+12%!!`) | Take |
| E4 | Wordy placeholders ("Search anything…") | Take |
| E5 | Hype: supercharge, seamless, unlock, revolutionize | Take, and a Serbian list too |
| E6 | Periods after labels and buttons | Take |
| E7 | Sample data that looks fake (`$123,456`, `[X]`) | Take |

## F. Components

| # | Sign | Verdict |
|---|---|---|
| F1 | Glowing pills for counts, plans, shortcuts | Take |
| F2 | `PRO`, `New ✨`, `Beta 🚀` everywhere | Take |
| F3 | Everything is a full pill | Take: corners follow the style (8.1) |
| F4 | Rainbow, glowing or pill-shaped bars in charts | Take |
| F5 | A chart in many shades of the accent, so nothing leads | Take |
| F6 | A tiny chart in every stat card | Take |
| F7 | Equal cards side by side with the same content | Take |
| F8 | Logo as a gradient tile with a sparkle | Take |
| F9 | Logo as a glossy ball or glowing dot | Take |

## G. Landing pages and heroes

| # | Sign | Verdict |
|---|---|---|
| G1 | A pill above the headline ("✨ Introducing 2.0") | Take |
| G2 | A headline that fits any product | Take |
| G3 | Gradient or shimmer on the headline | Take |
| G4 | Blobs, grids and glowing lines behind the hero | Take |
| G5 | Everything stacked and centered | Change: his answer is a split, which we avoid too (11.2). Big centered type is allowed when the type is the design |
| G6 | Three or more buttons in the hero | Take |
| G7 | "Trusted by 10,000+", avatar dots, five stars with no source | Take |
| G8 | Parallax and things floating on scroll | Change: allowed as the site's one big moment, when the owner chose expressive motion |
| G9 | Feature cards with an emoji, a bold title and a vague line | Take |

## H. Pictures

| # | Sign | Verdict |
|---|---|---|
| H1 | Glossy 3D blobs, orbs, chrome, nebulas | Take |
| H2 | Robots, glowing brains, circuits for AI | Take. Characters that belong to the brand are allowed **[?]** |
| H3 | Text or a fake logo inside a picture | Take |
| H4 | A picture with a hard edge and a different black than the page | Change: pictures match the page's colors, but a clear edge or shape is welcome (10.2) |
| H5 | A picture in every section | Change: his "usually only the hero" is too strict for websites. Every picture has a reason |

## I. Motion

| # | Sign | Verdict |
|---|---|---|
| I1 | Pulsing or breathing things that aren't live | Take |
| I2 | Everything animates at once, everything grows on hover | Take |
| I3 | Bouncy movement on simple controls | Take |
| I4 | Things flying in from every side on load | Take |
| I5 | Parallax and floating loops | Change: as G8 |
| I6 | Animating width, height or position (it stutters) | Take: already a rule in `site-motion` |

## J. The cleaned-up template

| # | Sign | Verdict |
|---|---|---|
| J1 | Plain gray page, Inter, white text, one colored button | Take |
| J2 | A headline that survives swapping the name | Take |
| J3 | An empty box or a generic picture in the hero | Take |
| J4 | The same layout, type and colors for every product | Take. The biggest risk for us too: Loxper makes many sites |

## K. Right-to-left languages

Fourteen signs for Arabic and Hebrew: page direction not set, layout not mirrored, left/right classes, arrows pointing the wrong way, progress bars from the wrong side, letter spacing on Arabic, fake italic or bold, the default Cairo or Tajawal font, two digit systems mixed, punctuation jumping sides, lines too tight, Latin punctuation, hype and greetings, effects on quoted religious text. **Skip for now**, as with his file for Korean, Japanese and Chinese. Add them with the first project that needs them.

## L. What his list misses

From the owner:

| # | Sign |
|---|---|
| L1 | Borders on cards and sections |
| L2 | Dividers as decoration, and a line above the first and below the last FAQ item |
| L3 | Text left, picture right in every hero |
| L4 | Every picture a plain rectangle |
| L5 | Rounded everything on a site whose type is elegant |
| L6 | Pictures and decoration in colors the site doesn't have |
| L7 | A display font used small |
| L8 | "Book a call" before saying who you are |
| L9 | Icons from several packs, or a pack that doesn't fit the style |
| L10 | A still screenshot where a film could show the product working |
| L23 | Justified text |
| L24 | Centered text longer than five lines |
| L25 | One word alone on the last line of a heading or paragraph |
| L26 | An outlined button next to the filled one |
| L27 | Section edges that don't line up, because each section has its own width |
| L28 | A picture that looks away from the text |

Suggested **[?]**. Items marked • are also in the [pixelslop catalog](https://github.com/gabelul/pixelslop) (Apache-2.0):

| # | Sign |
|---|---|
| L11 | **The second default look:** cream background, serif headline, terracotta accent. It replaced purple as what AI makes when nobody decides |
| L12 | A colored bar on one side of a card • (already in `design-quality`) |
| L13 | A large icon in a circle above every card title • (already in `design-quality`) |
| L14 | A card inside a card, or everything in a card • |
| L15 | A thin border together with a big soft shadow |
| L16 | The same space everywhere, so there's no rhythm • |
| L17 | "Our features" with "Explore our features" under it • |
| L18 | Every button looks like the main one • |
| L19 | Gray text on a colored background • |
| L20 | The same zoom on every picture in a grid • |
| L21 | Monospace labels to look technical • (Damir uses this one himself) |
| L22 | One word of the headline in italics, or in a gradient. A plain second color is fine (6.18) |

**Checked by a machine, not by taste [?]:** D1 (spacing off the grid), A2, borders on cards, italic headings, a banned font, more than two typefaces, emoji in the interface, too many font weights, justified text, a section outside the three container widths, contrast below AA. These could join the UI check, so a verifier doesn't have to notice them.

# Part 3. Hero layouts to choose from [?]

A first list, to correct and extend. Each becomes a tested recipe, with its phone version and when not to use it.

| | Layout | Fits | Needs |
|---|---|---|---|
| 1 | One picture edge to edge, text on its calm part | A place, a craft, a mood | A picture made with room for text |
| 2 | Background video, few words | Places, events, food, film | A short silent loop, a still picture for slow phones |
| 3 | Only type, very large | Studios, strong statements | A display font worth looking at |
| 4 | Type with small pictures set between the words | Portfolios, fashion, agencies | Three to five good pictures |
| 5 | Several pictures overlapping around the headline | People, travel, products | Pictures in one style |
| 6 | A cut-out object in front of or behind huge letters | One strong product | A clean cut-out |
| 7 | The product working, big, under a short headline | Software | A film of the product, or an animation in HTML and CSS when it can't be recorded |
| 8 | A scene with the product rising from the bottom **[D]** | Software with a character | A scene and a preview |
| 9 | A picture in a shape, text overlapping its edge | Elegant services, architecture | One good picture |
| 10 | A headline over a row of work that moves sideways | Portfolios, galleries, shops | Six or more pieces |
| 11 | An illustration in one ink, type in the same color **[D]** | Heritage, craft, editorial | A drawn or generated illustration |

# Part 4. Fonts to choose from [?]

All are on Google Fonts and have č ć ž š đ (checked in its catalog on 2026-12-24). **Cyr** also have Cyrillic; check the Serbian letter shapes before using one for Serbian Cyrillic.

| Character | Headings | Body |
|---|---|---|
| Elegant | Cormorant Garamond (Cyr), Bodoni Moda, Marcellus, Libre Caslon Display | Hanken Grotesk, Alegreya Sans (Cyr), Figtree |
| Editorial, literary | Newsreader, Literata (Cyr), Source Serif 4 (Cyr), Crimson Pro | Instrument Sans, Public Sans, Golos Text (Cyr) |
| Warm, characterful | Young Serif, Gloock, Fraunces, Gabarito | Figtree, Onest (Cyr), Karla |
| Technical, exact | Schibsted Grotesk, Familjen Grotesk, Host Grotesk, IBM Plex Sans (Cyr) | IBM Plex Sans (Cyr), Rethink Sans, Red Hat Text |
| Loud, display | Anton, Big Shoulders, Unbounded (Cyr), Syne, Boldonse, Dela Gothic One (Cyr) | Archivo, Work Sans, Wix Madefor Text (Cyr) |

- **Pixel [?]:** Jersey 10 to 25, Pixelify Sans (Cyr), only when the brand's world is a game. Used on Loxper's test page.
- **Never by default:** Inter, Roboto, Poppins, Open Sans, Montserrat (today's list), and to add **[?]**: Geist, Space Grotesk, Instrument Serif, Playfair Display.
- Fonts from outside Google (Fontshare, paid ones) need their license checked per project.
- Don't use the same pair in two projects in a row, as far as the owner's earlier sites are known.

# Part 5. The briefing and the brand personality

## The briefing

A conversation, not a form. It starts with who the website is for (below), and every question is explained like the ten below. Go deep enough to answer all four parts; what the owner already said isn't asked again. The plan starts only when each part has an answer or a guess the owner has seen.

| Part | What we need to know |
|---|---|
| **Who is this?** | What they do, what they value, how they talk, where they stand in the market. Who decides. What's special about the trade |
| **What do they want?** | The goal of the site and how they'll know it worked. What matters most. Limits: an existing brand, budget, deadlines, rules |
| **Who are their customers?** | Who they are, what they need, what worries them, what they expect. How they solve it today |
| **Who's the competition?** | The main ones, what they do well, where they're weak, and what this business has that they don't |

## The twelve scales

Each goes from 0 to 100, and 50 is neutral. What each end means for the look is a suggestion **[?]**:

| 0 | 100 | Toward 0 | Toward 100 |
|---|---|---|---|
| Minimalistic | Expressive | Few elements, one or two colors, lots of space | Rich color, decoration, varied layouts |
| Serious | Playful | Straight shapes, plain words | Unusual shapes, illustrations, humor, livelier motion |
| Professional | Casual | Precise text, arranged photos | Spoken language, photos from everyday work |
| Corporate | Human | "The company", facts, structure | Faces, names, "we" and "I" |
| Calm | Energetic | Soft colors, slow motion, a lot of space | Strong colors, high contrast, faster motion |
| Premium | Accessible | One thing at a time, large pictures, few words | Prices and offers in view, more on each screen |
| Classic | Modern | Serif headings, symmetry | Sans or display headings, asymmetry |
| Safe | Bold | A familiar hero, the accent in small amounts | A daring hero, whole sections in color |
| Simple | Experimental | Navigation and layouts people know | One surprising way to move or browse |
| Elegant | Raw | Thin lines, fine type, polished photos | Heavy type, texture, unpolished photos |
| Friendly | Authoritative | Warm words, softer corners | Proof, numbers, credentials up front |
| Subtle | Attention-grabbing | Smaller type, quiet accents | Very large type, one loud moment |

## Questions that lead to the scales [?]

Nobody is asked to place themselves on a scale. These are asked in ordinary words, six to eight of them, chosen by what the briefing hasn't shown yet.

**Loxper is the designer, the person is a client who has never ordered a website** (the owner, 2026-12-24). Every question is explained as if to somebody hearing about it for the first time: why it's asked, what to do step by step, and what an answer looks like. The questions in the briefing get the same treatment. A question without this isn't asked.

### First of all: who is the website for?

Asked before anything else, because it changes every question after it:

> Who is this website for?
>
> - **A) My own business.** I'll ask about you and your customers.
> - **B) A client of mine.** I'll ask about their business, not yours.
> - **C) Something that doesn't exist yet.** I'll ask how you imagine it.

| Answer | What changes |
|---|---|
| A | The questions as written below |
| B | "You" becomes the client's name. For each question: answer it yourself if you know, or send it to them. Offer all the questions as one text, ready to send. What the person only assumes about their client is marked as a guess |
| C | The *Doesn't exist yet* version of each question |

### How to ask

1. One question at a time, in the person's language, with everything in its box: the reason, the steps, the examples. No design words.
2. Examples come from other lines of work than theirs and differ from each other on purpose. Say that there's no right answer.
3. **Every question ends the same way:** "If something isn't clear, write *I don't understand*. If you don't know, write *I don't know*. Both are fine."
   - *I don't understand* → ask it the easier way. Never repeat the same words.
   - *I don't know* → the easier way too. If that doesn't help, guess, go on, and mark the guess on the brand sheet.
4. **Check that the answer fits the question.** People often answer a different question without noticing, or with words that fit any business ("quality", "professional"). Each question below has its typical miss and what to say then. Never tell them the answer was wrong: thank them and ask for the one missing thing.
5. Ask again once, not three times. Then guess and mark it.
6. Don't say which scale a question is about: people then answer how they'd like to be. The arrows are for the agent.
7. After the answer, say in one sentence what was understood: "So people come to you worried, and you calm them down. Right?" It catches a misunderstanding straight away.

### 1. Copy me a message you really sent to a customer

> **Copy me a message you really sent to a customer.**
>
> *Why I'm asking:* I want your website to sound like you, so I need to see how you really write.
>
> *What to do:*
>
> 1. Open your phone: messages, WhatsApp, Viber or email.
> 2. Find the last message you sent to a customer.
> 3. Copy it and paste it here. Don't fix anything, mistakes are fine.
> 4. Delete names, phone numbers and addresses.
>
> *For example:*
>
> - "Hi! It's ready, I can drop by Thursday after 5, ok? 😊"
> - "Dear Ms Petrović, please find attached our offer for the works discussed."

- **What the examples mean:** 1) casual, human; 2) professional, corporate.
- **They misunderstood when they say:** "We write politely and professionally." → "That tells me about your messages. I need to see one. Can you paste the last one, just as it is?"
- **The easier way:** "Pretend I'm your customer and my order is two days late. What would you write to me?"
- **Doesn't exist yet:** use the "order is late" version.

### 2. A new customer comes to you. How do you greet them, and what do you do first?

> **A new customer comes to you. How do you greet them, and what do you do first?**
>
> *Why I'm asking:* A website is the first meeting with a customer. I want it to feel like meeting you in person.
>
> *What to do:*
>
> 1. Remember the last new customer you had.
> 2. Tell me what happened, like you're telling a friend: what you said first, and what you did next.
> 3. Two or three sentences are enough. If you only work online, tell me about your first reply or call.
>
> *For example:*
>
> - "We make coffee and talk about everything, the job comes later."
> - "I ask what's broken, take a look and say the price. Ten minutes."
> - "They sit down with our expert, who shows them similar cases and explains the steps."
> - "We joke around straight away, and they try things out."

- **What the examples mean:** 1) friendly, human; 2) professional, serious; 3) authoritative; 4) playful, casual.
- **They misunderstood when they say:** "We're kind to everyone." → "Good. Now tell me about the last person: what was the first thing you said to them?"
- **The easier way:** "I walk in and say "Hello, I need help." What do you say to me?"
- **Doesn't exist yet:** how would you like that first meeting to go?

### 3. How does a customer feel right before they contact you? And after you've done the job?

> **How does a customer feel right before they contact you? And after you've done the job?**
>
> *Why I'm asking:* Somebody who's scared needs a calm website. Somebody who's excited needs a lively one.
>
> *What to do:*
>
> 1. Think of one real customer.
> 2. Write one or two words for how they felt before they contacted you.
> 3. Then one or two words for how they felt when it was finished.
>
> *For example:*
>
> - A dentist: "Before: scared that it will hurt. After: relieved."
> - A wedding band: "Before: excited. After: they talk about it for months."
> - An accountant: "Before: worried about a fine. After: calm, somebody has it under control."

- **What the examples mean:** 1) calm, friendly; 2) energetic; 3) calm, authoritative.
- **They misunderstood when they say:** "They need a new kitchen." → "That's what they need. How do they feel about it: excited, worried, tired of the old one?"
- **The easier way:** "When somebody calls you for the first time, do they sound worried, in a hurry, happy or just curious?"
- **Doesn't exist yet:** think of a person who has the problem you want to solve.

### 4. A customer hears your price. What do they think?

> **A customer hears your price. What do they think?**
>
> *Why I'm asking:* An expensive brand and a cheap one can't look the same. If the website looks wrong for the price, people leave.
>
> *What to do:*
>
> 1. Choose one: **A)** "It's expensive, but worth it." **B)** "That's fair." **C)** "Cheaper than I expected."
> 2. Tell me why in one sentence. You don't have to tell me your prices.
>
> *For example:*
>
> - "A. We build four kitchens a year, all by hand."
> - "B. We cost the same as others but come the same day."
> - "C. That's why they choose us."

- **What the examples mean:** 1) premium; 2) in the middle; 3) accessible.
- **They misunderstood when they say:** "It depends on the job." → "Of course. Then think of your most common job: A, B or C?"
- **The easier way:** "Compared with others who do the same thing, do you cost more, the same or less?"
- **Doesn't exist yet:** what price do you plan, compared with the others?

### 5. A happy customer recommends you to a friend. What do they say?

> **A happy customer recommends you to a friend. What do they say?**
>
> *Why I'm asking:* What customers praise is what the website should show first.
>
> *What to do:*
>
> 1. Look for a real review, a comment or a thank-you message. Copy it here if you have one.
> 2. If you don't, imagine a customer telling a friend about you over coffee.
> 3. Write that one sentence the way they'd say it.
>
> *For example:*
>
> - "Call him, he comes when he says and cleans up after himself."
> - "They know everything about taxes, just do what they tell you."
> - "Nobody else would have dared to make that."

- **What the examples mean:** 1) friendly, safe; 2) authoritative; 3) bold.
- **They misunderstood when they say:** "They offer top quality and excellent service." → "That sounds like an advertisement, and everybody says it. What would a customer really say to a friend?"
- **The easier way:** "What did the last satisfied customer thank you for?"
- **Doesn't exist yet:** what do you hope the first customer will say?

### 6. What does everybody in your line of work do that you'd never do?

> **What does everybody in your line of work do that you'd never do?**
>
> *Why I'm asking:* This shows me how you're different, so your website doesn't look like everybody else's.
>
> *What to do:*
>
> 1. Think of others who do the same job as you.
> 2. Tell me one thing they do that annoys you. It can be how they work, how they talk to people, or how their websites look.
> 3. Say what you do instead. You don't have to name anybody.
>
> *For example:*
>
> - A lawyer: "They all have a gavel and columns on the site. I want people to see me."
> - A bakery: "They change the recipe with every trend. We bake like my grandfather did."
> - An estate agent: "You have to call to hear the price. With us it's all written down."

- **What the examples mean:** 1) modern, bold; 2) classic, safe; 3) simple.
- **They misunderstood when they say:** "We're better than the others." → "I believe you. Give me one example: what do they do badly, and how do you do it?"
- **The easier way:** "What do customers complain about when they come to you from somebody else?"
- **Doesn't exist yet:** what bothered you as a customer, so you decided to do it differently?

### 7. Show me two websites you like, and one you don't

> **Show me two websites you like, and one you don't.**
>
> *Why I'm asking:* You don't have to know design words. When I see what you like, I'll understand.
>
> *What to do:*
>
> 1. Send me links to two websites you like. They can be about anything, not only your line of work.
> 2. Send me one you don't like.
> 3. Next to each, write one thing you noticed: the pictures, the colors, too much on the page, easy or hard to find something.
>
> *For example:*
>
> - "I like apple.com. One thing on the screen and nothing extra."
> - "I like this festival's site. Color everywhere, everything moves."
> - "I don't like this shop. Twelve banners, and I couldn't find the phone number."

- **What the examples mean:** 1) minimalistic, elegant; 2) expressive, attention-grabbing; 3) subtle, minimalistic.
- **They misunderstood when they say:** Three links and nothing else, or "it's nice". → "Thanks! What did you notice first on this one? And would you like that on your site?"
- **The easier way:** "It doesn't have to be a website. Which shop, café, app or Instagram profile looks good to you?"
- **Doesn't exist yet:** the same question works.

### 8. Send me photos of your place, your product or your work

> **Send me photos of your place, your product or your work.**
>
> *Why I'm asking:* Your website should look like your real world, not like somebody else's photos.
>
> *What to do:*
>
> 1. Take five to ten photos with your phone, or send ones you already have.
> 2. What to photograph: the place, the product, hands at work, the people who work there.
> 3. Don't tidy up and don't worry how they look. These help me understand, they don't have to go on the website.
> 4. If a customer is in a photo, ask them first.
>
> *For example:*
>
> - A white room, one flower, soft light
> - A workshop with sawdust and old tools
> - A busy counter with handwritten prices

- **What the examples mean:** 1) elegant, premium; 2) raw, classic; 3) accessible, human.
- **They misunderstood when they say:** A logo, or pictures from the internet. → "Thanks, I'll keep these. Do you have one of your real place or work, even a bad one?"
- **The easier way:** "If I came to visit you today, what would I see? Just describe it."
- **Doesn't exist yet:** send pictures of places or things your business should feel like.

### 9. People look at your website and five others. An hour later they remember one thing about yours. What is it?

> **People look at your website and five others. An hour later they remember one thing about yours. What is it?**
>
> *Why I'm asking:* A website that wants to say everything is remembered for nothing. I need the one thing that comes first.
>
> *What to do:*
>
> 1. Imagine a customer with six websites open, yours and five others.
> 2. An hour later they've forgotten almost everything.
> 3. Finish this sentence: "That's the one with…" or "That's the one that…"
> 4. Only one thing. If you have three, choose the most important.
>
> *For example:*
>
> - "That's the one with the huge picture of the burger."
> - "That's the one that's been doing this for 30 years."
> - "That's the one where I booked in two clicks."

- **What the examples mean:** 1) attention-grabbing, bold; 2) safe, authoritative; 3) subtle, simple.
- **They misunderstood when they say:** "Quality, good prices, experience and friendly staff." → "All good, but nobody remembers four things. If you could keep only one, which one?"
- **The easier way:** "Why did your last customer choose you and not somebody else?"
- **Doesn't exist yet:** what will you have that the others don't?

### 10. Where are your customers when they open your website, and how much time do they have?

> **Where are your customers when they open your website, and how much time do they have?**
>
> *Why I'm asking:* Somebody standing in the rain with a broken car needs a phone number. Somebody on the couch wants to look around.
>
> *What to do:*
>
> 1. Imagine one real customer opening your website.
> 2. Tell me three things: where they are, whether they're on a phone or a computer, and whether they're in a hurry.
>
> *For example:*
>
> - A tow truck: "By the road, on a phone, they need the number now."
> - A travel agency: "On the couch on Sunday evening, on a phone, looking for ideas."
> - A supplier of parts: "At work, on a computer, comparing three offers."

- **What the examples mean:** 1) simple, minimalistic; 2) expressive, more to explore; 3) professional, clear facts.
- **They misunderstood when they say:** "Everybody, everywhere." → "Let's take just the last one. Who was it, and when did they contact you?"
- **The easier way:** "When do most people call or write to you: in the morning, during work, in the evening?"
- **Doesn't exist yet:** think of the person you most want as a customer.

## From answers to a personality

1. Place all twelve, each with the owner's words that led there: *Premium 20: "we take four clients a year"*.
2. A scale without a reason is marked as a guess. The owner sees which ones are guesses.
3. **The two or three furthest from neutral lead the look.** Those near 50 don't decide anything.
4. Everything near neutral means we asked too little. Ask two more questions.
5. Check it against the audience (1.1). A playful brand whose customers come worried needs a calmer site than the owner imagines.
6. Two that pull apart, such as Subtle and Bold, aren't a mistake. Say in one line where each shows: quiet pages, one daring hero.
7. Show it on the brand sheet. Correcting a marker they can see is easy; choosing one from nothing isn't.

# Part 6. What this changes in Loxper

Done on 2026-12-24, all but two things: the machine checks from Part 2 (only the 14 px change is in), and comparing the same small site and app made before and after.

| Where | What |
|---|---|
| `packs/core/…/design-quality/SKILL.md` | Rewritten: Part 1 and the short form of Part 2. For websites, web apps and projects without a template |
| New files next to it, in `references/` | The slop list, the fonts, matching a style |
| `packs/website/…/site-design/references/no-design.md` | Says "There are no taste rules in this template, on purpose". That ends. The four steps from section 1 go here: briefing, personality, brand sheet, first sections |
| `packs/website/…/site-design/references/design-system.md` | Primitive and semantic layers, the 1312 px default and two narrower containers, H1–H6 and body sizes. Its rule "nothing smaller than 16 px" changes. **Its example values are a cream page with a brick-red accent: sign L11.** Replace them, because examples get copied |
| `packs/website/…/site-components/references/` | `accordion.md`: lines above and below the FAQ go. `navbar.md`: lines under the header and between menu items go, link size 14. `buttons.md`: sizes, and the second button filled instead of outlined. New: `heroes.md` with the layouts, picture shapes |
| `packs/website/…/site-motion/SKILL.md` | The three groups, the film before the picture, one pause button for the page. "Subtle or expressive" becomes: group 1 is always there, and the brand sheet names the trait |
| New: `packs/website/…/site-media/` or a reference in `site-motion` | The film component (loads near, plays in view, chapters, a phone version), and how to record an app: `film-recipe.md` |
| `packs/website/…/website-planning/SKILL.md` | The sitemap with a purpose per page and the story per section, before the design |
| `packs/core/…/discovery-questions/` | The briefing's four parts and the questions that lead to the scales (Part 5), light and dark. No abstract questions about style. Only when there's no design |
| New: `references/ux.md` in `design-quality` | Section 14, loaded with a design and without one |
| New: the brand sheet | A page template with the twelve scales, filled from the answers and saved with the project's design (`docs/design/`) |
| `packs/core/…/tooling/ui-check/` | On phones it reports every text under 16 px, links and buttons too. It has to allow 14 px in buttons and navigation. Then the machine checks from Part 2 |
| `packs/web-app/` | Its own skill, after we talk about apps. The dashboard rules above go in it |
| New: `copywriting` | How text is written: `copy-principles.md` |

Done when the same small site and the same small app, built before and after, are compared side by side (`tasks.md`, task 9).

# Open questions

1. **The ten questions in Part 5:** try them on somebody who has never ordered a website. Where do they stop?
2. **The hero list and the font list:** which would you never use, and what's missing?
