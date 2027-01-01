---
name: computer-page
description: >
  Write a page that RUNS A GRAPH of LlmOnLan's Computer: the page is the front (a photo, a text, a button), the graph is
  the back (describe, transform, look up, draw), and what comes out is shown on the page. Use when the user wants a page,
  a small app or an interface for a graph, "a page that uses my graph", a photo booth, a captioner, a page in front of
  the Computer. En français : une page qui utilise un graphe du Computer, une petite application branchée sur un graphe.
  Not for a scene drawn inside the Computer (computer-box), nor a page that only talks to the model (agent-page).
license: MIT
---

# A page in front of a graph

LlmOnLan's own skill. A person **publishes** a graph in the Computer; a page of this project then runs it by its name,
gives it texts and pictures, and gets back what comes out. LlmOnLan serves the library to the project's page on this
computer (the Preview, "Open in browser"), never on the shared address of the network.

## 1. Find the graph and its exact names

**With the `mcp__computer__*` tools:** call `list_graphs`. A graph a page can use has a `published` part:
`{ run, what, inputs: [{ name, kind }], outputs: [{ name, kind }] }`, a kind being `text` or `picture`. Use these names
letter for letter.

**When none fits, build it:** an `image` or `note` box for each thing that goes in, then `ask`, then what comes out.
Name the arrows (`label`): the one that leaves a way in, and the one into the last box. They are the names of what goes
in and comes out. Run it, then call `list_graphs` again: the open graph has an `ifPublished` part, the same names as
above, those it will have. Every input the page sends must be in it: an `image` box that holds a picture keeps it and is
not a way in, so empty it after a test (`set_box` with `dataUrl` `""`) and call `list_graphs` again. Write the page with
these names. Then tell the person the one thing only they can do: in the Computer, open the graph, press **Publish** and
turn **Published** on, changing nothing else.

**Without these tools:** write the page with the names you expect, in one place at the top of the script, and tell the
person: in the Computer, open the graph, press **Publish**, tick what goes in and what comes out, turn **Published** on;
the panel then shows the exact line to use.

## 2. The library

```js
import { run, takePicture } from '/lol-computer.mjs';
```

- `run(name, inputs, { onStep, signal })` → an object with what comes out, by name. An answer behind a branch that was not
  taken (a *Condition*, a *Gate*) is not in it: test with `if (out.name)`. A text is a string. A picture is a
  data URL: put it in `img.src`. It is one still image, also when the box shows a sketch that moves: nothing will move on
  the page, so say it when the person asked for something animated.
- `inputs`: a text is a string; a picture is a `File` (from `<input type="file">` or a drop), an `<img>`, a `<canvas>`,
  a `<video>`, or a data URL. The library makes it small enough: do not resize or encode it yourself.
- `onStep({ text, done, of })` follows the run: show `text`; `done` of `of` boxes are finished.
- `signal`: an `AbortController`'s. Aborting stops the graph. Leaving the page stops it too, and going from LOL Vibe to the
  Computer or to the chat empties the Preview: for a long graph, tell the person to use "Open in browser".
- `takePicture()` → a data URL, or `null` when the person closes it. LlmOnLan opens its own camera window. In the Preview
  a page cannot open the camera itself, so never call `getUserMedia`.
- Every error is a sentence made for the person: show `e.message` as it is.

The first time, LlmOnLan asks the person whether this page may run this graph. So **start on a click, never when the
page loads**.

## 3. A page to start from

```html
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Photo captions</title>
<style>
  body { font: 16px/1.5 system-ui, sans-serif; max-width: 42rem; margin: 2rem auto; padding: 0 1rem; }
  #shot { display: block; max-width: 100%; border-radius: 12px; }
  #shot:not([src]) { display: none; }
  #status { color: #666; min-height: 1.5em; }
</style>
<h1>Photo captions</h1>
<p><button id="cam">Take a picture</button> <label>or choose one <input id="file" type="file" accept="image/*"></label></p>
<img id="shot" alt="">
<p><button id="go" disabled>Write a caption</button> <button id="stop" hidden>Stop</button></p>
<p id="status" role="status"></p>
<p id="out"></p>
<script type="module">
import { run, takePicture } from '/lol-computer.mjs';

const GRAPH = 'caption_my_photo';   // the names of the published graph
const $ = (id) => document.getElementById(id);
let photo = null;
let ctl = null;

const show = (src, value) => { $('shot').src = src; photo = value; $('go').disabled = false; $('out').textContent = ''; };
$('file').onchange = () => { const f = $('file').files[0]; if (f) show(URL.createObjectURL(f), f); };
$('cam').onclick = async () => {
  try { const p = await takePicture(); if (p) show(p, p); } catch (e) { $('status').textContent = e.message; }
};
$('go').onclick = async () => {
  ctl = new AbortController();
  $('go').disabled = true; $('stop').hidden = false; $('out').textContent = '';
  try {
    const out = await run(GRAPH, { photo }, {
      signal: ctl.signal,
      onStep: (s) => { $('status').textContent = s.of ? `${s.text} (${s.done} of ${s.of})` : s.text; },
    });
    $('out').textContent = out.caption;
    $('status').textContent = '';
  } catch (e) { $('status').textContent = ctl.signal.aborted ? 'Stopped.' : e.message; }
  $('go').disabled = false; $('stop').hidden = true;
};
$('stop').onclick = () => ctl && ctl.abort();
</script>
```

## 4. Before you finish

- The import is exactly `/lol-computer.mjs`; the graph, its inputs and its outputs are written as `list_graphs` gives them.
- Every input the graph needs is sent. A picture always has a file input too: a computer may have no camera.
- One run at a time: the button is off while it runs, Stop works, and `onStep` moves a line on the page.
- What comes out is shown with `textContent`, or `img.src` for a picture; a text in Markdown keeps its line breaks
  (`white-space: pre-wrap`). A run may take a minute: the page says what is going on.
- No address, no password, no key in the files. Say in your answer which graph the page runs, and that LlmOnLan will ask
  the person once.
