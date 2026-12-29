---
name: motion
description: >
  Make a FILM out of code: a short video (a title, an animated data film, a presentation, a trailer, credits, moving
  type) that the page plays and saves as an .mp4. Use when the user asks for a video, a film, a clip, an animation to
  export, an animated title, motion design, an mp4. En français : un film, une vidéo, un générique, un titre animé, une
  bande-annonce, du motion design, animer des données, exporter en mp4. Not for a web page with a few animations, an
  interactive scene (threejs), a moving background (shader-art) or slides.
license: MIT
---

# A film made of code

LlmOnLan's own skill (some of its rules of movement were learned from cinetic, by Leonxlnx). LlmOnLan serves a small library to the
project's page on this computer. The page plays the film, shows a strip of its pictures, and has a button that makes
the .mp4. You write one `index.html` with the shots: no player, no canvas, no button of your own.

## 1. Before any code: the shots

- **One idea.** Say in one sentence what a person will remember. Everything else leaves.
- **A list of shots**, 2 to 6 for 10 to 30 seconds. For each: its seconds, what is seen, **what moves**, its words (8 at
  most). Each shot does a different job. Show the subject in the first two seconds.
- **Time to read:** a short sentence stays still and whole for 1.5 seconds at least, then the shot ends. A shot with words
  lasts 3 seconds or more.
- Ask for nothing: choose, write the film, then say in two lines what you chose.

## 2. The page

```html
<!doctype html>
<html lang="fr">
<meta charset="utf-8">
<title>Une classe, un ordinateur</title>
<body style="margin:0">
<script type="module">
import { film, prog, mix, write, cover, rand } from '/lol-motion.mjs';

const INK = '#f4efe6', ACCENT = '#ff6b35', FONT = 'Georgia, serif';
const data = [['Lun', 212], ['Mar', 348], ['Mer', 190], ['Jeu', 421]];
const most = Math.max(...data.map((d) => d[1]));

await film({
  title: 'Une classe, un ordinateur', width: 1920, height: 1080, fps: 30, background: '#16213a',
  shots: [
    { name: 'Titre', seconds: 3.5, draw(g, t, s) {
      const a = write(g, 'Une classe, un ordinateur', { y: 380, size: 150, font: FONT, color: INK, show: prog(t, 0.1, 1) });
      g.fillStyle = ACCENT;
      const w = mix(0, 520, prog(t, 0.7, 1.5, 'inOut'));
      g.fillRect(s.width / 2 - w / 2, a.bottom + 30, w, 12);
    } },
    { name: 'La semaine', seconds: 5, fade: 0.5, draw(g, t, s) {
      write(g, 'Questions posées cette semaine', { y: 90, size: 72, font: FONT, color: INK });
      data.forEach(([day, n], i) => {
        const p = prog(t, 0.6 + i * 0.25, 1.6 + i * 0.25);      // one after the other
        const x = 260 + i * 380, h = 560 * n / most * p;
        g.fillStyle = n === most ? ACCENT : '#4a6fa5';
        g.fillRect(x, 900 - h, 240, h);
        write(g, String(Math.round(n * p)), { x: x + 120, y: 830 - h, size: 60, color: INK, width: 300 });
        write(g, day, { x: x + 120, y: 930, size: 48, color: INK, width: 300 });
      });
    } },
  ],
});
</script>
</body>
</html>
```

## 3. The one rule

**`draw(g, t, s)` draws the whole picture of the moment `t`** (seconds since the shot began), from `t` alone. `g` is a
canvas 2D context, cleared before each call; `s` is `{ seconds, width, height }`. The library asks for any moment, in any
order. So: no `Math.random()` (use `rand(i)`), no `Date.now()`, no `requestAnimationFrame`, no variable that grows.
Coordinates are the film's pixels: 1920 × 1080, or `width: 1080, height: 1920` for a phone, 1080 × 1080 for a square.

- `prog(t, from, to, ease)` → 0 before `from`, 1 after `to`. `ease`: `'out'` (arrivals, the default), `'inOut'` (from one
  place to another), `'in'` (departures), `'back'` (goes a little past), `'linear'` (a slow zoom).
- `mix(a, b, p)` → from `a` to `b`.
- `write(g, text, { x, y, width, size, weight, font, color, align, show })`: wraps and shrinks to fit. `y` is the top; no `y`:
  the middle of the picture. `x` is the middle, or the left with `align: 'left'`. `show` 0 to 1 brings the words in. It
  returns `{ top, bottom, left, right }`: place what follows at `a.bottom + 30`, never at a guessed number.
- `cover(g, image, { x, y, w, h, zoom, px, py })`: an image that fills a box. A slow zoom: `zoom: mix(1, 1.12, t / s.seconds)`.
- `rand(i)` → 0 to 1, always the same for the same `i`.
- A shot: `{ name, seconds, draw, fade, sound, still }`. `fade: 0.5` fades it in over the shot before (0 or none: a straight cut,
  often better). `still: true` when nothing is meant to move.

## 4. What the project holds: pictures, clips, sounds

Only files that are in the project (look with your file tools; never invent one). Load them **before** `film(…)`:

```js
import { film, picture, clip, cover, mix } from '/lol-motion.mjs';
const photo = await picture('refs/photo.jpg');
const sea = await clip('refs/vague.mp4');            // sea.seconds is its length
// in the shots:
{ name: 'Photo', seconds: 4, draw(g, t, s) { cover(g, photo, { zoom: mix(1, 1.15, t / s.seconds) }); } },
{ name: 'Mer', seconds: sea.seconds, async draw(g, t) { cover(g, await sea.at(t)); } },   // async, and await
```

- **A voice for a shot:** `sound: 'refs/voix-1.wav'`. Leave `seconds` out: the shot lasts as long as its voice.
- **A music under everything:** on the film, `sound: { file: 'refs/musique.mp3', volume: 0.25 }`.
- **three.js or a shader in a shot:** make the renderer once, before `film`, at 1920 × 1080, with no animation loop. In
  `draw`, set everything from `t`, render, then `g.drawImage(renderer.domElement, 0, 0, s.width, s.height)`.

## 5. Movement that says something

- One thing moves at a time, and the eye follows it. The rest is still.
- Arrive fast, stop, stay. Most movements take 0.4 to 0.9 seconds; then hold.
- Move what the sentence is about: a bar grows because the number grows. Do not float, spin or bounce everything.
- Things that arrive together come one after the other, 0.1 to 0.25 seconds apart.
- Two colours and one accent. One typeface, two sizes. Text at 48 px or more in 1920 × 1080.
- Keep words 100 px away from the edges, and off a busy picture: put a dark band under them.
- End on the thing to remember, whole and still, for 2 seconds.

## 6. When you have written it

**You have not seen the film.** Say what you wrote, not how it looks, and never state a movement as if you had watched it.
- LlmOnLan runs the page and says what is wrong: a shot that is empty, that does not move, a text cut by the edge or on
  another one. If such errors come back to you, fix those shots.
- To show it to you, the person presses **Planche** (Contact sheet) in the page, then **Annotate** and **Send to the agent**. You then
  read that picture: under each image, its moment and how much of the picture changed since the image before.
- Tell the person: press **Fabriquer le film**, wait, then **Enregistrer**. The .mp4 is their file; the page needs LlmOnLan.
