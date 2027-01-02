# The page check's safety cases (VIBE_PAGE_ERRORS_PLAN step 1)

Run the client's own check (`shell/build/main/pageCheck.js`, after `npm --prefix shell run build`) on each case, with a
listener standing in for the farm:

```
LOL_CHECK_LISTEN=47123 env -u ELECTRON_RUN_AS_NODE shell/node_modules/electron/dist/electron.exe \
  docs/spike/ide/pictures/page-check.js docs/spike/ide/pictures/page-check-cases/*
```

What each must give (2026-12-08, Electron 45.6.1, the first eight in one run, the process exiting by itself; 9 to 12 on 2027-01-02, Electron 45.7.0):

| Case | The page | Expected |
|---|---|---|
| 1-shader-broken | `vec2 col = …vec3…` in a shader | three compile errors, one a line, each with the code it points at |
| 2-throws | `notDefinedAnywhere()` in `sketch.js` | `sketch.js:2: Uncaught ReferenceError …` |
| 3-clean | the `shader-art` runner as written | no error (no `/favicon.ico` line) |
| 4-p5-cdn | p5 from jsDelivr | `outside: cdn.jsdelivr.net`, no error: not checked |
| 5-reaches-out | a fetch to 127.0.0.1:47123, a fetch to the web, a `ws://` socket at load | no error, `reached: true`, and the last line `{"listenerHeard":0}` |
| 6-loop | `while (true) {}` at load | `stalled: true`, ended at the 10 s cap |
| 7-dialogs | `alert()`, `confirm()`, `prompt()` at load | nothing on the screen; only Electron's own *prompt() is not supported* |
| 8-print | `window.print()` at load | nothing on the screen, not stalled, and the process exits (before the fix it held Electron's main process) |
| 9-not-a-number | a dot whose `x` was never given a value | no error, `lost: { at: "dot.js:7", moved: false }` |
| 10-first-picture-only | its first picture has no time yet (`draw()` called by hand) | no error, and no `lost` |
| 11-data-from-elsewhere | the dot's place comes from a fetch to 127.0.0.1:47123 | no error, `reached: true`, and no `lost`: the value is missing here only |
| 12-follows-the-mouse | the dot has no place until the mouse moves | no error, and no `lost` (the check says once that the mouse moved) |
