---
name: slides
description: >
  A slide deck as one HTML page: a lesson, a talk, a class presentation, a pupil's report, 16:9 slides shown with the
  arrow keys, full screen and printable. Use when the user asks for slides, a deck, a presentation or a slideshow. En
  français : un diaporama, des diapositives, une présentation pour la classe, un exposé. Not for a single poster or
  flyer, a web site, a 3D scene.
license: MIT
---

# Slides

LlmOnLan's own skill. One file, `index.html`: every slide a `<section>` at 16:9, shown one at a time. No library,
nothing from the internet, no web fonts: it runs in the Preview, on a projector and on a closed network.

## The deck

Start from this page and keep its runner and its styles; change the colours, the slides and the language.

```html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>The water cycle</title>
<style>
:root { --bg: #10213a; --fg: #f5f7fb; --accent: #ffc145; --muted: #a9b6cc; font-family: system-ui, "Segoe UI", Roboto, sans-serif; }
html, body { margin: 0; height: 100%; background: #000; color: var(--fg); overflow: hidden; }
.deck { position: fixed; inset: 0; display: grid; place-items: center; }
.deck > section { display: none; box-sizing: border-box; width: min(100vw, 177.78vh); aspect-ratio: 16 / 9; padding: 6% 7%;
  background: var(--bg); font-size: min(2.6vw, 4.6vh); flex-direction: column; justify-content: center; gap: 0.7em; }
.deck > section.on { display: flex; }
h1 { font-size: 2.6em; line-height: 1.1; margin: 0; }
h2 { font-size: 1.8em; line-height: 1.15; margin: 0; color: var(--accent); }
p, li { font-size: 1em; line-height: 1.35; margin: 0; }
ul { margin: 0; padding-left: 1.2em; display: grid; gap: 0.55em; }
.cols { display: grid; grid-template-columns: 1fr 1fr; gap: 1.5em; align-items: center; }
.big { font-size: 3.4em; font-weight: 700; color: var(--accent); }
.small { color: var(--muted); font-size: 0.8em; }
.notes { display: none; }
.count { position: fixed; right: 1.2em; bottom: 0.8em; color: var(--muted); font: 14px system-ui, sans-serif; }
@media print {
  @page { size: 297mm 167mm; margin: 0; }
  html, body { height: auto; overflow: visible; background: none; }
  .deck { position: static; display: block; }
  .deck > section { display: flex; width: 297mm; height: 167mm; aspect-ratio: auto; font-size: 15pt; break-after: page; }
  .count { display: none; }
}
</style>
</head>
<body>
<main class="deck">
  <section>
    <h1>The water cycle</h1>
    <p class="small">Year 5 science · 12 December</p>
    <aside class="notes">Ask first: where does rain come from?</aside>
  </section>
  <section>
    <h2>Water never disappears: it travels</h2>
    <ul><li>The sun warms the sea</li><li>Water rises as vapour</li><li>It cools into clouds</li><li>It falls back as rain</li></ul>
  </section>
  <section>
    <h2>Most of Earth's water is salty</h2>
    <div class="cols"><p class="big">97 %</p><p>Only 3 % is fresh water, and most of that is ice.</p></div>
  </section>
</main>
<div class="count" aria-live="polite"></div>
<script>
const slides = [...document.querySelectorAll('.deck > section')];
const count = document.querySelector('.count');
let i = 0;
function show(n) {
  i = Math.max(0, Math.min(slides.length - 1, n));
  slides.forEach((s, k) => s.classList.toggle('on', k === i));
  count.textContent = `${i + 1} / ${slides.length}`;
}
addEventListener('keydown', (e) => {
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); show(i + 1); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); show(i - 1); }
  else if (e.key === 'Home') show(0);
  else if (e.key === 'End') show(slides.length - 1);
  else if (e.key === 'f' || e.key === 'F') {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  }
});
addEventListener('click', (e) => {
  if (!e.target.closest('a, button, input, select, textarea, video, audio')) show(e.clientX < innerWidth / 3 ? i - 1 : i + 1);
});
show(0);
</script>
</body>
</html>
```

## Rules

1. **One idea a slide.** Its title says the idea in a short sentence ("Water never disappears: it travels"), not a
   label ("Evaporation").
2. **Few words.** At most four lines a slide, each a few words; no paragraphs. What the speaker says goes in
   `<aside class="notes">`, hidden on screen.
3. **Readable from the back of a classroom.** Keep the template's sizes; never text smaller than `0.8em`; strong
   contrast; never text over a busy picture.
4. **A shape the audience can follow:** a title slide, a plan when there are more than six slides, one slide an idea,
   a summary ("What to remember" / "À retenir"), then questions. Six to ten slides unless the user says how many.
5. **The patterns there are:** a title (`h1`), a list (`ul`), two columns (`.cols`), a big number or a short quote
   (`.big`), a picture with a caption. Keep one layout and one accent colour for the whole deck.
6. **Pictures** only from files in the project (`<img src="images/volcano.jpg" alt="...">`, with an `alt`); never a
   URL from the internet. Without a file, draw with inline SVG, CSS shapes or an emoji.
7. **The user's language,** and the audience's level: simple words for young pupils; numbers with their unit and,
   when they come from somewhere, the source in `.small`.
8. **Nothing from the internet:** no CDN, no web font, no library. The runner above is all the code a deck needs; add
   to it only what a slide needs (a small animation, a quiz button).
9. **Projector:** the Preview's *Projector* size (1280 × 720) shows exactly one slide. In a room: F for full screen.

## When you finish

List the slides' titles in one line each, then say how to present (→ and ← or a click, F for full screen, the
Preview's *Projector* size) and how to print it (the browser's print, one slide a page, or save as PDF).
