# *Plan capacity*, made useful again: the notes

**Status: notes asked by the owner, 2026-12-30** (the chat, 01:16: *"I see that the plan capacity is not really helpufull or
thourough, there is a lot of outdated info, and it lacks some measurements you should take notes to fix that"*). The notes
are below, written 2026-12-30 01:21 from the page as the live farm shows it (`/lol/capacity`), its code (`farm/src/capacity/`), and
[RESULTS](../spike/RESULTS.md). Step 1 corrects facts and is work approved in advance; steps 2 to 5 wait for a yes.
It follows [CAPACITY_BASALT_PLAN](CAPACITY_BASALT_PLAN.md) (21 December), which added *At a glance* on top and left
everything under it as it was in October.

## The short version

- **The page's most important number was wrong, against us** (corrected on `main`, step 1). For this farm's card it said **16** people *when everyone
  starts together*. Since then 32 people pressing Enter together passed the class rule in **19 runs of 20** (23 of 25 with the five of 30 December; 23 and 29
  December, Basalt v0.10.0, through the farm; the one miss was 5.10 s against 5 s, the first run after a start). So a
  class of 30 fits, and the page said it did not.
- **Everything below *At a glance* describes a farm we no longer run**: vLLM in October. Its seven cards give 21 pieces of
  advice; not one names Qwen4, the model all of this is about, and 13 of the 21 are for cards none of the school's farms has.
- **What was measured is a very simple class**: short text questions, thinking off, answers of about 110 tokens. No
  pictures, no documents, no tools, no voice beside it. The page did not say so.

## 1. What is out of date or wrong

| On the page | What is true | Where |
|---|---|---|
| RTX PRO 6000, Qwen4: *16 when everyone starts together* | **32**: 19 runs of 20 pass; first word at 4.7 to 5.1 s. 16 came from one run of 20 December that missed by 0.06 s | RESULTS, 23 and 29 December; `basalt.json` `cold` |
| *32 at once get 49 tokens a second each* | 59 to 81 (median) once under way, 49 to 60 for the slowest tenth | the same 20 runs |
| *48 people at once, 512k tokens each* | 48 share **one** store of about 7.6 million tokens: 159k each when all are full. 512k is the most one person may use, not what 48 have together | RESULTS, 16 December, Basalt's own `/metrics` |
| *48 people at once* and *16 when everyone starts together*, side by side | Two different tests, and nothing says which one a teacher should read. 48 new texts sent in the same second fail (first word at 7.5 to 8.3 s) | RESULTS, 16 and 20 December |
| The 21 picks of the seven cards | All for vLLM: Qwen3.6 (8), Gemma 4 12B (5), Qwen3.8 (4), Qwen3.8-Flash-Next (2), Ternary Bonsai (1), MiMo (1). The farm serves Qwen4 and offers Glimmer and Nano | the page; `basalt.json` `models` |
| *A class chatting* and *A Computer workshop*: Gemma 4 12B first | It scored 22 of 28 with thinking on, and gave way to Gemma 4 26B as the farm's default on 10 November. The catalog still called it *the farm's Ollama default* (corrected) | RESULTS, *Ollama's default* |
| *A near-frontier model for 1–2 teachers: MiMo on two Sparks*, estimated | DeepSeek-V4.1-Flash was **measured** on the PRO 6000 (120 tokens a second for one person; every coding task passed through Claude Code) and the page does not name it as measured | RESULTS, *The coding lab* |
| *Computer: not measured with voice and speech to text beside it* | Still true, and it is true of every number on the page, not of that card only | — |
| Prices | Of 5 to 7 October; the PRO 5500 was *coming soon* then | `catalog.json` |
| *Where the numbers come from* | Describes the runs of October and November; not a word on the December ones | `index.html` |

**Why it went stale.** The measured rows are typed by hand into `basalt.json`. Forty-eight class runs on Basalt were made on 23 and 29
December and written into RESULTS; nobody retyped them. It will happen again unless the page reads the result files.

## 2. Why it does not help

- **It answers with a table where a person asks a question.** *"I have a class of 30 on Tuesday, they will use pictures and
  LOL Vibe: does it hold?"* has no answer anywhere on the page.
- **Too much to read:** about 800 words before the details, 4,800 with the details open. The same paragraph about this farm
  is repeated on all seven cards, each time ending with *"The picks below are vLLM's"*.
- **It shows one box, and the school has three.** What the machines serve together, and what adding one brings, is the
  whole point of a small cluster, and it is not there.
- **Measured and estimated look alike.** Only 2 of the 21 picks were measured; the others are worked out from other models or other cards.
- **The words are ours, not a teacher's:** *calibrated*, *p95*, *cold start*, *fp8 KV cache*, *MXFP8*.

## 3. The measurements that are missing

What the class runs of December have in common: text only, about 4,000 tokens to read, thinking off, 400 tokens at most to
write. The list, the most useful first. All go through the farm, on Basalt v0.10.0, with the pass rule we have.

| # | The question a person asks | What to run | Machine |
|---|---|---|---|
| 1 | Where exactly does a class that starts together stop? | the class bench at 24, 30, 36, 40 and 48, five runs each (since 20 December only 1, 16 and 32 were run) | PRO 6000; then 10 and 12 on a Spark (8 passes, 12 failed once) |
| 2 | And with real answers, thinking on? | the same with thinking on and 500 to 1,000 tokens to write; note when the **answer** starts, not the thinking. With Qwen3.6, in November, 20 people waited 18 to 22 s for it | PRO 6000, Spark |
| 3 | And through the real app? | the class rehearsal with 10, 20 and 30 real clients. Open WebUI 0.14.3 sends about 11,000 tokens of tools before the question; the last run of this size was on Qwen3.6, 19 November | PRO 6000 |
| 4 | Everyone sends a photo | 8, 16 and 30 people, one picture each, together (tried at 16 on 29 December: the check misread the wording, so nothing is known) | PRO 6000, Spark |
| 5 | Everyone has a long document open | 10, 20 and 30 people at 40k, 100k and 200k each: where the shared 7.6 million tokens end, and what slows down then. Known: 30 at 40k pass; one new document of 300k makes the others wait 12 to 15 s | PRO 6000, Spark |
| 6 | Half the class codes in LOL Vibe | 20 chatting and 4, 8, 12 with LOL Vibe's own agent. Known: 28 chatting beside 4 coders pass, but with Claude Code and without the farm in front | PRO 6000, Spark |
| 7 | The plugins work at the same time | 30 people chatting while voice, dictation, scanned pages and document search each run | PRO 6000 |
| 8 | The three machines together | 60 people over the PRO 6000 and the two Sparks: how the clients spread, who is refused | all three |
| 9 | Glimmer and Nano for a class | rows 1 and 2 again. Nano went through a farm once, Glimmer never | PRO 6000 |
| 10 | What it costs in electricity | the card's power during 1 and 7, from `nvidia-smi`: watts idle, watts with a class, and so per person and per hour | PRO 6000, Spark |

**When.** Never while people use a farm: with the Farm app closed on the PRO 6000, and a yes for the Sparks. It is short
work: on 29 December, 21 recorded class runs and three engine starts took about eight minutes. Rows 3, 6 and 8 need more preparation than
running time.

**Left out on purpose:** the small cards (the owner, 4 October: they are not farm capacity), Basalt on RTX PRO 5000 and
5500 cards (nobody here has one: the page should say *not measured*, not estimate), and engines set aside.

## 4. The page to make

In this order, each part readable without the next:

1. **One sentence, and a yes or no.** *"This farm holds a class of 30, all starting together."* Under it, four or five
   everyday situations, each with *yes*, *with a wait* or *no*, the wait in seconds, and the date it was measured: a class
   that chats · everyone sends a photo · everyone has a long document · part of the class codes · with the voice on.
   A situation nobody measured says *not measured yet*.
2. **Your question.** How many people, doing what: the same table, read for that number.
3. **The school's machines together:** what each one adds, and the total.
4. **Which model for what:** the three cards of today, shorter.
5. **If you buy a machine:** one line a card. Measured first; an estimate says so in the same line.
6. **Details, folded:** the tests, their dates, their files, and the pass rule in words.

October's estimator leaves the page. The presets still call its code (`presets.js` over `recommend()`), so the code stays
until they no longer need it.

## 5. Steps

1. **Correct what is already measured** (**S**; facts only, no new page). **Done the same night, released in farm-v0.0.72:** the
   row of the PRO 6000 (32 together, the speeds), the memory said to be shared, what the class test was made of, Gemma 4 12B's
   label; the presets quote the same row. The farm's test counts the 20 runs in the result files. The other rows are still typed by hand.
2. **Rows made from the files** (**S**): a script builds the measured rows from `docs/spike/results/`, as
   `coding_lab_tables.js` does for the coding lab, and the farm's test fails when a newer class run is not in them.
3. **The measurements**, rows 1 to 7 first (**M**; the farm closed).
4. **The page of section 4** (**M**). *Done when* somebody who does not know the project says, in under a minute, whether
   Tuesday's class holds.
5. **The three machines together and the electricity** (**S** each), then the prices of the day.

## What needs the owner

- **A yes for steps 2 to 5**, and for October's estimator leaving the page.
- **An evening with the Farm app closed** for step 3, and the word for loading the Sparks (rows 1, 2, 4, 5, 6 and 8).
