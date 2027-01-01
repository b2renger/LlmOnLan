# The rule, written before the tool was run on the twelve films

Time (`date`): Fri Jan  1 07:12:01     2027

**What I had read before writing this, and could not unread:** the blind reader's verdicts, the list of the ten shots, the code of the twelve films, and the first tool's figures piece by piece. So this is a rule fixed before its result, not a rule made by someone who did not know the answers. The threshold comes from made-up pictures only.

**What the first run's figures show (read, nothing run):** in the first 0.8 s of every shot but the first, the film draws two shots in one picture (the passage). The first tool measured there too. At least 03-5 (a "person": the shot has none), 07-3 (the table), 12-2 and 11-4 (a red shape), and the good shots 07-2, 11-2 and 12-4, are named by those moments. This is a fault of the measure, apart from the pieces.

## The things
1. What the place (`k.set`, `k.front`) and the words draw is never a thing. Nor is a piece that goes from the left side of the picture to the right side: a floor, a worktop, a whole page.
2. One `k.put` (or `k.hand`, `k.prop`) is one thing, whatever it draws.
3. All that one call of a function of the film draws (`bol(k, g)`, `main(k, g, …)`) is one thing: the call in the shot decides, not the functions inside it.
4. `k.shape` and `k.line` written straight in the shot, one after the other, are one thing when the new piece lies on the one before by a tenth of the smaller of the two.

## The outline of a thing, in the finished picture
At 480 points wide. A point of the thing counts when the three next points, in one of the four directions, are not of the thing and are not covered by something drawn later. It is **lost** when none of these points, nor its own edge, is further than 9 (OKLab × 100) from the colour just inside. 9, 480 points, 3 points out, at least 0.3 % of the picture, at least 60 points of outline: as in the first tool, not touched.

## When a shot is named
Eight moments a shot, outside the passage from the shot before (0.8 s) and the black at its end. A thing is lost when, in at least half of the moments where it can be seen (two at least), at least **40 %** of its outline is lost. A shot is named when one of its things is.

**Where 40 % comes from:** seven made-up pages (`made.cjs`), each in one of the style's seven colours, with a disc, a square and a pencil in each of the seven colours. A thing in its page's own colour (21 of them) loses 80 % of its outline by the median, 40 % at the least (the poster style darkens one side of every shape, and that side shows); a thing in another colour (120, white and cream apart) loses 0 % by the median and 13 % at the most. The threshold is half of the median of the first: 40 %. Chosen by this formula only; I note that the first tool gave 0.44 to the shelf of 02-1 and 0.39 to a good shot, 08-1, on each side of it: that is chance, and the figures of this tool will be others.

## The pass mark (the plan's own)
At least 7 of the 10 shots, and at most 2 of the 18 good ones. Both, or it is not met.

I also count, apart, the shots named **for the thing the reader wrote**: a shot can be named for something else.

## A second rule, written at the same time, which does NOT count as a pass
The same, with a smaller distance in place of 9: 3, and its own share from the same made-up pages: 22 %. The 3 comes from five more made-up pages (`ladder.cjs`) with eight discs each, at 1, 2, 3, 4, 5, 6, 8 and 10 from the page, in an order I did not know: I wrote down the ones I could not see at a glance, then opened the key. Lost: 1 on all five pages, 2 on three, 3 on the black page only; from 4 on, all seen. Half of the median at that distance: 43 / 2 = 22 %. It does not count because I had seen, in the first run's figures, that white on the cream page (4.5 apart) names good shots.

## Locked
Fri Jan  1 07:12:13     2027, nothing run on the twelve films yet with this tool. sha256 of the tool and of its reader:
`3d3f6e3f705985f01ca4ed4e7519149391ed1f51475835f920780f0e9b2e1674 *seen.cjs`
`03c0bcb71a6a3955695ae7182f36898d273382a07d4019b111b2a1b706f49c02 *read.cjs`

## After the result: a third rule, CHOSEN ON THE SAME FILMS, which counts for nothing but the next plan
Fri Jan  1 07:14:22     2027. Seen in the pictures: seven of the eight good shots named are white on the cream page, which can be read; and an egg (05-1) or a lid (12-2) is lost whole while the hand or the teapot it belongs to is seen. So: the second rule (3, 22 %), and a piece of a thing also counts alone, by its own part of the outline of the thing (its edges on the other pieces of the same thing still do not count), from 60 points on. No new number.

The tool kept in the repository is later than the locked one: it also writes the figures of each piece, for this third rule. The figures of the things did not change by a byte.
