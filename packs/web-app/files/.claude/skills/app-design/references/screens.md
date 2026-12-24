# Screens and what opens where

## What opens where

| It is | Open it in |
|---|---|
| Something with its own content, to read, share or come back to | **A page,** with its own address |
| A short edit or a look at one row, while the list stays in view | **A side panel** (`Sheet`), with an address too, so refresh and back work |
| A long form, or several steps | **A page** |
| One question that must be answered now: delete, leave without saving | **A dialog** (`AlertDialog`) |
| A few choices about one thing | **A menu or a popover** next to it |
| One value in a row | **In place,** saved on Enter or when leaving the field |

Never a dialog over a dialog. On phones a side panel covers the whole screen and has a clear way back.

## The kinds of screens

**A list**
- What identifies a row comes first, then state, then the rest. Numbers to the right, with `tabular-nums`. The whole row opens it, and the name is a real link.
- Search and filters above, in the address, so they survive a refresh and can be shared. Active filters are visible and one click clears them.
- Row actions: one or two visible, the rest in a menu. Several rows selected: a bar with what can be done and how many.
- More than about 50 rows: pages, or loading more with the count shown.

**A detail**
- The name, the state and the main action are at the top. What people come for is first, history is last.
- An edit stays where the value is. No separate copy of the page full of fields.

**A form**
- One column. Labels above the fields. Related fields together, with a small heading.
- As few fields as the job needs. Choose what's known, suggest what's likely, say why something is asked when it isn't obvious.
- The error is next to the field, after leaving it and on sending, and focus goes to the first one. Nothing typed is ever lost.
- The button says what happens and shows that it's working. Leaving with changes asks first.
- A field is as wide as what goes into it: a postcode isn't as wide as an address.

**Settings**
- Grouped by what they're about, one group per page. Each says what it changes, in one line.
- A switch works at once and says so. Fields are saved with a button. Never mix the two in one group.
- Dangerous things are at the end, apart.

**Sign-in**
- The brand, one short line, the form. Password can be shown and pasted. Google first when their users have it.
- The error doesn't say whether the address exists. "Forgot password" is next to the password. After sign-in people land where they were going.

**The first run:** `marketing` → `references/signup.md`. No tour by default: the empty main screen says what goes here and has one button for it.

## Four more states

| State | What's there |
|---|---|
| **Loading** | A skeleton with the final layout (`skeleton-loading`). Nothing under 0.3 s |
| **Empty** | Never used: what will be here and the button that starts it. Nothing matches: what was searched, and a way to clear it. All done: say so |
| **Error** | What didn't work, what's safe, one button to try again. The rest of the screen keeps working |
| **No access** | Who can give it. What somebody may never use isn't shown at all |

## Done

- A small message (toast) says what happened, with undo where that's possible. What must not be missed isn't a toast: it stays on the page.
- **Undo beats "Are you sure?"** Ask only about what can't be undone, and name the thing in the question.

## Phones

- **A table becomes a list:** the name and the state on top, two facts below, the action at the end. Never a table that scrolls sideways as the only way.
- Two to five main places: a bar at the bottom. More: a menu that opens, with the most used one always visible.
- The main action is within a thumb's reach. Fields bring up the right keyboard (`inputMode`, `autoComplete`).
- Hover shows nothing that can't be reached by tapping.
