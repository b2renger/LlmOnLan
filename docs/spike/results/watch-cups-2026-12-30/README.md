# A cup taken away and brought back, 2026-12-30

[COMPUTER_SENSES_PLAN](../../../plans/COMPUTER_SENSES_PLAN.md) step 3, *Done when: a cup taken away and brought back keeps its number, eight times out of ten.*

The film is drawn with three.js (`docs/spike/runs/drawn/cups-film.mjs`, seed 2; 73 seconds, five pictures a second): a red cup leaves in a hand and comes back ten times, somewhere else, turned, in a light up
to 14 % stronger or weaker, after one to seven seconds. Three times a cup of another colour is put exactly where it stood. A blue cup never moves. LibreYOLO26n looked at it on the processor, through the app's own `eye.js`; the
follower (`graph/follow.mjs`) was tuned on another film (seed 1) and not touched after this one was scored.

- **At rest, the red cup had its number again 10 times out of 10**, 0.2 to 0.4 seconds after it was put down. No other cup ever had it at rest.
- **8 out of 10 by the strict count:** twice, a hand bringing another cup by the way the red one had left carried its number for one or two pictures.
- **At another speed** (2026-12-31): the film was seen at five pictures a second, about what a processor does; a graphics card does up to fifty. The first follower counted in pictures and fell apart there: at 15 to 50 a second it kept 2 or 3 of
  the 10. It counts in time now, was set on the other film (seed 1), and on this one gives the same score at 4, 5, 8, 15, 25 and 50 a second: 10 of 10 at rest, 8 of 10 strict, also with the boxes trembling by 3 %. Between two pictures of the film the
  boxes were drawn in a straight line: a real model at fifty a second was not tried.
- The purple cup, which came twice, was *cup 3* both times. On the film used for tuning: 9 of 10 by the strict count.

![Twelve moments of the film](film.webp)

What the model saw is kept (`shell/test/chat/fixtures/watch/cups.json`), and the test `follow` scores it again at each run.

**What is lost, without a model of likeness:** two cups of the same colours can take each other's number; a cup turned to a side of another colour, or back in a very different light, is a new one; a person is followed by position only, and
is a new number after 1.5 seconds away, on purpose. **Not tried:** a real camera, whose colours move by themselves (white balance), and a crowded table.
