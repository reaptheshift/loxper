# The first screen: layouts to choose from

For a page without a design. With one, the design decides. What it says is in the `marketing` skill (`pages.md`).

**Choose, don't default.** Take the brand sheet's two or three leading traits and what pictures or films really exist, pick two that fit, and say in one line why the winner fits this brand and these visitors. Not the same one as on the owner's last site.

**Text on the left with a picture on the right** is a sketch, never the finished first screen. So is everything centered in one column over an empty background.

| | Layout | Fits | How it's built | On a phone | Not when |
|---|---|---|---|---|---|
| 1 | **One picture edge to edge,** text on its calm part | A place, a craft, a mood | One grid cell for both, `object-cover`, a point that must stay visible | Its own taller crop, text above or below the busy part | The text needs a dark layer over the whole picture to be readable |
| 2 | **A film behind few words** | Places, events, food | As 1, with `Film` | The recording for phones, or the picture | The film doesn't say anything a picture wouldn't |
| 3 | **Only type,** very large | Studios, strong statements | The display font at its largest, broken into lines by hand | Two or three words a line, never smaller than 40 px | The heading font is ordinary, or the headline is long |
| 4 | **Type with small pictures between the words** | Portfolios, fashion, agencies | Inline pictures as high as the capitals, `alt=""`, the sentence reads without them | One or two pictures stay | There are no three good pictures |
| 5 | **Several pictures overlapping around the headline** | People, travel, products | A grid with shared cells, `z-index` in order, the headline on top | Two pictures, overlapping the edge of the text | The pictures come from different worlds |
| 6 | **A cut-out object in front of or behind huge letters** | One strong product | Letters and object in one cell; the letters stay readable | The object goes under the headline and still touches it | The cut-out isn't clean |
| 7 | **The product working,** big, under a short headline | Software | `Film` at full container width, a piece of it below the edge of the screen | The phone recording, right after the button | There's nothing to show yet |
| 8 | **A scene, and the product rising from the bottom** | Software with a character | The scene as background, the product overlapping the next section | A simpler scene, the product cropped, not shrunk | The scene is only blobs and light |
| 9 | **A picture in a shape,** text crossing its edge | Elegant services, architecture | `clip-path` or an SVG mask in one shape the brand owns | The shape stays, the text crosses its lower edge | The text is unreadable where it crosses |
| 10 | **A headline over a row of work that moves sideways** | Portfolios, galleries, shops | Scroll snap; the last one is cut by the edge, so people see there's more | The same, one and a bit visible | Fewer than six pieces |
| 11 | **A one-color drawing,** type in the same color | Heritage, craft, writing | One ink on one paper color, the drawing large | The drawing behind or under the text, still large | The drawings come in different styles |

## Always

1. The promise and the main button are on the first screen of a phone.
2. **It makes people scroll:** something continues below the edge, or the shape narrows toward it. No "scroll" arrow.
3. The largest thing loads first and is visible from the first paint: it may slide, never fade in from nothing.
4. Text over a picture passes contrast at its worst spot, at every width.
5. One movement at most, under a second (`site-motion` skill).

## Test

At 320, 390, 768, 1024, 1440 and 1920 px, with the longest language: the headline breaks where it should, nothing important is covered, and the button is visible at 390×844 without scrolling. Then swap the name for a competitor's. If it still fits, choose again.
