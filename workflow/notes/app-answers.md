# What the owner wants in web apps

Answers from 2026-12-25 to the 40 questions in `app-questions.html`, shortened. They're the defaults in `packs/core/files/.claude/skills/app-design/`, for apps without a design. Where an answer was "it depends", the last column says what was chosen as the start.

| # | Question | The owner's answer | Chosen as the start |
|---|---|---|---|
| 1 | Navigation, eight places | Sidebar with words that collapses to icons | |
| 2 | Three or four places | Sidebar, they can become eight; or decide on the map | Sidebar |
| 3 | Sidebar background | Depends on the design; a slightly different color is a good default, dark is good too | A slightly different color |
| 4 | Icons in it | Small, at a precise distance; tooltips when collapsed; groups; unimportant places can go without | Without an icon: under "More", because a collapsed sidebar shows only icons |
| 5 | Very wide screen | Fills everything | Text that's read and fields keep their width |
| 6 | Main action | The app's core action at the top of the sidebar, a screen's own top right. Bottom right is for chat support | Toasts at the bottom in the middle |
| 7 | Path above the title | From three levels | |
| 8 | Cards | A step lighter, no border unless the app is monochromatic; the softest shadow, 8%, 16% on hover | Changed the same day by the taste answers (27): flat, no shadow, unless the look is built on depth. The hover only on cards that can be clicked |
| 9, 14 | Corners, font | From the personality; three fonts to choose from | |
| 10, 11 | Color, main button | Gray surfaces, the brand's color on the main action and what's selected | |
| 12 | Second button | An outline | Also next to a filled one, unlike on websites |
| 13 | Dark mode | Ask the user | Asked once, with the brand sheet |
| 15, 17 | Table text, density | 14 px, 44 px rows | |
| 16 | Icons in buttons | Only when needed | |
| 18 | Rows | A line, or every second row darker, by the look; leaning to the line | Line; darker rows with many columns or an open look |
| 19, 20, 21 | A row, its actions, filters | Panel beside the list; one visible and "…"; one line above | |
| 22 | 2,000 rows | Pages: arrows, first pages, "…", last; "…" lets people type a page | From about 50 rows |
| 23 | States | A word on a light color | |
| 24 | Table on a phone | A list, sometimes cards; check with the user | Asked with the first screens, where they see real data |
| 25 | Changing one value | Needs a save button; not sure where. A small save that's always near, with a toast | One value in place with Save; many values: a save bar that stays in view |
| 26, 28, 29, 30 | Labels, mistakes, saving, making new | Above; on leaving the field; switches at once and fields with a button; short in a panel, long on a page | |
| 27 | 15 fields | Steps, easy to move between, with what was done in each | From about ten fields |
| 31 | Must be filled in | A star | |
| 32 | Deleting | Ask, then a toast with undo; type the name for the sensitive ones | |
| 33 | It worked | A message and the row lights up | |
| 34 | Loading | Skeletons | |
| 35 | Empty | A drawing, a sentence, a button | |
| 36 | First screen | The overview, decided with the user | On the map |
| 37 | First time | Usually no tour; a small one for a complex app, or a film | |
| 38 | Movement | Short | |
| 39 | ⌘K | Only in apps used all day | |
| 40 | Number card | With a small chart | Only with real history |

**Likes:** Asana: compact, easy to scan, works as well on a phone, small interactions, the unicorn when a task is done. ClickUp for what it can do, but it's too crowded.

**Doesn't like:** Jira. Loaders that block the view, no skeletons, no instant updates, no animation, slow and dated apps, colors that belong to nothing, borders on cards, needless dividers, gradients, serif fonts, things that can't be edited. An app without a soul.

**Always does:** its own drawings for empty screens and 404 (SVG, CSS animation, Lottie), ready icons only for small ones, a message for every action, instant updates, and a **taste layer**: one thing only this app has, like a mascot whose eyes follow the pointer or a duck that slides when the phone is tilted.
