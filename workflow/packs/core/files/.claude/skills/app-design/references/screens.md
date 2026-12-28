# Screens and what opens where

## What opens where

| It is | Open it in |
|---|---|
| Something with its own content, to read, share or come back to | **A page,** on the web with its own address |
| A short edit or a look at one row, while the list stays in view | **A side panel:** it slides in from the right over the page, and the page goes dark behind it. In every style the same. On the web with an address too, so refresh and back work |
| A long form, or several steps | **A page** |
| One question that must be answered now: delete, leave without saving | **A small window in the middle:** the question, one sentence, two buttons. As soon as it has fields or a list, it's a side panel |
| A few choices about one thing | **A menu or a popover** next to it |
| One value: a name, a phone number | **In place:** click it, change it, Save and Cancel next to it (Enter and Escape do the same) |

**Both kinds work the same way, whatever the style:**
- **They never push or squeeze the page.** Nothing behind them moves, so people find it where they left it.
- The page behind is off: no clicks, no Tab, no scrolling. A click on the dark, Escape and the cross close, and the focus goes back to what opened it.
- **A form with something in it asks before it closes:** "Throw away this repair?" An empty one just closes.
- That question is the only thing that may stand over a panel. The page isn't darkened a second time, and Escape closes only the question.

Never a dialog over a dialog. **On a phone the size decides,** and there are three:

| It is | On a phone |
|---|---|
| Whatever is a side panel on a large screen: details, a form | **The whole screen,** edge to edge, with the title and the cross on top and the main button at the bottom |
| Short, with something to read or choose: a deletion, notifications, the account, a few choices, a message to support | **A drawer from the bottom,** near the thumb, 12 px from the three edges, the page dark behind. It goes away with a pull down, a tap on the dark, its handle and Escape, and that always means "no". When the keyboard opens, it stands above it |
| One line and two short answers, asked while people type: "Throw away this repair?" | **A small window in the middle,** at most 320 px wide |

So on a phone there are no menus or popovers hanging from the top bar: they're drawers. What was being written in a drawer is still there when it's opened again.

**What opens is solid, without a dark line around it.** The dark page already sets it apart; on a large screen a menu has a light line. No see-through or blurred cards, and no words standing on the darkened page without a surface of their own: only the dark behind is see-through. In dark mode the card is one step lighter than the page, or its edge can't be seen. A native app opens the same things its platform's way (`platforms/`).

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
- One column. Labels above the fields.
- **What belongs together stands together, and it's measured:** about 6 px from a label to its field, 12 to 16 between fields of one thing, 32 or more between things. Each thing has a heading larger than the labels in it: Customer (name, phone), Bicycle (kind, photo), What to do. The same in details: the phone number is with the customer, not with the state and the date.
- **No empty line waits under a field for its error.** It pulls the fields apart, and a label ends up nearer to the wrong field.
- **Must be filled in: a star after the label,** and one line at the top that says what it means.
- **More than about ten fields: steps,** one group at a time. All steps are listed with their names and which are done; people go back to any of them without losing a word, and see everything together before sending. What's typed is kept if they leave.
- As few fields as the job needs. Choose what's known, suggest what's likely, say why something is asked when it isn't obvious.
- The error is in the label's line, on the right, so nothing moves when it comes. It shows after leaving it and on sending, and goes the moment it's fixed; a field that's right gets a tick (`speed.md`, S6). On sending, focus goes to the first one. Nothing typed is ever lost.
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
- **The bottom right corner is for chat support.** Nothing else floats there, no main button and no toasts: those come at the bottom in the middle, and make room when the chat is open. **On a phone that corner is for the plus** (*Where the main action is*), and support is an icon in the top bar, because people need it rarely.

## Deleting

| What | How |
|---|---|
| **One thing** (a client, a booking) | It asks, with the name: "Delete Ana Ilić?" Then a toast: "Ana Ilić deleted. **Undo**" |
| **A lot, or something others depend on** (a workspace, a project with everything in it) | It says what goes with it, and people type the name to confirm. If there's no way back, it says so |
| **A filter, a tag, a line not saved yet** | Just goes. That isn't deleting |

Undo has to be real: the data is only marked as deleted until the time is up.

## Where the main action is

- **It belongs to one screen** (New client, on Clients): top right, in line with the title.
- **It's what the whole app is about** (New booking): at the top of the sidebar, on every screen. **On a phone** a plus, in one of two places the style decides: in the bottom right corner above the bar, under the thumb, or in the middle of the bar when the style's bar is made of joined, equally wide fields. In both it keeps its distance from the edges, the cross stands exactly in the middle of it, and the end of the page scrolls clear of it.
- **One such action:** the plus opens it at once, with nothing in between. In the corner the button also says it ("New repair +"), and when people scroll only the plus stays, in the same place. In the bar it's the plus alone.
- **Several such actions** (New repair, Hand over, Order a part): one plus, and **not a menu or a popover.** The page goes dark and each action comes out of the button as a thing of its own: a picture of what it's about, its name, and one short line that's true now ("4 running low"). The most frequent one is nearest to the thumb. Two to four of them, never more. The plus becomes the cross in the same place. How they look and lie comes from the app's style. One with nothing to do now stays, turned off, and says why.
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
