# Screens and what opens where

## What opens where

| It is | Open it in |
|---|---|
| Something with its own content, to read, share or come back to | **A page,** on the web with its own address |
| A short edit or a look at one row, while the list stays in view | **A side panel:** it slides in from the right and the rest goes darker. On the web with an address too, so refresh and back work |
| A long form, or several steps | **A page** |
| One question that must be answered now: delete, leave without saving | **The same panel from the side** when the app opens its details there, so people learn one way. Otherwise a dialog in the middle |
| A few choices about one thing | **A menu or a popover** next to it |
| One value: a name, a phone number | **In place:** click it, change it, Save and Cancel next to it (Enter and Escape do the same) |

Never a dialog over a dialog. On phones a side panel covers the whole screen and has a clear way back. A native app opens the same things its platform's way (`platforms/`).

## The kinds of screens

**A list**
- What identifies a row comes first, then state, then the rest. Numbers to the right, digits of equal width. The whole row opens it, and the name is a real link.
- Search and filters in one line above. They're still there after coming back (on the web they're in the address, so they can be shared). Active filters are visible and one click clears them.
- **Pressing a row** opens a panel beside the list; a page when there's a lot in it.
- Row actions: one visible, the rest behind “…”. Several rows selected: a bar with what can be done and how many.
- **More than about 50 rows: pages,** with how many there are. Arrow, first pages, “…”, last page, arrow: `‹ 1 2 3 … 40 ›`, and in the middle `‹ 1 … 7 8 9 … 40 ›`. “…” is a button: a small field opens and people type the page they want.

**A detail**
- The name, the state and the main action are at the top. What people come for is first, history is last.
- **One value** is changed where it stands. It's never saved just because people clicked elsewhere.
- **Many values** (settings, a profile): the page itself is the form. As soon as something changes, a bar with Save and Cancel stays in view at the bottom, so nobody scrolls to save.

**A form**
- One column. Labels above the fields. Related fields together, with a small heading.
- **Must be filled in: a star after the label,** and one line at the top that says what it means.
- **More than about ten fields: steps,** one group at a time. All steps are listed with their names and which are done; people go back to any of them without losing a word, and see everything together before sending. What's typed is kept if they leave.
- As few fields as the job needs. Choose what's known, suggest what's likely, say why something is asked when it isn't obvious.
- The error is next to the field, after leaving it and on sending, and goes the moment it's fixed; a field that's right gets a tick (`speed.md`, S6). On sending, focus goes to the first one. Nothing typed is ever lost.
- The button says what happens and shows that it's working. Leaving with changes asks first.
- A field is as wide as what goes into it: a postcode isn't as wide as an address.

**Settings**
- Grouped by what they're about, one group per page. Each says what it changes, in one line.
- A switch works at once and says so. Fields are saved with a button (**A detail**, above). Never mix the two in one group.
- Dangerous things are at the end, apart.

**Sign-in**
- The brand, one short line, the form, and beside it a picture of the app's world (`taste.md`, 5). A sentence from a customer may stand on it: **only a real one, with a real name,** otherwise none. No bars above and below with lines: only the form and the picture. Google first when their users have it.
- **"Continue with Google", Apple, Microsoft and others carry the company's real logo,** in its own colors and proportions, from the company's own sign-in guidelines, and the button follows what they ask for. Never a letter in a circle, an icon in our color or a logo from memory. Apple's is one color: black on light, white on dark. An icon pack often has none, or a wrong one.
- **The password can be pasted and shown.** The button in the field changes with what it does: an eye while the password is hidden, a crossed-out eye while it's shown, and its label with it ("Show password", "Hide password"). The typed text and the place of the cursor stay. A test presses it twice.
- The error doesn't say whether the address exists. "Forgot password" is next to the password. After sign-in people land where they were going.

**The first run:** `marketing` → `references/signup.md`. The empty main screen says what goes here and has one button for it. That's enough for most apps. When the main job can't be understood from the screen: a short tour, three to five stops, that can be skipped and found again under Help. Harder than that: a short film (`taste.md`, 5).

**The first screen after signing in** is the overview from the map. What's on it is this owner's decision: today's work for one, numbers for another.

## Four more states

| State | What's there |
|---|---|
| **Loading** | A skeleton with the final layout. Nothing under 0.3 s. Longer than five seconds: what's being done, step by step (`taste.md`, 6) |
| **Empty** | Never used: a drawing of its own (`taste.md`), one sentence and the button that starts it. Nothing matches: what was searched, and a way to clear it. All done: say so |
| **Error** | What didn't work, what's safe, one button to try again. The rest of the screen keeps working |
| **No access** | Who can give it. What somebody may never use isn't shown at all |

## Done

- **Everything that changes something says so, twice:** a small message (toast) with what happened, and the changed row lights up for a moment. Several at once become one: "3 bookings moved". Opening, filtering and sorting need no message.
- A toast stays about 5 seconds, 10 with Undo, and longer while the pointer or focus is on it. A screen reader hears it. An error doesn't disappear by itself, and what must not be missed isn't a toast: it stays on the page.
- **The bottom right corner is for chat support.** Nothing else floats there, no main button and no toasts: those come at the bottom in the middle, and make room when the chat is open. On a phone the support button stands above the bar and steps aside while people scroll down to read.

## Deleting

| What | How |
|---|---|
| **One thing** (a client, a booking) | It asks, with the name: "Delete Ana Ilić?" Then a toast: "Ana Ilić deleted. **Undo**" |
| **A lot, or something others depend on** (a workspace, a project with everything in it) | It says what goes with it, and people type the name to confirm. If there's no way back, it says so |
| **A filter, a tag, a line not saved yet** | Just goes. That isn't deleting |

Undo has to be real: the data is only marked as deleted until the time is up.

## Where the main action is

- **It belongs to one screen** (New client, on Clients): top right, in line with the title.
- **It's what the whole app is about** (New booking): at the top of the sidebar, on every screen. **On a phone** a plus in the middle of the bottom bar, near the thumb. When there are several such actions and none is the one: a plus at the top right that opens them as a short menu.
- An icon in a button only when the word alone isn't clear, or there's no room for the word.
- **The path above the title** (Clients / Ana Ilić / Visits) only from the third level. Before that, a link back.

## An app used all day

One field that finds everything and does everything, on Ctrl or ⌘ and K, and shortcuts for the most frequent actions, shown in the menus. Other apps don't need it.

## Phones

- **A table becomes a list:** the name and the state on top, two facts below, the action at the end. **When people need more than those to decide, cards.** The owner sees it with real data among the first screens and says which facts they need. Never a table that scrolls sideways as the only way.
- **Nothing to press touches the bottom edge:** page numbers, buttons and the bar keep their distance, with the phone's safe area added. The page scrolls until its last row is above the bar.
- Two to five main places: a bar at the bottom. More: a menu that opens, with the most used one always visible.
- The main action is within a thumb's reach. Fields bring up the right keyboard and accept what the phone suggests.
- Hover shows nothing that can't be reached by tapping.
