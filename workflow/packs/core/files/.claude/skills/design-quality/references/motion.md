# Movement: twenty rules

For everything that moves, in every style. A style chooses *what* it says with movement; these say when it may move, how long and how. The code is for the web. Elsewhere keep the behavior and write it in the platform's way.

**Start with the table in `.claude/rules/general/interface.md`.** M3, M6 and M7 take movement away and win over all the others. A rule is met when its **Done when** passes, not when the code is there.

## The shared values

Once, in the design tokens, before the first component:

```css
:root {
  --ease-out: cubic-bezier(0.22, 1, 0.36, 1);     /* appears, disappears */
  --ease-in-out: cubic-bezier(0.65, 0, 0.35, 1);  /* goes from one place to another */
  --press: 120ms;
  --pop: 180ms;   /* menus, tooltips, dialogs, icon swaps */
  --move: 280ms;  /* what travels: a side panel, a tab's mark */
}

/* "Reduce motion": fades stay, movement goes */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 1ms !important;
    animation-iteration-count: 1 !important;
    transition-property: opacity, color, background-color !important;
  }
}
```

A project that has these under other names keeps its names. **No other value may have one of these names, least of all a color** (`--press` for a pressed button): the browser then drops the whole movement without an error. With the Motion library also `<MotionConfig reducedMotion="user">`; a script that moves things asks `matchMedia` itself.

## When nothing moves

**M3. The next tooltip is there at once.** Only the first one waits and fades. While one is open, its neighbors open without a delay and without a fade; after the pointer has left the group, the delay is back. One provider for the whole app. In Radix: `delayDuration={400} skipDelayDuration={300}`, and the fade only on `data-state="delayed-open"`.
*Done when* sweeping across a toolbar never shows a gap without a tooltip.

**M6. The keyboard gets no movement.** Arrow keys in a list, a shortcut that changes tabs, opening a command menu: the change is instant. The highlight itself has no transition.
*Done when* the highlight stays exactly on the current item while an arrow key is held.

**M7. What happens dozens of times a day doesn't move.** Rows, links in a sidebar, tabs, a page opening: hover and selection are instant.
*Done when* the highlight is always under the pointer, however fast it goes down a list.

## Buttons and hover

**M1. A pressed button shrinks to 97%.** On the press, not on the release, and not when it's disabled. On a wide button or a card 97% moves the edges too far: 99%. A row in a list gets one step of color instead.
*Done when* pressing shows a small dip at once, and the text neither blurs nor wraps.

```css
.button { transition: scale var(--press) var(--ease-out); }
.button:active:not(:disabled) { scale: 0.97; }
```

**M8. Hover is listened for on something that stays still.** When hover lifts or tilts a thing, the still parent has the `:hover` and the child moves. Otherwise the thing leaves the pointer, loses hover, drops back, and flickers.
*Done when* the pointer can rest on the bottom edge and the thing lifts once.

```css
.card:hover .card-inner { translate: 0 -4px; }
```

**M9. Small buttons have at least 44 × 44 px to tap.** The icon may stay small: the area grows with a pseudo-element, so nothing around it moves. Two areas never overlap.
*Done when* a tap 8 px beside a 24 px icon works, and never presses its neighbor.

```css
.icon-button { position: relative; }
.icon-button::after {
  content: ""; position: absolute; top: 50%; left: 50%;
  width: 44px; height: 44px; translate: -50% -50%;
}
```

**M12. No hover on touch.** Hover styles are inside `@media (hover: hover) and (pointer: fine)`; a finger gets the pressed state from M1. Nothing people need is only on hover. Tailwind 4 does this for its own `hover:` classes, not for CSS written by hand.
*Done when* nothing stays lit after a tap on a real phone.

## Appearing and disappearing

**M2. Nothing grows from zero.** Menus, dialogs and messages start at 95% and transparent.
*Done when* no frame shows a tiny version of it.

**M4. It comes out of its button.** `transform-origin` is the corner or edge nearest to the button, also when the menu flips near the edge of the screen. The library knows the side (`var(--radix-popover-content-transform-origin)`, and the same for menus, selects and tooltips). A dialog in the middle has no button: it grows from its own center. A panel at the side slides in from its side.
*Done when* it seems to come out of its button on every side.

**M5. Short.** About 180 ms for menus, more for a longer way, always under 300. Only a rare flight across the screen (M17, M18) may take 450, and only something people came to watch, on a page that's read, may take longer: with the reason written next to it. Nobody waits for a movement before the next click.
*Done when* a search finds no longer one without a reason: `rg "duration-(3[1-9]|[4-9]\d)\d|(3[1-9]|[4-9]\d)\dms"`.

**M10. Ease-out, in both directions.** Closing uses the same curve as opening. Never ease-in: it's slow at the moment people look.
*Done when* no ease-in is left.

```css
.menu {
  transform-origin: top left; /* the side it opens from */
  transition: opacity var(--pop) var(--ease-out), scale var(--pop) var(--ease-out);
}
@starting-style { .menu { opacity: 0; scale: 0.95; } }
.menu[data-closing] { opacity: 0; scale: 0.95; }
```

## Going from one place to another

**M11. Ease-in-out for what's already on the screen:** a stepper, a slider, the mark under a tab, a new order. It sets off slowly and arrives slowly. Linear only for what turns or fills evenly: a spinner, measured progress.
*Done when* it starts and stops softly, and what appears still uses ease-out.

**M13. Our curves, not the browser's.** Two for the whole project, as shared values. Built-in `ease-in-out` is weak.
*Done when* no `cubic-bezier` is written outside the tokens.

**M20. No jump of a pixel.** Move with `transform` and `opacity`, never with width, height, top or left. If an edge still jumps when the movement starts or ends: `will-change: transform`, only on that element. It costs memory, and text in it has to stay sharp.
*Done when* played slowly, the edges don't shift at the start or the end.

## One thing replaces another

**M14. Two icons cross with a 2 px blur:** copy to a tick, play to pause, menu to close. Small things only; large blurred areas are slow on weak phones.
*Done when* stopped in the middle, it's one soft shape and not two outlines.

**M16. In the same spot.** The old one leaves the layout at once, so the new one doesn't stand next to it and then jump. One grid cell for both; with Motion `<AnimatePresence mode="popLayout" initial={false}>` in a positioned wrapper.
*Done when* the center of the icon never moves.

```css
.icons { display: inline-grid; }
.icons > * {
  grid-area: 1 / 1;
  transition: opacity var(--pop) var(--ease-out), filter var(--pop) var(--ease-out);
}
.icons > [data-hidden] { opacity: 0; filter: blur(2px); }
```

## Rare, happy moments

For the first success, the end of the day, something added to a cart. How loud they are is the style's decision (in an app `app-design` → `taste.md`), and M7 wins: not for what happens all day.

**M15. One after another,** about 70 ms apart, for three to five things that belong together. In a longer group only the first few. All of it under 350 ms, and people can click before it ends.
*Done when* the whole sequence is under 350 ms.

**M17. What flies goes in an arc:** sideways evenly, up and then down. Low for a short way. Panels and lists go straight.
*Done when* the path is one smooth curve that ends exactly on its target.

**M18. It grows on the way:** to about 1.3 at the middle, then back. With a shadow at the top only when the look has shadows; a flat one stays flat. A copy flies and the original stays. **It's saved at the start,** and the number changes when it lands.
*Done when* the thing is there even if the page is closed in mid-flight.

**M19. Digits roll** when a number changes because of something people just did: a total, a price, a counter. Digits of equal width, so nothing beside them shifts. A screen reader hears only the last number. Not for live data that changes by itself.
*Done when* the number keeps up with the control and the text next to it stands still.

## Before handing over

1. The UI check's **check 10** passes: it finds hover outside its media query, times over 300 ms, a time whose name is also a color, ease-in, buttons that don't answer a press, and movement that stays with "reduce motion" on.
2. By hand, because no tool sees it: M2, M4 and M16 at a tenth of the speed (the browser's Animations panel), M3 and M7 with a fast pointer, M6 with a held arrow key.

<!-- Source, in our own words: the owner's handoff "Animation rules", kept in workflow/notes/rules/ of the Loxper repository. -->
