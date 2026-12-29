# The design system

One file of values, a handful of primitives, one page that shows them. Lean on purpose: every token and variant is used by a real page. Built in M01, before any section.

## 1. Tokens: `src/styles/global.css`

Tailwind's own palette and scales are switched off, so `bg-blue-500` doesn't exist and lint reports it. Only the project's names do. **The colors, fonts and corners below are placeholders: never ship them as a site's look.** They come from the design or, without one, from the approved brand sheet (`no-design.md`). Keep the names and the structure. The sizes, the space and the motion are good defaults until the design says otherwise.

```css file=src/styles/global.css
@import 'tailwindcss';

/* Hover styles exist only for a mouse or trackpad. A tap never leaves an element stuck in its hover state. */
@custom-variant hover {
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      @slot;
    }
  }
}

@theme {
  --color-*: initial;
  --font-*: initial;
  --text-*: initial;
  --radius-*: initial;
  --shadow-*: initial;
  --ease-*: initial;
  --breakpoint-*: initial;

  /* Color, second layer: named by job. Components use only these. Check the contrast of every pair once, here. */
  --color-page: var(--gray-0);
  --color-surface: var(--gray-50);
  --color-ink: var(--gray-900);
  --color-ink-soft: var(--gray-700);
  --color-ink-muted: var(--gray-600);
  --color-line: var(--gray-200);
  --color-quiet: var(--gray-100);
  --color-quiet-strong: var(--gray-200);
  --color-accent: var(--green-700);
  --color-accent-strong: var(--green-800);
  --color-on-accent: var(--gray-0);
  --color-error: var(--red-700);

  /* Type: one or two families, one scale. With one, both names point to it. clamp(phone, fluid, desktop). */
  --font-display: var(--font-display-file, Georgia), serif;
  --font-body: var(--font-body-file, system-ui), sans-serif;
  --text-small: 0.875rem;
  --text-control: 1rem;
  --text-body: clamp(1rem, 0.958rem + 0.185vw, 1.125rem);
  --text-lead: clamp(1.125rem, 1.083rem + 0.185vw, 1.25rem);
  --text-title: clamp(1.375rem, 1.25rem + 0.556vw, 1.75rem);
  --text-heading: clamp(2rem, 1.667rem + 1.48vw, 3rem);
  --text-display: clamp(2.5rem, 1.75rem + 3.33vw, 4.75rem);

  /* Space: Tailwind's scale from one step, plus the two values every section shares. */
  --spacing: 0.25rem;
  --spacing-gutter: clamp(1rem, 4.444vw, 4rem);
  --spacing-section: clamp(4rem, 3rem + 4.444vw, 7rem);
  --container-page: 82rem;
  --container-medium: 60rem;
  --container-reading: 42rem;

  /* Corners follow the style of the site: rounded isn't the default. */
  --radius-control: 0.25rem;
  --radius-card: 0.5rem;
  --shadow-raised: 0 1px 2px rgb(0 0 0 / 0.06), 0 12px 32px rgb(0 0 0 / 0.1);

  /* Motion: three times (react, open, arrive), and nothing else on the site. */
  --ease-out-soft: cubic-bezier(0.22, 1, 0.36, 1);
  --transition-duration-hover: 150ms;
  --transition-duration-open: 280ms;
  --transition-duration-reveal: 600ms;

  --breakpoint-sm: 40rem;
  --breakpoint-md: 48rem;
  --breakpoint-lg: 64rem;
  --breakpoint-xl: 80rem;
}

@layer base {
  /* Color, first layer: what each shade is. Nothing but the second layer uses these. */
  :root {
    --gray-0: oklch(1 0 0);
    --gray-50: oklch(0.965 0 0);
    --gray-100: oklch(0.925 0 0);
    --gray-200: oklch(0.87 0 0);
    --gray-600: oklch(0.5 0 0);
    --gray-700: oklch(0.41 0 0);
    --gray-900: oklch(0.21 0 0);
    --green-700: oklch(0.44 0.09 160);
    --green-800: oklch(0.36 0.08 160);
    --red-700: oklch(0.47 0.17 27);
  }

  :root {
    --header-height: 4.5rem;
    scroll-padding-top: calc(var(--header-height) + 1rem);
    scrollbar-gutter: stable;
  }

  /* The page behind an open menu or dialog never scrolls. */
  :root:has(dialog:modal) {
    overflow: hidden;
  }

  body {
    background: var(--color-page);
    color: var(--color-ink);
    font-family: var(--font-body);
    font-size: var(--text-body);
    line-height: 1.5;
    overflow-x: clip;
  }

  h1,
  h2,
  h3 {
    font-family: var(--font-display);
    line-height: 1.15;
    text-wrap: balance;
  }

  p {
    text-wrap: pretty;
  }

  /* Everything that reacts to a click shows it. */
  a[href],
  button,
  select,
  summary,
  label[for],
  [role='button'],
  input:is([type='checkbox'], [type='radio'], [type='submit'], [type='button'], [type='file'], [type='range']) {
    cursor: pointer;
  }

  /* And every button answers the press. A wide one dips less: active:scale-99. */
  :is(button, [role='button']):active:not(:disabled) {
    scale: 0.97;
  }

  :is(button, input, select, textarea):disabled,
  [aria-disabled='true'] {
    cursor: not-allowed;
  }

  :focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 3px;
  }

  @media (prefers-reduced-motion: no-preference) {
    :root {
      scroll-behavior: smooth;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }
}

/* The page's column: every section's content sits in one. */
@utility wrap {
  width: 100%;
  max-width: calc(var(--container-page) + 2 * var(--spacing-gutter));
  margin-inline: auto;
  padding-inline: var(--spacing-gutter);
}
```

**Variants need the token names too.** The helper that merges classes doesn't know the project's text sizes: without this file it reads `text-lead` as a color and silently drops `text-on-accent` next to it. Import `tv` from here, never from the package, and add a name here whenever a text size, radius or shadow is added.

```ts file=src/lib/variants.ts
import { createTV } from 'tailwind-variants/config';

export const tv = createTV({
  twMergeConfig: {
    extend: {
      theme: {
        text: ['small', 'control', 'body', 'lead', 'title', 'heading', 'display'],
        radius: ['control', 'card'],
        shadow: ['raised'],
        spacing: ['gutter', 'section'],
      },
    },
  },
});
```

- **What's meant to be read is at least 16 px on phones,** and form fields always are. `text-small` (14 px) is for buttons, the links in the desktop header, captions and other secondary lines. The UI check allows it in buttons and captions; another small line that's right to be small (a date, a legal line) is marked `data-ui-check="allow-small"`. A sentence never is.
- **Three widths:** `wrap` for the page (1312 px), `max-w-medium` (960) for a section with little in it, `max-w-reading` (672) for long text. No others.
- **60-30-10:** `page` and `surface` lead, a second color carries the headings or whole sections, `accent` is for what should be clicked. Add a token for the second color when the brand has one (`deep`, with `on-deep`).
- **Names say the job** (`ink`, `accent`, `surface`), so a rebrand changes values and no component.
- **No `clamp()`, hex, `rgb()` or font name anywhere else.** A computed value reaches CSS as a custom property: `style={{'--i': index}}`.
- **CSS of its own.** When utilities can't say it (a grid trick, a pseudo-element, `@starting-style`), a component writes plain CSS in its own `<style>` block, using the tokens. Those classes start with `c-`, so lint tells them from a typo.
- **A dark theme** only when the design has one or the owner asks: the job names stay and point to other shades.
- **Fonts** (`design-quality` skill, `fonts.md`, when there's no design) are self-hosted, one family or two, whichever suits the site, never three, with the character sets the languages need (č ć ž š đ need Latin Extended). Astro: its Fonts API, with `cssVariable: '--font-body-file'`. Next.js: `next/font`, with `variable: '--font-body-file'`.

## 2. Primitives: `src/components/ui/`

Start with what the pages need: `Button`, `Section` (tone, spacing, the `wrap` container), `Heading`, `Text`, `Icon`, `Tag`. `Text` with `size="small"` adds the UI check's mark by itself. Each takes a few props (`variant`, `tone`, `size`, `class`), written with `tv` from `src/lib/variants.ts`, and has every state designed: rest, hover, focus, pressed, disabled. Then the composites the design repeats: `Card`, `Accordion`, `Field`.

## 3. The page that shows it: `/design-system`

One route, `noindex`, left out of the sitemap and of production builds. It shows every color with its name and contrast, the type scale, spacing, every primitive in every state, and the motion values. The owner approves this page before the first section is built, and the UI check runs on it like on any page.

## 4. Record it

Tech.md § 3 gets a short table: the token groups, the primitives with their props, the breakpoints, the fonts and where their licenses are. AGENTS.md → Project-specific notes → **Design reference** points at `global.css` and `/design-system`.

## When a page needs something new

1. Look again: a token or variant that is close enough is the answer most of the time.
2. If the design truly has it, add it to the design system first (the token, the variant, the example on `/design-system`), in its own small task or as the first step of this one. Then use it.
3. If the design doesn't have it, it isn't built. Note it in the report's out-of-scope list.
