# p5.js given to a LOL Vibe project, and its page checked

Status: approved by the owner, 2027-01-01 (21:59), both steps. **Both are built** (2027-01-01 and 02, released in v0.2.39).

## Why

On 2027-01-01 LOL Vibe's agent was asked 88 times, with Qwen4, for the same change in a p5.js sketch
([RESULTS](../spike/RESULTS.md) ▸ *LOL Vibe on Qwen4, the two tasks it missed*). 70 were right. The 18 others fail in many ways: a name renamed above and
still read below, a slider declared in the wrong place, `hypot` that p5 does not have, a constant changed, a ball with no first position.

**Today the person is told nothing of any of them.** p5.js comes from `cdn.jsdelivr.net`, so the check after a reply
([VIBE_PAGE_ERRORS_PLAN](VIBE_PAGE_ERRORS_PLAN.md), `shell/src/main/pageCheck.ts`) stops at *"This page loads code from
the internet … it was not checked."* three.js pages are checked, because three.js is given to the project
(`vendor/three/`, `ensureVendor` in `shell/src/main/studio.ts`).

**With p5 beside the same 88 sketches, that same check** (the code that ships, nothing changed in it), 1 January, 21:49:

| | Sketches | The check speaks |
|---|---|---|
| wrong | 18 | **11**, each with the fault and its line (*sketch.js:23: vx is not defined*) |
| wrong, and silent | | 7: five draw a ball at a place that is not a number, one goes at the wrong speed, one leaves the canvas |
| right | 70 | **0** |

Step 2 is for the five: a canvas call that is given `NaN` draws nothing, and the browser throws no error. The last two are for a person's eye.

Another way was tried first, and is not in the product: an automatic check for the renamed name after each edit (branch `left-names`). It removed that fault and the sketches
were not more often right: 21 of 24 without it, 17 of 24 with it, by a rule written before. Looking at the page sees every kind of fault, not one.

Two more effects of a p5 taken from the internet: the sketch does not work without it (a school's filtered network, an
exhibition), and **Export as an app** gives a page that still needs it.

## What is already there

- `shell/renderer/chat/sandbox/lib/p5.min.js`: p5.js v1.11.13, 1.06 MB, LGPL-2.1, with its licence, for LOL Computer's
  sketches. **Nothing to download.**
- `ensureVendor(project, rel, vendor, bundle)`: copies a bundle into a project when its page first asks. three.js and
  sculta use it, and the export copies them with their licences.

## Step 1: p5.js in the project

- `vendor/p5/p5.min.js` appears by itself when the page asks, as three.js does; the export takes it with its licence.
- The agent has to write that path: one line where it already reads what three.js's path is. Which place costs the
  least is measured, not chosen here: a skill for p5 (read only when needed), or a line that every conversation pays.
- A project that already loads p5 from the internet stays as it is. Nobody's page is rewritten.
- Not promised: p5.sound (it is another library, not in the app), a picture, a font or a sound.

**Built.** The path is one line in the agent's first words (`P5_LINE`, `studio.ts`): 86 tokens, where a skill costs 121 in every conversation and 463 more when it is read.

**Kept if:** of 10 requests for a sketch on each of the two models, at least 9 pages use the project's copy, and the
pages right when played are not fewer than today (the same 10 requests, both ways, read without knowing which).

| 2027-01-01 | Use the project's copy | Right when played, before | Right when played, with the copy |
|---|---|---|---|
| Qwen4 | **10 of 10** | 9 of 10 | 9 of 10 |
| Muse Glimmer 1.5 | **10 of 10** | 8 of 10 | 10 of 10 |

**Kept.** The whole measure: [RESULTS](../spike/RESULTS.md) ▸ *p5.js in a LOL Vibe project*.

## Step 2: the check says when a drawing gets a value that is not a number

- In the closed window of the check only, the canvas calls that draw (`arc`, `ellipse`, `rect`, `fillRect`, `moveTo`,
  `lineTo`, `drawImage`, `translate`…) note the first one that is given `NaN`, with its file and line. The page a person sees is not touched.
- Under the reply, one line in the list that exists: *"A drawing was given a position that is not a number, so it does
  not show (sketch.js, line 24)."* **Try to fix the errors** sends it to the agent, when the person clicks.
- It serves every 2D canvas page, not only p5.

**Kept if:** it finds the five sketches of 2027-01-01 without a ball, says nothing on the 70 right ones, and says nothing on the
2D pages that are in the bench and in the examples (a false line under a good page costs more than a missed one).

| | Pages | The new line |
|---|---|---|
| the five sketches without a ball | 5 | **5**, each with its line |
| the 70 right ones | 70 | **0** |
| other 2D pages: the repository's 55, 388 of older benches, the 40 of step 1 | 483 | **0** |

**Kept.** With the project's p5 beside them, the check now names 16 of the 18 wrong sketches. What differs from the plan: the sentence says *"a position or a size"*, because a radius can be the one that is not a number; a drawing **moved** by such a value has its own (*"…was moved, turned or resized by a value that is not a number, so it is not where it should be"*);
and nothing is said of a first picture alone that has no time yet, of a page whose data was not loaded in the check, or of a drawing that waits for the mouse. [RESULTS](../spike/RESULTS.md) ▸ *p5.js in a LOL Vibe project*, *Step 2*.

## What it does not do

- It does not make the model right the first time. It makes a page that shows nothing say why.
- A page that loads another library from the internet is still not checked.

## What it costs

- The installer does not grow (the file is in it). A project that uses p5 grows by 1.06 MB, as one with three.js grows
  by its own copy.
- Nothing leaves the computer: fewer requests to the internet than today.
