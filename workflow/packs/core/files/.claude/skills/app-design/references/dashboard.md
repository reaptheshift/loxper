# Dashboards, numbers and tables

**First: is it needed?** People who come to do something should land on their work, not on charts. A dashboard is for somebody who asks "how is it going?" several times a week. Write that question down. The screen answers it. **What's on it is decided with the owner, on the map.**

## The screen

1. **One main chart,** the biggest thing there: at least two thirds of the width, 280 to 360 px high. It answers the question.
2. The second block is a list or a table, what needs attention now. Never another chart of the same size.
3. Cards come in different sizes, by importance. Equal ones only in the row of numbers.
4. Page padding 24 to 32 px, and **the content uses the width of the screen:** tables get more room, cards more columns. **Not its height: a row, a card and a cell have one size and keep it.** Four rows are four rows, with empty space below, never four tall ones, and what sums them up follows right after the last one. A picture in a row fills it (56 px in a row of 88), with the same distance on its three sides. Only text that's read stays under 75 characters a line, and a field stays as wide as what goes into it.

## Color

5. Quiet surfaces and one accent. Any other color means something: red is a problem, green is done.
6. A card differs from the page by one step of lightness. No border and no shadow (`SKILL.md` has the exceptions).

## Numbers

7. A number card has a label, the number, the change, and compared to what: "+12% vs. November". **A small line of the same period under it, when there are at least seven real points:** one quiet color, no axes, and the number stays the biggest thing. Without the history, no chart. No icon in a circle.
8. Three or four in a row, the same height.
9. Digits of equal width (`tabular-nums` on the web) in every column of numbers. One format in the whole app for money, dates and decimals.
10. A number somebody will ask about opens the rows it's made of.

## Charts

11. The kind follows the question: a line for change over time, bars for comparing, one stacked bar or a list with bars for shares, one bar for progress to a goal. No pie with more than three parts, no 3D.
12. One series has the accent, the others are neutral. The grid is barely visible, values are readable without hovering, bars start at zero. The legend has each name with its number.
13. The same numbers exist as a table or a summary for a screen reader.

## The sidebar and the table

14. **The sidebar opens and closes:** 240 to 280 px with icons and words, about 64 with icons only. **In every style where the words stand next to the icons.** Where they stand under the icons it's already narrow, so there's no button for it. The app remembers it. The icons don't move when it closes, and each then shows its word on hover and on focus. At its top stands the logo, and closed only its square sign. A brand without a sign gets its first letter there; one whose logo has no name next to it keeps the name as text.
15. Also for three or four places: they become eight. On top only when it's certain that they won't.
16. Places are in groups by what they're about, with a small label when there's more than one group. A small icon (16 to 20 px) stands before every word, always at the same distance. Rarely used places can go without one, under "More".
17. Its background is one step from the content's. Dark, or the same as the content, when the look asks for it.
18. Its rows are 32 to 36 px with 2 to 4 between them; a group's label has 24 px above and 8 below. The active item is a small step of the surface, without a colored bar at its edge.
19. **What's new is a red circle with a number,** in the sidebar, on the bell and in the bottom bar, the same everywhere; on the closed sidebar it sits on the icon. It counts what this person hasn't opened yet, never how much there is: a number that's always there says nothing. In the list each new one has a small dot after its name. Opening one takes away its dot and lowers the number; with nothing new there's no circle. What people add themselves isn't new to them.
20. A table's row has a hover, a selected and a focus state, and they differ. The header stays in view when the table is long.
21. **Thin lines between rows.** With many columns, or in a loose and open look, every second row a little darker instead: the eye follows it from left to right. Both only when one isn't enough.

Empty, loading and error are designed too: a dashboard on its first day has no data, and that's the day it's judged. Show what will be here, with the action that brings the first number.

<!-- Sources, in our own words: unslop by Damir Sokolovsky (github.com/heydamir/unslop, CC BY 4.0, changed), Miksadev's rules. -->
