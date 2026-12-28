# Feeling fast: ten rules

An app feels as fast as it answers, not as fast as the server is. The code is for the web with React 19; elsewhere keep the behavior. The project's own components and libraries come first.

**Each rule has a place where it's right and one where it's wrong.** It's met when its **Done when** passes on a slow network (the test at the end), not when the code is there.

Order when an app has none of them: S2 and S5 on every screen, then the forms (S6, S7, S8), then S9 and S10, then S1, S3 and S4, which need something from the server.

## Waiting

**S1. A wait with several steps shows the steps.** Not a bare spinner: "Checking your calendar", ticked when it's done, then the next one, with a count when there is one ("21 of 40"). Done steps stay, quieter. Results replace the list the moment they arrive.
*For* search across sources, AI answers, imports, setting up. *Not for* less than a second.
**The steps are real,** sent by the job itself. When the server sends none: one true sentence. Never an invented count, never a finished result held back.
*Done when* every step on the screen matches work that's really going on.

**S2. Every button changes within 0.1 s of the press,** before any answer from the server. No exceptions.
- Pressed (`motion.md`, M1), then the word itself: Save → Saving → Saved. The button keeps its width.
- Failed exists too: "Try again", and why.
- A second press while it works sends nothing.
*Done when* on a slow network the new state is there within 0.1 s, and a double click sends one request.

```tsx
const [pending, start] = useTransition();
const [state, setState] = useState<"idle" | "saved" | "failed">("idle");
const press = () => start(async () => {
  try { await save(); setState("saved"); } catch { setState("failed"); }
});
<button onClick={press} disabled={pending} aria-busy={pending}>
  {pending ? "Saving" : state === "saved" ? "Saved" : state === "failed" ? "Try again" : "Save"}
</button>
```

**S3. A long wait that can be measured has a bar and the time left,** in plain words above it: "about 20 seconds left". From real progress, smoothed so it doesn't jump. Under 5%: "Estimating". It ends in a clear "done".
*For* exports, uploads, large imports. *Not for* progress nobody knows: that's S1.
*Done when* the bar never goes back, and the time is roughly right on a slow and on a fast connection.

**S4. What almost always succeeds is shown first and sent after:** a message, a like, a switch, a new name, a new order, a quantity. The field is empty again at once, and "Delivered" comes quietly later.
**If it fails: the old state comes back, a message says so, and what was typed is in the field again.** Without this part the rule isn't allowed.
*Not for* payments, orders, bookings, limited stock, a delete with no way back.
*Done when* with the request made to fail, the screen goes back, an error shows and no typed word is lost. (React: `useOptimistic`; the web app template has the `optimistic-ui` skill.)

**S5. While content loads, gray shapes stand exactly where it will be:** the same sizes and places for the picture, the icon and each line of text. Pictures have their space from the start (`width` and `height`, or `aspect-ratio`). The content fades in over them without moving.
*Not for* what's there almost at once (a gray flash is worse than nothing; wait about 0.3 s), what was already loaded once, or a button's answer (S2).
*Done when* nothing shifts as the content arrives. Compare the two in one place: a changed screen changes its skeleton.

## Filling in and choosing

**S6. A field is checked when people leave it,** not while they first type and not only at the end. Once it was wrong, it's checked with every key, so the error goes the moment it's right. A few words next to the field's label: "Missing a dot, like in .com". There it needs no empty line kept free and moves nothing. A tick on what's right. `aria-invalid` and `aria-describedby`; the server checks everything again.
*Not for* an empty field people only passed through: "required" waits for sending.
*Done when* a wrong address shows its error on leaving, loses it when fixed, and never shows it during the first typing.

**S7. Any sensible way of writing is accepted, and we tidy it up:** spaces, dashes, brackets and country codes in a phone number, spaces in a card number or an IBAN, a space after an email. One clean form is saved, a readable one is shown, on leaving the field. The right keyboard and autofill (`type="tel"`, `autocomplete="tel"`). The country is the user's, not America.
*Ask* when it can mean two things: 03/04/2026.
*Done when* `064 123 4567`, `+381641234567` and `064/123-4567` are saved as the same number.

**S8. The best choice for most people is already chosen,** clearly marked, and the main button works. What they chose last time comes before our default. The others stay in view.
*Never chosen for them:* consent, cookies, anything that costs extra. "Most popular" only when it's true.
*Done when* somebody who agrees finishes the step with one press.

**S9. The three most used first, the rest behind "More".** From real use, or a guess marked in the report. It opens in the same place, the first three stay where they are, and the button says how many more ("6 more", `aria-expanded`).
*Not for* four or five: show them all. *Never hidden:* a price, a fee, an error, a required field.
*Done when* everything hidden is one press away, also with the keyboard.

**S10. Offer it, don't make them remember.** An empty search lists the last few searches when it's focused, and a press fills it and searches. No history yet: common searches or groups. People can clear it.
*Not for* a shared computer or a sensitive history.
*Done when* a repeated search takes two presses and no typing.

## The test on a slow network

Part of the self-check and of the verification for every screen that loads or sends something. In the throwaway script (`proof-ladder`), with the app's own addresses and names:

```ts
let sent = 0;
await page.route("**/*", async (route) => {               // everything that changes something is slow
  if (route.request().method() === "GET") return route.continue();
  sent += 1;
  await new Promise((r) => setTimeout(r, 1500));
  await route.continue();
});
const button = page.getByTestId("save");                  // not by its word: the word changes
const before = await button.innerText();
await button.dblclick();
await page.waitForTimeout(100);
expect(await button.innerText()).not.toBe(before);        // S2: it answered
await page.waitForTimeout(2000);
expect(sent).toBe(1);                                     // S2: sent once

await page.unroute("**/*");                               // S4: now it fails
await page.route("**/*", (route) => (route.request().method() === "GET" ? route.continue() : route.abort()));
// do it again: the old state is back, the error is visible, the typed text is still there
```

And look at the skeleton (S5): a screenshot while it loads and one after, side by side.

<!-- Source, in our own words: the owner's handoff "UX speed rules", kept in workflow/notes/rules/ of the Loxper repository. -->
