# Notes: the film component (draft)

For `design-principles.md`, section 12: a film of the product that loads when it comes near, plays only while it's seen, has chapters, and stops with one pause button for the whole page. It worked in Chromium and WebKit on the test page of 2026-12-24. **Built on 2026-12-24** as `site-motion` → `film.md`, tested in both; change it there. Not shipped.

## HTML

The picture is there from the start. It stays when scripts are off, when motion is reduced, or when the phone doesn't allow playing. Its `alt` says what happens in the film.

```html
<div class="film" data-film>
  <picture>
    <source media="(max-width: 640px)" srcset="film/app-tall.png" width="270" height="338">
    <img src="film/app.png" width="480" height="272" loading="lazy" alt="What happens in the film">
  </picture>
  <video muted loop playsinline preload="none" aria-hidden="true" tabindex="-1" data-src="film/app.mp4" data-tall="film/app-tall.mp4"></video>
  <button class="pause" type="button" data-pause data-on="Pause" data-off="Play" aria-label="Pause"><i aria-hidden="true"></i></button>
</div>
<div data-chapters>
  <button type="button" data-at="0">First part</button>
  <button type="button" data-at="8.1">Second part</button>
</div>
```

## CSS

```css
.film { position: relative; }
.film img, .film video { display: block; width: 100%; height: auto; }
.film video { position: absolute; inset: 0; height: 100%; object-fit: cover; opacity: 0; }
.film.plays video { opacity: 1; }
.pause { position: absolute; z-index: 2; right: 16px; bottom: 16px; width: 44px; height: 44px; }
.still *, .still *::before, .still *::after { animation-play-state: paused !important; }
```

## Script

```js
const $ = (selector, root = document) => [...root.querySelectorAll(selector)];
const root = document.documentElement;
const calm = matchMedia("(prefers-reduced-motion: reduce)");

// ---- one switch for everything that moves by itself. Every pause button on the page is the same button.
const films = $("[data-film]").map((box) => ({ box, video: box.querySelector("video"), seen: false }));
let still = calm.matches;
function setStill(value) {
  still = value;
  root.classList.toggle("still", still);
  for (const button of $("[data-pause]")) button.setAttribute("aria-label", still ? button.dataset.off : button.dataset.on);
  films.forEach(run);
}
for (const button of $("[data-pause]")) button.addEventListener("click", () => setStill(!still));

// ---- films: loaded when they come near, playing only while they're seen
function run(film) {
  const { box, video, seen } = film;
  if (!seen || still) return video.pause();
  if (!video.src) video.src = (matchMedia("(max-width: 640px)").matches && video.dataset.tall) || video.dataset.src;
  video.play().then(() => box.classList.add("plays"), () => {}); // not allowed (a phone saving power): the picture stays
}
const watch = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    const film = films.find(({ box }) => box === target);
    film.seen = isIntersecting;
    run(film);
  }
}, { threshold: 0.2 });
films.forEach(({ box }) => watch.observe(box));

// Chapters: buttons that say which part of the film is on, and take you there.
for (const list of $("[data-chapters]")) {
  const film = films.findLast(({ box }) => box.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING);
  const { video } = film;
  const parts = $("[data-at]", list).map((button) => ({ button, at: Number(button.dataset.at) }));
  const show = () => {
    const now = parts.findLastIndex(({ at }) => video.currentTime >= at - 0.05);
    parts.forEach(({ button, at }, i) => {
      const end = parts[i + 1]?.at ?? video.duration;
      button.setAttribute("aria-current", String(i === now));
      button.style.setProperty("--done", i === now && end ? Math.min(1, (video.currentTime - at) / (end - at)) : i < now ? 1 : 0);
    });
  };
  video.addEventListener("timeupdate", show);
  for (const { button, at } of parts) button.addEventListener("click", () => {
    film.seen = true;
    setStill(false);
    if (video.readyState) video.currentTime = at;
    else video.addEventListener("loadedmetadata", () => (video.currentTime = at), { once: true });
    if (list.previousElementSibling.getBoundingClientRect().top < 0) film.box.scrollIntoView({ block: "start" });
  });
}
```

## The film

H.264 MP4 without sound, 5 to 25 seconds, under 4 MB, a keyframe at the start of every chapter so the jumps are exact. Its first frame is the picture. Phones get their own recording, closer in, when there's text in it.
