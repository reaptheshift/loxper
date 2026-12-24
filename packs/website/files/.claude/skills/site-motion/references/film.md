# A film of the product

A short silent recording that loads when it comes near, plays only while it's seen, can have chapters, and stops with one pause button for the whole page.

## Rules

- **One thing, from start to finish,** in 5 to 25 seconds, without sound, starting again by itself. The text next to it says what to look at.
- **Its first frame is the poster.** It stays when scripts are off, with reduced motion, or when a phone saving power doesn't allow playing. The `alt` says what happens in the film.
- **Phones get their own recording,** closer in, when there's text in the picture.
- MP4 (H.264), no sound track, under 4 MB, with a keyframe at the start of every chapter so the jumps are exact:
  `ffmpeg -i in.mov -an -c:v libx264 -crf 24 -pix_fmt yuv420p -movflags +faststart -force_key_frames 0,8.1 film.mp4`
- The script loads the whole file before it plays, which is why it must stay small. A content security policy needs `media-src 'self' blob:`.
- A film longer than ten seconds gets chapters: buttons that show which part is on and jump to it.
- **One pause for everything that moves by itself.** Any `<button data-pause>` on the page is the same switch, and a CSS animation that loops obeys it too.
- Films people came to watch, with sound, aren't this: they go to a streaming service (`site-components` skill, `sections.md`).

**Recording an app:** real-looking data from the customer's line of work, no personal data, a clean window at 1440 px or 390 px, slow and deliberate movements. Playwright's `recordVideo` with a scripted flow can be repeated when the app changes.

## Astro

The files are in `public/films/`, the posters in `src/assets/`. `labels` come from the interface words.

```astro file=src/components/composites/Film.astro
---
import type { ImageMetadata } from 'astro';
import { getImage, Image } from 'astro:assets';

interface Props {
  /** The film's first frame. It stays when the film can't or shouldn't play. */
  poster: ImageMetadata;
  src: string;
  /** What happens in the film. */
  alt: string;
  labels: { pause: string; play: string };
  /** The recording made for phones. */
  phone?: { poster: ImageMetadata; src: string };
  /** Where each part starts, in seconds. */
  chapters?: { at: number; label: string }[];
  /** True only on the first screen. */
  first?: boolean;
}

const { poster, src, alt, labels, phone, chapters = [], first = false } = Astro.props;
const phonePoster = phone && (await getImage({ src: phone.poster, format: 'webp' }));
---

<div data-film>
  <div class="relative overflow-hidden rounded-card">
    <picture>
      {phone && phonePoster && <source media="(max-width: 640px)" srcset={phonePoster.src} width={phone.poster.width} height={phone.poster.height} />}
      <Image src={poster} {alt} class="block h-auto w-full" loading={first ? 'eager' : 'lazy'} fetchpriority={first ? 'high' : 'auto'} />
    </picture>
    <video class="c-video" muted loop playsinline preload="none" aria-hidden="true" tabindex="-1" data-src={src} data-phone={phone?.src}></video>
    <button
      type="button"
      class="absolute right-4 bottom-4 flex size-11 items-center justify-center rounded-control bg-page text-ink transition-colors duration-hover hover:bg-quiet"
      aria-label={labels.pause}
      data-pause={labels.pause}
      data-play={labels.play}
      hidden
    >
      <span aria-hidden="true" class="c-pause"></span>
    </button>
  </div>
  {chapters.length > 0 && (
    <div class="mt-4 flex flex-wrap gap-2">
      {chapters.map((chapter) => (
        <button type="button" class="c-chapter min-h-11 rounded-control px-4 text-control transition-colors duration-hover hover:bg-quiet" data-at={chapter.at}>
          {chapter.label}
        </button>
      ))}
    </div>
  )}
</div>

<script>
  import '@/lib/film.ts';
</script>

<style>
  .c-video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0;
  }

  [data-film][data-plays] .c-video {
    opacity: 1;
  }

  /* Two bars while it moves, a triangle while it's still. */
  .c-pause {
    width: 0.875rem;
    height: 1rem;
    border-inline: 0.25rem solid currentColor;
  }

  :global([data-still]) .c-pause {
    border-inline: 0;
    background: currentColor;
    clip-path: polygon(0 0, 100% 50%, 0 100%);
  }

  @media (scripting: none) {
    .c-chapter {
      display: none;
    }
  }

  .c-chapter[aria-current='true'] {
    background: var(--color-quiet);
    box-shadow: inset 0 -2px var(--color-accent);
  }
</style>
```

```ts file=src/lib/film.ts
// Films play only while they're seen. One switch stops everything on the page that moves by itself.
const page = document.documentElement;
const pauses = document.querySelectorAll<HTMLButtonElement>('[data-pause]');
const films = [...document.querySelectorAll<HTMLElement>('[data-film]')].flatMap((root) => {
  const video = root.querySelector('video');
  return video ? [{ root, video, seen: false, asked: false }] : [];
});
type Film = (typeof films)[number];

// The whole file first: jumping to a chapter then works on every host, also one that can't send part of a file.
async function load(film: Film) {
  const { src = '', phone } = film.video.dataset;
  film.asked = true;
  try {
    const answer = await fetch((window.matchMedia('(max-width: 640px)').matches && phone) || src);
    if (!answer.ok) return;
    film.video.src = URL.createObjectURL(await answer.blob());
    run(film);
  } catch {
    // No connection: the poster stays, and the next time it's seen it's asked for again.
    film.asked = false;
  }
}

function run(film: Film) {
  const { root, video, seen } = film;
  if (!seen || 'still' in page.dataset) {
    video.pause();
    return;
  }
  if (!video.src) {
    if (!film.asked) void load(film);
    return;
  }
  // Refused by a phone that saves power, or paused before it started: the poster stays.
  video.play().then(
    () => root.setAttribute('data-plays', ''),
    () => undefined,
  );
}

function setStill(still: boolean) {
  page.toggleAttribute('data-still', still);
  for (const button of pauses) button.setAttribute('aria-label', (still ? button.dataset.play : button.dataset.pause) ?? '');
  films.forEach(run);
}

setStill(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
for (const button of pauses) {
  button.hidden = false;
  button.addEventListener('click', () => setStill(!('still' in page.dataset)));
}

const observer = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      const film = films.find(({ root }) => root === target);
      if (!film) continue;
      film.seen = isIntersecting;
      run(film);
    }
  },
  { threshold: 0.2 },
);

for (const film of films) {
  const { root, video } = film;
  observer.observe(root);

  const chapters = [...root.querySelectorAll<HTMLButtonElement>('[data-at]')].map((button) => ({ button, at: Number(button.dataset.at) }));
  video.addEventListener('timeupdate', () => {
    const now = chapters.findLastIndex(({ at }) => video.currentTime >= at - 0.05);
    chapters.forEach(({ button }, i) => button.setAttribute('aria-current', String(i === now)));
  });
  for (const { button, at } of chapters) {
    button.addEventListener('click', () => {
      const jump = () => {
        video.currentTime = at;
      };
      film.seen = true;
      setStill(false);
      if (video.readyState > 0) jump();
      else video.addEventListener('loadedmetadata', jump, { once: true });
    });
  }
}
```

```css append=src/styles/global.css
/* The page's pause button stops every animation that loops. */
[data-still] *,
[data-still] *::before,
[data-still] *::after {
  animation-play-state: paused !important;
}
```

## Next.js

The same markup and CSS. The film is a small `'use client'` component, and the switch is one shared store (`useSyncExternalStore` over the `data-still` attribute), so every pause button shows the same thing.

## Test

- Scroll to it: it plays. Scroll away: it stops. Before it comes near, the network panel shows no video.
- Pause stops every film and every loop on the page, and its name changes. Play starts them again.
- Each chapter jumps to its place, also while the film is paused.
- Reduced motion: nothing plays until somebody presses play. Scripts off: the poster, and no dead button.
- Try it in Chromium and in WebKit (tested in both, 2026-12-24).
