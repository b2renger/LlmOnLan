---
name: motion
description: >
  Make a FILM out of code: a short motion design video (a title, an animated data film, a presentation, a trailer,
  credits, a story with characters) that the page plays and saves as an .mp4. Use when the user asks for a video, a film,
  a clip, an animation to export, an animated title, motion design, an mp4. En français : un film, une vidéo, un
  générique, un titre animé, une bande-annonce, du motion design, animer des données, exporter en mp4. Not for a web page
  with a few animations, an interactive scene (threejs), a moving background (shader-art) or slides.
license: MIT
---

# A film made of code

LlmOnLan's own skill (some of its rules of movement were learned from cinetic, by Leonxlnx). LlmOnLan serves a library to
the project's page: **styles** that know how to make a picture, **subjects** already drawn, **places** with depth, a
camera. You write one `index.html` with the shots: no player, no canvas, no button of your own.
**Is there a `film.json` in the project? Then it is a film of LOL Motion: read part 8 first,** and never touch `index.html`.

## 1. Before any code

- **One idea**, in one sentence: what a person will remember.
- **One style** (section 2): the one the person names, else the one their subject calls for. The whole film keeps it.
- **A list of shots**, 3 to 6 for 10 to 30 seconds. For each: its seconds, **who or what is on screen**, in what place, what
  it does, its words (6 at most, often none). Tell a story: something happens to somebody or to something.
- Ask for nothing: choose, write the film, then say in two lines what you chose.

## 2. The styles: `style(name, { palette })`

| name | what it looks like | palettes | good for |
|---|---|---|---|
| `affiche` | flat poster, big blocks of colour, one shadow | `rouge` `nuit` | an event, a message, a school |
| `papier` | cut paper in layers, real shadows, stop motion | `terre` `mer` | a story, nature, children |
| `riso` | two inks printed with dots, on rough paper | `rose` `menthe` | art, music, a festival |
| `carnet` | drawn by hand; `tableau` is chalk on a blackboard | `encre` `tableau` | explaining, a lesson, an idea |
| `argile` | soft, round, 3D clay | `bonbon` `menthe` | a product, an app, a welcome |
| `bd` | comic strip, black outlines, dots, slammed letters | `pop` `nuit` | humour, action, sport |
| `neon` | tubes of light in the night | `ville` `foret` | technology, games, a concert |

## 3. The page

```html
<!doctype html>
<html lang="fr">
<meta charset="utf-8">
<title>Le vélo de Lina</title>
<body style="margin:0">
<script type="module">
import { film, prog, mix, rand, style, circle, box, poly } from '/lol-motion.mjs';     // this line, whole
const k = style('papier', { palette: 'mer' });
const lina = { hair: 'long', top: 'a', legs: 'b', skin: 'skin2' };         // the same person in every shot

await film({ title: 'Le vélo de Lina', style: k, width: 1920, height: 1080, shots: [
  { name: 'Le départ', seconds: 4, draw(g, t) {
    const cam = { x: mix(700, 1300, prog(t, 0, 4, 'inOut')), zoom: 1.1 };       // the camera travels
    k.set(g, 'ville', { cam });                                               // 1. the place
    k.camera(g, cam, 1, () => {                                               // 2. who is in it, seen by the same camera
      k.put(g, 'bike', { x: 1500, size: 300 });
      k.put(g, lina, { x: mix(500, 1250, prog(t, 0, 3, 'linear')), size: 560, pose: t < 3 ? 'walk' : 'point' });
    });
    k.front(g, 'ville', { cam });                                             // 3. what passes in front
    k.title(g, 'Lundi matin.', { x: 110, y: 80, size: 130, show: prog(t, 0.4, 1.2), gone: prog(t, 2.8, 3.4) });   // 4. the words
  } },
  // … the other shots
] });
</script>
</body>
</html>
```

`draw(g, t, s)` draws **the whole picture of the moment `t`** (seconds since the shot began), from `t` alone; `s` is
`{ seconds, width, height }`. The library asks for any moment, in any order. So no `Math.random()` (use `rand(i)`), no `Date.now()`, no
variable that grows. The ground, the grain, the passage from shot to shot are the style's: do not draw them.

- `prog(t, from, to, ease)` → 0 before `from`, 1 after `to`. `'out'` (arrivals, the default), `'inOut'` (journeys), `'in'`
  (departures), `'back'`, `'linear'`. `mix(a, b, p)` → from `a` to `b`.
- Pixels everywhere: 1920 × 1080 by default; `width: 1080, height: 1920` for a phone, 1080 × 1080 for a square.
- A shot: `{ name, seconds, draw, enter, sound }`. `enter: 'cut'` for a straight cut; leave it out for the style's own passage.

## 4. What you can put

`k.put(g, 'name', { x, y, size, show, turn, color })`: `x` its middle, `y` its foot, **both from the top left corner** (`y: 300` is in the sky;
leave `y` out: it stands on the floor of the place), `size` its height in pixels, `show` 0 to 1 makes it arrive, `turn` in radians. Subjects move by themselves (a person breathes, a bus rolls).

- **People:** `person`, or somebody described once as `lina` above, with `pose` (`stand walk wave point think cheer sit type hold`), `hair` (`court long chignon boucles bob casquette`),
  `top`, `legs`, `skin` (`skin0` to `skin3`), `face: -1` to look left (who walks to the left needs it). `who: 5` gives somebody else each number. `crowd` with `n`,
  `rows`, `w` (its width) and `p` (0 to 1, they arrive); they fill the lower half: the words go above their heads.
- **Things:** laptop computer phone plane school house building tree plant cloud sun moon mountain book bulb bubble desk chair
  pencil camera globe heart star gear mug clock calendar board boat bus bike rocket robot lock loupe palette envelope flask
  trophy lamp shelf note cat chart pin drop fish bird flower car bread ball. (`plane` is a paper plane, `note` a music note, `bubble` a speech bubble.)
- **Places,** `k.set(g, 'name', { cam })`, then `k.front` with the same: `paysage` `ville` `classe` `atelier` `mer` `espace` `trame` (floating
  shapes): they come furnished (a sun and clouds outside, a blackboard, a shelf), so add no second sun. Two backdrops for a close-up: `cercle` (`x`: where the disc is) and `rayons`.
- **Colours** are roles, so a film stays in its palette: `a` red, orange or pink, `b` blue, `c` yellow, `d` green (violet in `neon` `ville` and `bd`
  `nuit`; `neon` `foret` has `b` green and `d` blue, `riso` `menthe` has `c` mint), `ink`, `white` (in `mer`, `tableau` and `neon` both are light: never
  one on the other). For what is brown (bread, wood, earth, fur): `hair1` dark, `hair2` golden, `skin1` pale. Never a `#` code.
- **Words:** `k.title(g, text, { x, y, size, align, show, gone, color })`, big letters, `y` their top, `\n` breaks the line where the sentence
  breathes; `k.text(…)`, smaller. Both return `{ bottom }`: put what follows at `bottom + 30`.
- **Numbers:** `k.bars(g, [['Lun', 212], ['Mar', 348]], { x, y, w, h, p: prog(t, 0.5, 2), unit: ' %' })`.

**What is not in the list, draw it** in the same style, from its outline, standing on 0, 0 and about 300 high:

```js
const kite = (k, g, o) => {
  k.shape(g, 'M0 -300 L110 -170 L0 0 L-110 -170 Z', 'a');                    // an SVG path, filled the style's way
  k.shape(g, circle(0, -170, 26), 'white');                                  // also box(x, y, w, h, r), poly([[x, y], …])
  k.line(g, `M0 0 C60 90 ${-60 + 30 * Math.sin(o.t * 3)} 160 0 260`, 'ink', 8);
};
k.put(g, kite, { x: 960, y: 500, size: 400, turn: 0.2 });
```

## 5. What makes it look made by somebody

- **Change the distance** at each shot: a wide place, then a close-up (`size` 900 to 1300, the feet below the picture: `y: 1300`),
  then a thing alone and huge. Three shots of the same size are a slide show.
- **The camera moves in most shots:** `cam` with `x`, `y` (the point it looks at; the middle is 960, 540), `zoom` 1 to 1.4. The far planes
  slide slower: that is where depth comes from.
- **One thing carries the film** from shot to shot: the same person, a paper plane, a ball that becomes the sun. It leaves on
  the right and comes in on the left.
- **Compose off centre:** the subject on the right third, the words at the top left (`x: 110, y: 80`), which the places keep clear; never a word
  over a subject. A title is 120 to 260 high; at 130, about 14 letters fit beside the subject: break the line with `\n`.
- **Arrive, then stay.** 0.4 to 0.9 seconds to arrive, one after the other (0.15 apart), then hold. Words stay whole for 1.5 seconds.
- **Never an empty picture at `t = 0`:** the place and its main subject are there; what comes later comes on top.
- End on the thing to remember, for 2 seconds, still.

## 6. What the project holds

Only files that are in the project (look with your file tools; never invent one). Load them **before** `film(…)`:

```js
// add picture, clip, drawing to the import line
const photo = await picture('refs/photo.jpg'), sea = await clip('refs/vague.mp4'), logo = await drawing('refs/logo.svg');
// in a draw: k.photo(g, photo, { x: 700, y: 540, w: 900, zoom: 1.1 })   printed the style's way; no w: it fills the picture, its edges cut to fit
// in an async draw: k.photo(g, await sea.at(t))                         a clip; sea.seconds is its length
// k.put(g, logo, { x: 960, size: 400 })                                 an SVG becomes a subject
```

- **A voice for a shot:** `sound: 'refs/voix-1.wav'`; without `seconds`, the shot lasts as long as its voice. **A music under
  everything**, on the film: `sound: { file: 'refs/musique.mp3', volume: 0.25, loop: true }` (as long as the film).
- **three.js in a shot:** one renderer made before `film`, no animation loop; in `draw`, set everything from `t`, render, then
  `g.drawImage(renderer.domElement, 0, 0, s.width, s.height)`.

## 7. When you have written it

**You have not seen the film.** Say what you wrote, not how it looks.
- LlmOnLan runs the page and says what is wrong (an empty shot, one that does not move, a text cut, hidden or hard to read). If such errors
  come back to you, fix those shots.
- To show it to you, the person presses **Planche** (Contact sheet) in the page, then **Annotate** and **Send to the agent**.
- Tell the person: press **Fabriquer le film**, wait, then **Enregistrer** (a page not in `fr`: **Make the film**, **Save the film**). The .mp4 is their file; the page needs LlmOnLan.

## 8. A film of LOL Motion: `film.json`, and one file a shot

The person sees the list of shots beside the film, and changes one shot at a time. So each shot is a file, and `index.html` is
LlmOnLan's: never write it. Everything above holds, but for where the code goes:

```json
{ "title": "Le vélo de Lina", "lang": "fr", "width": 1920, "height": 1080, "style": "papier", "palette": "mer", "shots": [
  { "id": "01-depart", "name": "Le départ", "seconds": 4, "ask": "Lina traverse la ville à pied, un lundi matin." },
  { "id": "02-velo", "name": "Le vélo", "seconds": 5, "ask": "Elle trouve un vélo rouge devant l'école, en gros plan." } ] }
```

`look.mjs`: what several shots share, and nothing else.

```js
export const lina = { hair: 'long', top: 'a', legs: 'b', skin: 'skin2' };
```

`shots/01-depart/shot.mjs`: one shot. `k` is the film's style, given to you: no `style(…)`, no `film(…)` here.

```js
import { prog, mix, rand, circle, box, poly } from '/lol-motion.mjs';
import { lina } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    const cam = { x: mix(700, 1300, prog(t, 0, s.seconds, 'inOut')), zoom: 1.1 };
    k.set(g, 'ville', { cam });
    k.camera(g, cam, 1, () => k.put(g, lina, { x: mix(500, 1250, prog(t, 0, s.seconds, 'linear')), size: 560, pose: 'walk' }));
    k.front(g, 'ville', { cam });
    k.title(g, 'Lundi matin.', { x: 110, y: 80, size: 130, show: prog(t, 0.4, 1.2) });
  },                                  // also here when needed: enter: 'cut', sound: 'refs/voix-1.wav'
});
```

- **A new film:** write `film.json` whole (keep the `width`, `height`, `style` and `palette` that are in it), then `look.mjs`, then
  every shot. `ask` is one sentence in the person's language, which they will read and change: what happens, not how it is drawn.
- **One shot to redo:** write that shot's file only. Not `film.json`, not `look.mjs`, not another shot: they are put back if you do.
- A shot with a `"file"` in the list is a film or a picture the person made elsewhere: leave it as it is.
- A picture or a clip of the project: `export default async (k) => { const photo = await picture('refs/photo.jpg'); return { draw(g, t) { … } }; };`
