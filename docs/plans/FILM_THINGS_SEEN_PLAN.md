# Films whose things can be seen: the plan

**Status: proposed, 2027-01-01. Waiting on the owner.** Nothing is built. It comes from the films' bench ([RESULTS](../spike/RESULTS.md) ▸ *LOL Motion: the films' bench*): of 44 shots made by the farm's model, 18 can be shown as they are.

## The problem

- **About nine of the 26 wrong shots have a thing in the colour of what is behind it:** a yellow egg on a yellow disc, red books on red, a pencil, a lid, the stools of the class.
- The film checks that its **words** can be read on what is behind them, and puts a ground under them when they cannot (`lol-motion.mjs`, `lol-styles.mjs` ▸ `backed`). It checks nothing of the kind for a **thing**.
- The farm's model looks at each film too. It missed 14 of the 26 wrong shots, and 10 of the 17 it named were still wrong after its corrections, which are more than half of the wait.
- The model picks colours without seeing them: it writes `k.shape(g, circle(…), 'a')` over a place whose sun is `'a'` as well.

## What I propose

0. **Measure first, no product code. Size S.** A program reads the twelve films again: for each thing that is put in a shot, how much of its edge has the same colour on both sides. Its answers are compared with what the blind reader wrote. *Done when:* it finds at least six of the nine, and names a right shot less than once a film. If not, the plan stops here.
   **Done on 2027-01-01** ([RESULTS](../spike/RESULTS.md), the last section): 7 of 10 such shots found, and 7 good shots of 18 named too. The rule is kept to the letter, by a share chosen on the same films. It is not enough for step 1 as it stands: the program must first count the pieces of one thing as one (the white of an egg, a person behind another).
1. **The style gives the thing an edge, by itself. Size M.** As it does for words: a thing found lost gets a thin line, or the nearest colour of the palette that can be seen. No request to the model, no wait. *Done when:* the twelve films, drawn again from the same answers of the model, have more right shots by the same blind reading, and no right shot becomes wrong.
2. **If an edge is not enough: the check says it to the agent. Size S.** One sentence that names the thing, and the colour behind it. It costs a correction (one to three minutes), so it comes second.
3. **Two words that the guide lacks. Size S.** How a thing turns on itself in a flat style (the teapot tipped over in three films of three), and that a length said in the request is the film's.

Then the same four requests are asked again, three films each: about three hours of a Spark, beside other work.

*Done when, for the whole plan:* clearly more than 18 shots of 44, by the same blind reading. I would call 26 a success and 20 nothing: three films a request are few.

## What it does not touch

No new button, nothing new sent to the farm, no download. The 3D style, *Matter and light*, has its own light and shadows: it is left out of steps 1 and 2.

## Question

May I do steps 0 to 3, in this order, for client v0.2.40? I recommend yes. *Without an answer: the measure goes on (step 0, the pieces of one thing counted as one), and nothing is built.*
