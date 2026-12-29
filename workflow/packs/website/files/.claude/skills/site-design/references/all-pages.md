# All pages first: seen, approved, locked

An Astro website is finished to look at before anything in it works. Every page is built in the site's own code, plain Astro, HTML and CSS, with the final words. The owner sees all of them at once on seven sizes, says what to change, and says yes. Then the design is locked, and forms, bookings, the CMS and analytics are connected behind it. Nothing is drawn twice.

| | What | Who says it's right |
|---|---|---|
| 1 | The design system (`design-system.md`) and one finished page | The owner |
| 2 | **Every other page, all at the same time** | The checks |
| 3 | `/all-pages`: everything next to each other | **The owner's eye.** They say it in the chat, you change it |
| 4 | The lock | A program, from then on |
| 5 | Connecting | Tests, and a verifier for everything that's sent or saved |

## 1. How a page is built before it works

- **Plain Astro:** `.astro` files, HTML and the tokens. **No React and no other framework,** and no island, not even for a menu, an accordion or a dialog: the recipes in `site-components` need only HTML, CSS and a short script.
- **One agent, one page** (or one long page's sections). The shared files come first, in one task: the route table, the interface words, header, footer, and the components two pages use. After that no two agents write the same file.
- **The words are final,** in every language, from the content files (`site-content`). The owner approves them here, together with the look. `node .claude/tooling/design-check.mjs words` finds nothing.
- **Nothing is connected:** no form action, no database, no CMS, no analytics, no outside script. What will come from there is drawn as it will look:

| Later it's | Now it's |
|---|---|
| A form that sends | The whole form, with every state on the page's own address: `/contact`, `/thanks`, `/message-not-sent`, and the errors next to the fields |
| A booking calendar, a map, a video | What a visitor sees before pressing: the picture or the frame at its final size, and the button |
| Posts and case studies from a CMS | Two or three real ones as content files, with the longest title they'll have |
| Comments, reviews | How none looks, and how three look. Never an invented person |

- **Seven sizes:** 1920, 1440, 1240, 991, 768, 486 and 360 px. Letters and spaces grow evenly between them (the `clamp()` tokens), so a page needs a breakpoint only where its layout changes.
- Before handing over: the UI check on the page, and the design check (`design-quality` → `style.md`, 2).

## 2. The page with all pages

Only in development. A build leaves it out by itself, because there it has no address.

```astro file=src/pages/[preview].astro
---
// Every page next to each other, on the seven sizes. Only while developing: in a build this file makes no page.
import { ROUTES } from '@/i18n/routes';
import '@/styles/global.css';

export const getStaticPaths = () => (import.meta.env.DEV ? [{ params: { preview: 'all-pages' } }] : []);

const SIZES = [
  { name: 'Big desktop', width: 1920, height: 1080 },
  { name: 'Desktop', width: 1440, height: 900 },
  { name: 'Laptop', width: 1240, height: 780 },
  { name: 'Tablet on its side', width: 991, height: 744 },
  { name: 'Tablet', width: 768, height: 1024 },
  { name: 'Large phone', width: 486, height: 900 },
  { name: 'Phone', width: 360, height: 800 },
];
// Pages without a place in the route table: add them here
const MORE = ['/thanks', '/message-not-sent', '/404'];
const pages = [...new Set([...Object.values(ROUTES).flatMap((addresses) => Object.values(addresses) as string[]), ...MORE])];
---

<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>All pages</title>
  </head>
  <body>
    <main id="main" class="c-board">
      <h1 class="text-title">All pages</h1>
      <form class="c-choose">
        <label>
          Page
          <select name="page">
            <option value="">All of them</option>
            {pages.map((page) => (
              <option value={page}>{page}</option>
            ))}
          </select>
        </label>
        <label>
          Size
          <select name="size">
            <option value="">All seven</option>
            {SIZES.map(({ name, width }) => (
              <option value={width} selected={width === 1440}>
                {name}, {width} px
              </option>
            ))}
          </select>
        </label>
      </form>
      <div class="c-wall">
        {pages.flatMap((page) =>
          SIZES.map(({ name, width, height }) => (
            <figure hidden data-page={page} data-size={width} data-height={height}>
              <figcaption>
                <a href={page} target="_blank" rel="noopener">
                  {page}
                </a>
                {name}, {width} px
              </figcaption>
              <div class="c-frame">
                <iframe title={`${page}, ${width} px`} data-src={page} />
              </div>
            </figure>
          )),
        )}
      </div>
    </main>
    <script>
      const form = document.querySelector('form')!;
      const figures = [...document.querySelectorAll('figure')];

      /** Every frame is as wide as the real window and drawn smaller, so the page inside answers to its own size. */
      function fit() {
        for (const figure of figures.filter((one) => !one.hidden)) {
          const width = Number(figure.dataset['size']);
          figure.style.setProperty('--w', `${width}px`);
          figure.style.setProperty('--h', `${figure.dataset['height']}px`);
          figure.style.setProperty('--scale', String(figure.clientWidth / width));
        }
      }
      function show() {
        const chosen = new FormData(form);
        const [page, size] = [chosen.get('page'), chosen.get('size')];
        for (const figure of figures) {
          figure.hidden = Boolean((page && figure.dataset['page'] !== page) || (size && figure.dataset['size'] !== size));
          const inside = figure.querySelector('iframe')!;
          // A page is opened when it's first shown, so the seven sizes of every page don't load at once.
          if (!figure.hidden && !inside.src) inside.src = inside.dataset['src']!;
        }
        fit();
      }
      form.addEventListener('change', show);
      window.addEventListener('resize', fit);
      show();
    </script>
    <style>
      .c-board {
        padding: 2rem;
      }
      .c-choose {
        display: flex;
        flex-wrap: wrap;
        gap: 1rem 2rem;
        margin-block: 1rem 2rem;
      }
      .c-choose select {
        display: block;
        min-height: 2.75rem;
        padding-inline: 0.75rem;
        border: 1px solid currentcolor;
      }
      .c-wall {
        display: flex;
        flex-wrap: wrap;
        gap: 2.5rem 2rem;
      }
      figure {
        width: min(100%, 40rem, var(--w));
      }
      figcaption {
        display: flex;
        justify-content: space-between;
        margin-bottom: 0.5rem;
      }
      .c-frame {
        height: calc(var(--h) * var(--scale));
        overflow: hidden;
        outline: 1px solid currentcolor;
      }
      .c-frame iframe {
        width: var(--w);
        height: var(--h);
        border: 0;
        transform: scale(var(--scale));
        transform-origin: 0 0;
      }
    </style>
  </body>
</html>
```

Open `/all-pages` for the owner and say: every page is here, scroll in each one, choose a size or a page on top, and tell me what you'd change, also in the words. Change it while they look. **Nobody else judges it,** and there's no second round of agents after their yes.

## 3. The lock

On the owner's yes: write the date into `docs/design/README.md`, then take the pictures the site is held to from now on, `pnpm design:lock`, and commit them.

```ts file=tests/e2e/locked.spec.ts
import { existsSync } from 'node:fs';
import { ROUTES } from '../../src/i18n/routes';
import { expect, test } from './site';

/** The design the owner said yes to. Three sizes hold it, because everything between them grows evenly. */
const LOCKED = 'docs/design/locked';
const SIZES = [
  { width: 1440, height: 900 },
  { width: 768, height: 1024 },
  { width: 360, height: 800 },
];
const pages = Object.values(ROUTES).flatMap((addresses) => Object.values(addresses) as string[]);

test.describe('the approved design', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'desktop', 'the sizes are chosen here');
    test.skip(!!process.env['CI'], 'another computer draws letters a little differently');
    test.skip(!['all', 'changed'].includes(info.config.updateSnapshots) && !existsSync(LOCKED), 'not approved yet: pnpm design:lock');
  });

  for (const path of pages) {
    for (const size of SIZES) {
      test(`${path} at ${size.width} px is still the same`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(path);
        // Down the page and back, so what arrives on scroll and lazy pictures are there.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += innerHeight) {
            scrollTo(0, y);
            await new Promise((done) => setTimeout(done, 60));
          }
          scrollTo(0, 0);
          await document.fonts.ready;
        });
        const name = `${path === '/' ? 'home' : path.slice(1).replaceAll('/', '-')}-${size.width}.png`;
        // Playwright's own tolerance lets a paler color through. This one doesn't.
        await expect(page).toHaveScreenshot(name, { fullPage: true, animations: 'disabled', threshold: 0.02, mask: [page.locator('[data-live]')] });
      });
    }
  }
});
```

- **Scripts:** `"design:lock": "playwright test locked --project=desktop --update-snapshots"`. In `playwright.config.ts`: `snapshotPathTemplate: 'docs/design/locked/{arg}{ext}'`.
- **`data-live`** marks what's different on every visit (the newest posts, a count). Nothing else.
- `pnpm test:e2e` compares by itself. **A difference is fixed in the code, never by taking new pictures.** Only a change the owner asked for and saw on `/all-pages` gets `pnpm design:lock` again.

## 4. Connecting

A task that connects something names the page, and changes neither its markup's look nor its words. Its criteria are about what happens: sent, saved, emailed, refused, twice in a row, without scripts. Its own verifier checks that (AGENTS.md § 3, **Who verifies what**), and the lock checks that the page still looks the same.
