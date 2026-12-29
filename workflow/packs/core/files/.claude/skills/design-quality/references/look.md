# The look: values and rules

Defaults for when the project's design doesn't say. Sizes are for the web, on a desktop, unless it says otherwise. **An app follows the `app-design` skill first,** and one that runs on a phone or a computer outside the browser its platform's file there: the system's font, its text sizes, its lines and its controls are right in it, also where this page says no.

## Space

1. Everything divides by 4: margins, padding, gaps, heights of controls, container widths. Font sizes follow **Type**.
2. The stronger the connection, the closer two things stand. More space between groups than inside one.
3. **The same things get the same size and keep it:** rows in a list, cards in a row, the cells of a table. When there are few of them, the space below stays empty: they're never stretched to fill it. A picture in a row is as tall as the row allows, not a small stamp in a tall one.
4. Start with plenty of space, then reduce. Space leads attention.
5. **The eye beats the ruler.** Text carries empty space above its letters, so 18 px above a heading can look equal to 24 px beside it. A circle needs to be slightly larger than a square to look the same size.

| Where | Space |
|---|---|
| Website section, above and below | 112 px, 64 on phones |
| Text to the picture next to it | 80 px |
| Card padding | 32 px |
| Between components | 24 px |
| Inside a component | 16 px |

## Color

1. **60-30-10**, judged by eye. 60% is the leading color, usually one. 30% is second and can be two. 10% is accent, up to three or four when the project is complex enough. Three to five colors in all, six at most, without errors, success and warnings.
2. **Contrast first:** 4.5:1 for text, 3:1 for large text and for controls. Aim for 7:1 in long text. Fix a weak pair by changing how light or dark a color is, not the color itself.
3. **Text has three steps:** main, soft, muted. What must be read now is the darkest. All three pass contrast.
4. On a colored background, softer text is a shade of that background's color, never plain gray.
5. **Gradients: no,** unless the owner asks or the direction needs one. Then only from the project's own colors, in one or two places. Never the purple one.
6. Strong colors bring energy, soft ones calm. Light opens a page up, dark closes it in. A good palette mixes light with dark and warm with cold. No two strong colors that vibrate against each other.
7. A color harmony (complementary, triadic) is only a start: change how strong and how light each color is until they work together.
8. Colors inside pictures don't count, as long as they stay there.
9. Colors mean different things in different cultures: check for the audience.

**Tokens in two layers.** *Primitives* name the color (`green-700`), *semantic* tokens name the job (`page`, `surface`, `ink`, `accent`). Components use only semantic ones. A shade nobody uses isn't added. Light and dark only when the owner wants both: the semantic names stay, only what they point to changes.

## Type

1. **Not a default font:** Inter, Roboto, Poppins, Open Sans, Montserrat, Geist or the framework's own, unless the brand uses it. Choose by character (`fonts.md`).
2. **Body text is always sans serif.** Headings may be serif, sans or display; in an app they're sans serif too. Display fonts only big, and only in headings.
3. **One style per heading level,** the same on every page. Sizes come from a scale (1.25 or 1.333) that starts at 16 px. A website's section heading is around 48 px; an app's page title is 24 to 30.
4. Fonts differ in size at the same number: compare the height of the capital letters with a common sans, and go up or down the scale until they match.
5. **Body:** large 18, normal 16, small 14, micro 12. Anything meant to be read is 16, above all on phones. 14 is for secondary things, 12 for tiny labels only. Form fields are always 16 on phones, or iPhones zoom in.
6. **Weights:** normal and bold. Another only with a reason.
7. **Italics** never in headings, rarely in text (quotes). A real italic from the font, never one slanted by the browser.
8. All caps is a choice for the whole style, in navigation and buttons only. No small caps labels above headings.
9. **Line height:** 130–150% for body, 110–120% for headings, 90–100% for very large display type.
10. **Letter spacing:** only big headings get tighter, down to −5%.
11. **Line length:** 45–75 characters.
12. **Left by default.** Centered for headings and short text, four or five lines at most. Never justified.
13. No single word alone on the last line of a heading: change the words, or `text-wrap: balance`.
14. One word of a headline may have another color. Not italics, not a gradient.
15. A command or two is set in the body font. Only a project full of code gets a monospace font, for code.

## Sizes that grow with the window

Every size that's different on a phone and on a computer gets **one `clamp()` of its own** (Timothy Ricks' way, from Lumos). It grows evenly between 360 and 1440 px and stands still outside them, so nothing jumps and no size needs a media query.

```css
/* from 32 px on a phone to 48 px on a computer */
--size-h1: clamp(2rem, 1.6667rem + 1.4815vw, 3rem);
```

Counted once, for `small` and `large` in pixels: `slope = (large − small) / (1440 − 360)`, then `clamp(small/16 rem, (small − slope × 360)/16 rem + slope × 100 vw, large/16 rem)`.

1. **Which ones:** headings, the space between and inside sections, a card's padding, large display numbers. Body text barely moves (16 to 18 at most). Controls, icons, corners and anything touched with a finger stay fixed.
2. **Always `rem` together with `vw`,** never `vw` alone, and **the largest at most 2.5 times the smallest.** Otherwise the browser's zoom stops enlarging the text (WCAG 1.4.4).
3. **Never by growing the size of `html`:** everything in `rem` grows with it, buttons and icons too, and zoom suffers.
4. Values live in the tokens, by name. A `clamp()` written into one component is a size nobody confirmed.
5. **What each tool is for:** `clamp()` for sizes, a media query for a layout that changes (two columns become one, the menu moves to the bottom), a container query for a part that stands in places of different width. A grid that fits itself (`repeat(auto-fit, minmax(min(100%, 18rem), 1fr))`) needs none of them.

## Buttons

1. Part of the look, not taken from a kit.
2. Text 16 with a capital first letter, or 14 in all caps. A button in the navigation is 14 and a bit smaller. At least 44 px high on touch.
3. **Hover:** the color goes darker, with a short transition. A dark button goes lighter. Only with a mouse. **What stands on it stays readable:** initials, icons and labels are checked on the hover color too.
4. **The second button is filled too,** in a softer color. Not an outline.
5. Hover, focus, pressed, disabled, working, done and failed all exist. Pressed shrinks to 97% (`motion.md`, M1); touch has no hover, so that's its answer.
6. One main button per section or view.

## Shape, lines, icons

1. **Corners follow the style.** Nested corners: the inner radius is the outer one minus the padding between them.
2. **No borders on cards and sections.** The exception: a card with the same color as its background that can't be told apart gets one barely visible line.
3. **What has a color has no line around it:** a filled button, a colored state, a tinted card, a message. Least of all a line in another color. The color already says where it ends.
4. **What floats** (a menu, a popover) has its own surface and at most one soft shadow. No line, no see-through band, no ring around it.
5. **No dividers by default.** A line needs a job: rows of a list, leading the eye, a line-based style. It goes between items, never above the first or below the last.
6. One icon pack for the whole project, SVG, one size and line weight per use. Not Google's Material Icons.

| Style | Headings | Corners | Lines | Icons |
|---|---|---|---|---|
| Elegant, editorial | Serif | 0–4 | Allowed, thin | Thin line |
| Friendly, warm | Rounded or soft sans | 12–20 | None | Rounded line or filled |
| Technical, exact | Grotesk | 4–8 | Few | Even 1.5 line |
| Loud, bold | Display, very large | 0 or full, never between | None | Heavy or none |

## Pictures

1. In the project's colors and mood. One that doesn't match is changed, recolored or left out.
2. Not always a plain rectangle: a shape that belongs to the style, overlapping, a loose group. One treatment for the whole project.
3. You can say in one sentence what a picture shows and why it's here.
4. The owner's own photos before stock ones. Photos for things you can touch, drawings for ideas.
5. A face or an object looks toward the text, not off the page.
6. No text, buttons or logos baked into pictures.
7. A generated picture: show the prompt and the price first.

### With photographs, or without

Decided once, early, because lists, cards and empty screens all follow from it. It comes from what they already said, and they confirm it:

| ★ | When |
|---|---|
| **With** | People recognize it by looking: products, food, rooms, places, vehicles, clothes, before and after, the person they'll meet |
| **Without** | It's names, numbers, dates and text: invoices, tasks, bookings of an hour. Drawings and type carry the look |

**With:**
- **They're where people look for the thing:** in the row, on the card, large in the detail. Not one big photograph on top and gray lists below.
- **One set:** the same angle, light and distance. A thing is cut out, on a plate in the project's color, always whole and never outside its plate. A place fills its frame.
- **In the dark** the plate stays light enough for a black object to be seen. A place gets an evening photograph, or stays as it is; never a gray layer over everything.
- **Text isn't on the busy part.** On a narrow screen it stands above the photograph.
- **People add them too:** the form takes one from the camera or a file. A thing without one gets a plate with a drawing of its kind, never a broken frame.
- **They have none yet:** generate stand-ins with the tool they have (Higgsfield, ChatGPT, another), the number, the prompt and the whole price shown first. They're for the design and for what isn't sold: **a real product, room, person or result is shown to customers only in its own photograph.** Every stand-in goes into `PREREQUISITES.md`, to be replaced before going live.

**Without:** the drawings are the project's own, in one style. No stock photograph to fill a hole.

## Composition

1. **One focal point per screen.** The eye goes to what differs in size, color, shape, position or the space around it.
2. **Attract, intrigue, explain,** in that order. A film pulls more than a picture, a picture more than text.
3. Hierarchy comes from size, color, style and position together, not from bold alone.
4. Asymmetry gives order and energy, symmetry is calm but can be dull.
5. People scan a page like an F: along the top, then down the left side.
6. **Rhythm is consistency.** The same kind of thing looks the same everywhere. Most design mistakes are broken consistency.
7. On a page that scrolls, wide and narrow, light and dark sections take turns. Give people a rest.
