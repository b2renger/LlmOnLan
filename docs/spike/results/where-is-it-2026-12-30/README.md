# "Where is it?" on twenty pictures, 2026-12-30

[COMPUTER_SENSES_PLAN](../../../plans/COMPUTER_SENSES_PLAN.md) step 1. The preset's own code (`docs/spike/runs/where_is_it.mjs`) asked the school's Spark (Qwen4 on Basalt),
one request a picture, once. `o` pictures: tables we drew with three.js (`docs/spike/runs/drawn`), where each thing's true place is known. `r` pictures: from this repository. No photo of a person,
and no real photo at all: a phone's photo in poor light was not tried.

**41 things to find: 37 boxed rightly, 1 box too large, 3 missed. No box around something that was not there.** Judged by eye on the pictures beside this file, where the boxes are drawn; on the
twenty-four things whose place is known, the box and the true one share 0.87 to 0.97 of their surface, but for the half hidden cup (0.65: the true box counts what the books hide).

| Picture | Asked for | There | Right | Wrong or missed | Time |
|---|---|---|---|---|---|
| [o01-three-cups](o01-three-cups.webp) | the cups | 3 | 3 |  | 1.4 s |
| [o02-breakfast](o02-breakfast.webp) | les oranges | 2 | 2 |  | 1.3 s |
| [o03-crowd-of-cups](o03-crowd-of-cups.webp) | the cups | 9 | 9 |  | 3.0 s |
| [o04-hidden-cup](o04-hidden-cup.webp) | the cups | 2 | 2 | the hidden one is boxed where it shows | 1.2 s |
| [o05-desk](o05-desk.webp) | the scissors | 1 | 1 |  | 1.0 s |
| [o06-two-red-things](o06-two-red-things.webp) | everything red | 3 | 3 |  | 1.4 s |
| [o07-far](o07-far.webp) | les tasses | 2 | 2 |  | 1.1 s |
| [o08-close](o08-close.webp) | the book | 1 | 1 |  | 0.9 s |
| [o09-dark](o09-dark.webp) | the bottle | 1 | 1 |  | 1.1 s |
| [o10-no-cup](o10-no-cup.webp) | the cups | 0 | 0 | there is none, and it says so | 0.6 s |
| [r11-beach](r11-beach.webp) | the parasol | 1 | 1 |  | 0.9 s |
| [r12-pier](r12-pier.webp) | the pier | 1 | 1 |  | 0.8 s |
| [r13-desk](r13-desk.webp) | the mug | 1 | 1 |  | 0.9 s |
| [r14-rings](r14-rings.webp) | the cylinders | 5 | 5 |  | 1.6 s |
| [r15-scene](r15-scene.webp) | the cone | 1 | 1 |  | 1.0 s |
| [r16-shapes](r16-shapes.webp) | the blue square | 1 | 1 |  | 0.7 s |
| [r17-paper-people](r17-paper-people.webp) | the people | 4 | 1 | 3 missed: the three children side by side got one box | 1.1 s |
| [r18-paper-school](r18-paper-school.webp) | the clock | 1 | 1 |  | 0.7 s |
| [r19-paper-robot](r19-paper-robot.webp) | le robot | 1 | 1 |  | 0.8 s |
| [r20-ten-objects](r20-ten-objects.webp) | the teapot | 1 | 0 | 1 box too large: the whole tile around the teapot, with its caption for a name | 1.0 s |

What to remember: people or things that touch can come back as one box, though the rules sent to the model ask for one each.
