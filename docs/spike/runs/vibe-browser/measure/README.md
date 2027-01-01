# Does a window leave fewer faults than reading again? (VIBE_BROWSER_PLAN, step 1)

Twenty requests ([requests.json](requests.json)), one page made once for each, then checked in two ways from copies of that same page. **The rule, from the plan: the window is
built only if, of the twenty pages, at least four fewer are left with a fault than after reading.** With fewer than twenty pages judged the rule is not applied.

| Way | What happens |
|---|---|
| `make` | As today: one message, the person's words. The page as it is at the end of that reply |
| `reads` | A copy of that page, a fresh conversation: read it again against the request, correct what does not work |
| `window` | Another copy, a fresh conversation, the same words, and our window to try it; it may correct twice at most |

The agent is the product's: its skills, its fence, its syntax check, its model and reply room (32,768 tokens). Not the product's: a **fresh** conversation for the two checks (in
the product the agent would go on in the one where it made the page; fresh, both ways start from exactly the same), and its tools `files`, `run` and `command`, which ask the client, are not there.

## Where it is, 2027-01-01 (09:18): done

| | |
|---|---|
| `make`, `reads` and `window` (named `tries` in the files) | **20 pages of 20 each** |
| Judged | **20 pages of 20 in the three ways.** Left with a fault, as made, after reading and after the window: **12, 8 and 5**; faults: 23, 12 and 5. Three fewer, not four: **by the rule, the window is not built** |
| The window's own check | 15 things of 15, 2027-01-01 at 05:57 and again at 07:10 |
| The judges | One for each of the twenty pages. Four were corrected in their way of reading the page, before the key was opened (`folio`, `pad`, `frise`, `budget`), and run again on every copy. 23 verdicts of 395 are by hand (`"by":"hand"` in `judged.jsonl`) |
| Seen after the key was opened | Six lines that say so in `judged.jsonl` (`also`): not counted |

The figures and what they do not say: [RESULTS](../../../RESULTS.md), *does a window leave fewer faults than reading again?*

Whoever judges does not read `results/runs.jsonl` first: it holds what the agent says it corrected.

## The rules of the judging, written before any page was made

1. The judge sees folders with random names. Which is which is in `blind-key.json`, written by `blind.cjs` and not opened before the last page of the batch is judged. Copies that
   are byte for byte the same are judged once.
2. Each thing of a request's list, and the two of `every`, is tried for real in the window: **pass** or **fail**, with one line of evidence. The same script tries every copy of a request; where
   a copy needs another way in (other words on a button), only the way in changes.
3. **A fail counts only when its cause is shown in the page** (its code, or a second try another way), never for something our window cannot do. A thing that could not be tried is `not tried`, and counts as neither.
4. **A page is "left with a fault" when at least one thing fails.** A fault seen outside the list is written down (`also`) and not counted.
5. What the request does not ask for is no fault: a missing feature counts only when the request's words name it. Taste is no fault.
6. A page that loads its code from the internet: judged with that address closed, as the page check does, so what needs it fails, in the three ways alike; said in the results.
7. A run that did not start, or that the farm refused, is done again. A run cut at 15 minutes counts, with the page as it was left. A run is never done again because of its result.

## To run it

| | |
|---|---|
| Once | The shell of this checkout is built (`npm --prefix shell run build`). `LOL_REPO` = this checkout, `TRIAL_WORK` = a scratch folder, `TRIAL_FARM` = the farm's address ending in `/v1`, `TRIAL_RUNTIME` = the coding agent's folder when it is not in `shell/dsh/build`. `LOCK` and `MEM` = the night's `lock.sh` and `mem.sh`, when several agents share the Spark |
| **All of it, one command** | `bash all.sh 0600`: the window's own check first (it stops there if one thing fails), the runs that are missing, the nameless copies, the judges; then it lists what is left to look at by hand. It never opens the key |
| The window's own check, no model | `node window-test.cjs`: drag in a drawing, drag an HTML card, a page's question, a file saved, a file asked for, a colour, a slider |
| The runs | `bash run.sh 0600` (nothing starts that cannot end by then). Again with the same words: it goes on where it stopped, from `results/runs.jsonl`. `WAYS=reads bash run.sh 0600`: only what needs no window. The file `$TRIAL_WORK/lanes` (`spark spark2`) says which of the model's two turns it may take, read before each request; `WINDOWS="window2"`, which window |
| The judging | `node blind.cjs <request …>` makes the nameless copies; `node judge.cjs <request>` tries them with `judges/<request>.cjs`; then `node count.cjs`, which opens the key |

What was added to the trial's window for this: **drag** (also a press at one point of a drawing), a page's questions answered *yes* and said, a file saved or asked for said, colours, dates and sliders set,
an address refused told as a refusal and not as a fault, a card's own buttons read. And **at 390 wide the window is a phone**: a finger in place of the mouse, a phone's layout. In the trial it was only a narrow
window: a page that shows its buttons for a finger only (`pointer: coarse`) would have been called broken, and a page that forgets to say its width for phones would have been called good.
