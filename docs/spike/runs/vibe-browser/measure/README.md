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
