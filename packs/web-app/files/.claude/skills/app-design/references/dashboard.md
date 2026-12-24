# Dashboards, numbers and tables

**First: is it needed?** People who come to do something should land on their work, not on charts. A dashboard is for somebody who asks "how is it going?" several times a week. Write that question down. The screen answers it.

## The screen

1. **One main chart,** the biggest thing there: at least two thirds of the width, 280 to 360 px high. It answers the question.
2. The second block is a list or a table, what needs attention now. Never another chart of the same size.
3. Cards come in different sizes, by importance. Equal ones only in the row of numbers.
4. Page padding 24 to 32 px, content up to 1440 to 1600 px. An app uses the screen.

## Color

5. Quiet surfaces and one accent. Any other color means something: red is a problem, green is done.
6. A card differs from the page by one step of lightness. No border, no shadow.

## Numbers

7. A number card has a label, the number, the change, and compared to what: "+12% vs. November". No tiny chart, no icon in a circle.
8. Three or four in a row, the same height.
9. `tabular-nums` in every column of numbers. One format in the whole app for money, dates and decimals.
10. A number somebody will ask about opens the rows it's made of.

## Charts

11. The kind follows the question: a line for change over time, bars for comparing, one stacked bar or a list with bars for shares, one bar for progress to a goal. No pie with more than three parts, no 3D.
12. One series has the accent, the others are neutral. The grid is barely visible, values are readable without hovering, bars start at zero.
13. The same numbers exist as a table or a summary for a screen reader.

## The sidebar and the table

14. Sidebar 240 to 280 px. Rows 32 to 36 px with 2 to 4 between them; a group's label has 24 px above and 8 below. The active item is a small step of the surface, without a colored bar at its edge.
15. A table's row has a hover, a selected and a focus state, and they differ. Thin lines between rows are fine here: following a row is their job. The header stays in view when the table is long.

Empty, loading and error are designed too: a dashboard on its first day has no data, and that's the day it's judged. Show what will be here, with the action that brings the first number.

<!-- Sources, in our own words: unslop by Damir Sokolovsky (github.com/heydamir/unslop, CC BY 4.0, changed), Miksadev's rules. -->
