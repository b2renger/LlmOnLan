# {name}

An app made with LlmOnLan, which is not needed to run it.

## Start it

1. Install [Node.js](https://nodejs.org), version 18 or newer: the button marked LTS. Once for this computer.
<!-- ollama -->
2. Install [Ollama](https://ollama.com), the program that runs the AI on this computer. Once too.
3. In a terminal, type this line and wait until it ends. It downloads the AI's model, several gigabytes, once:

   ```
   ollama pull {model}
   ```

4. Double-click **start.cmd** on Windows, **start.command** on a Mac. Your browser opens the page.
<!-- /ollama -->
<!-- farm -->
2. The AI is on another computer, at {address}: this one must be on the same network.
3. Double-click **start.cmd** on Windows, **start.command** on a Mac. Your browser opens the page.
<!-- /farm -->
<!-- plain -->
2. Double-click **start.cmd** on Windows, **start.command** on a Mac. Your browser opens the page.
<!-- /plain -->

Keep the black window open while you use the app. To stop, close it. The page is at http://127.0.0.1:{port}/. It is made for
Chrome or Edge.

**Windows says it protected your computer:** press *More info*, then *Run anyway*. It says so of any program it does not know.

**The Mac refuses to open start.command:** open the Terminal, type `sh` and a space, drop the file start.command on its window,
and press Enter.

## settings.json

Open it with a text editor, change what you need, save, and start the app again.

<!-- graphs -->
- `address`: where the AI is. `http://127.0.0.1:11434/v1` is Ollama on this computer; `http://10.0.0.5:4000/v1` would be a
  LlmOnLan farm.
- `model`: its name. With Ollama, a smaller model is faster and answers less well: try another one of ollama.com with `ollama pull`.
  Choose one that reads pictures if your app uses them.
- `key`: the password of a LlmOnLan farm that has one. It stays in this file: the page never sees it. Empty it before you give this
  folder to somebody.
<!-- /graphs -->
- `port`: the number in the page's address. Change it if another program has it.
- `network`: `false`, only this computer can open the page. `true`, everybody on the same network can.

## When it does not work

- The black window says what is missing when the app starts, in one sentence.
<!-- graphs -->
- The first answer takes long: the model is being loaded. The next ones are faster.
- A long text is cut, or forgotten: in Ollama's own settings, make the context length larger.
<!-- /graphs -->

## What leaves this computer

<!-- graphs -->
What you give the page goes to the AI written in settings.json, and nowhere else by this app's doing.
<!-- /graphs -->
<!-- plain -->
Nothing by this app's doing: it only gives the page its files.
<!-- /plain -->
If the page itself loads something from the internet, it says so in its own files, in `page`.

## What is inside

- `page`: your page, as you made it. It is yours.
<!-- graphs -->
- `graphs`: the graphs it runs.
- `engine`: the part of LlmOnLan that runs them, with three.js, p5.js, Matter.js and D3.
<!-- /graphs -->
- `LICENSES`: LlmOnLan's licence (MIT) and each library's. Keep this folder when you share the app.
<!-- graphs -->

p5.js is under the LGPL: it is a file of its own, `engine/chat/sandbox/lib/p5.min.js`, as its authors made it, and you can put your
own version in its place.
<!-- /graphs -->
