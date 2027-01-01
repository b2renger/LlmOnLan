# FIRST_SETUP_PLAN: the first setup looks at the computer and picks its model

**Status: approved by the owner, 2026-12-30 (19:21, for the farm release after v0.0.72; 22:33, *"don't wait"*). Step 0 is done; steps 1 and 2 are built (2026-12-30), not tried on a clean computer, released in farm-v0.0.73; step 3 is not started.** The owner on [autobahn](https://github.com/tebjan/autobahn): *"yes keep this idea of scanning up and
seeing what's best"* (2026-12-29), then *"write the plan"* (2026-12-30 13:56). autobahn says it *"scans your machine, picks the best models it can run and
downloads everything"*. We take the idea only: its engine is closed and has no licence.

## What you would see

You install the Farm app on a computer. Before any download, one screen:

> **This computer:** RTX 4070, 12 GB of graphics memory, 64 GB of memory, 210 GB free on disk.
> **The model that suits it:** Gemma 4 12B. It reads pictures. 8 GB to download, about 22 minutes on this connection.
> **[ Install ]**  Choose another model ▾

*Choose another* lists the others with one honest line each: *too big for this card, it would answer slowly*, or *smaller and quicker, it makes more mistakes*.

## What happens today

- The app downloads **the same model for everyone**: Gemma 4 26B, 19 GB, then Gemma 4 12B, 8 GB, which reads scanned pages (`farm-app/src/main/installer.ts:35`).
- On a card of 12 or 16 GB the 26B doesn't fit. Ollama then keeps a part of it in the computer's ordinary memory, and answers slowly. Only a Mac with less than 32 GB gets a
  warning.
- The free space on the disk is not looked at.
- The scan exists (`farm/src/systemInfo.js` `detectHardware`), and the panel uses it later. The setup doesn't.

## What it would pick

| Graphics memory | Model | Download | What we know of it |
|---|---|---|---|
| 48 GB or more | Qwen4 35B | 37 GB | the class's model today |
| 24 to 47 GB | Gemma 4 26B | 19 GB | 28 of 28 on our quality check |
| 12 to 23 GB | Gemma 4 12B | 8 GB | 27 of 28; 11.0 GB of the card, two people at 32k each (2026-12-30) |
| less, or no graphics card | Gemma 4 E4B | 6.6 GB | 27 of 28; 5.7 GB of the card, two people at 16k each (2026-12-30) |

- All four read pictures. A model that can't is never picked.
- **Where Basalt or Strata can run one of the panel's three starts, the first model is the E4B, whatever the card** ([STARTING_PRESETS_PLAN](STARTING_PRESETS_PLAN.md), the owner, 2026-12-31): an RTX 50, an RTX PRO Blackwell, a DGX Spark, or an NVIDIA
  card with 64 GB of memory on Windows. 37 GB for a model you replace an hour later would be a waste. The panel then opens on *Get started*. The table holds for the others: a Mac, Linux with an older card, no card.
- **A Mac** shares one memory between everything: we count two thirds of it. So a Mac with 16 GB counts for 10: the 12B, which takes 11, doesn't fit there, and it gets the E4B.
- **A big NVIDIA card** (Blackwell, 48 GB or more) starts on Ollama like the others, with the E4B. The panel's *Get started* then brings Basalt with the model you pick.
- On a small computer the same 12B also reads scanned pages, so **19 GB less to download** than today.

## Steps

0. **Measure what the table assumes.** Size **S**, no code. The E4B on our 28 questions, in French too. The 12B with the card held to 12 GB. *Done when:* each row has our own figure, or
   the row changes.
1. **The choice, in one place:** a small table and one function, used by the setup, with a test for each row, for a Mac, and for a computer without a card. Size **S**.
2. **The screen above,** with the free disk space and a real download time, measured on the first seconds. If the disk is too small, it says so before starting. Size **S**. *Done when:* on
   a clean computer, one click gives a farm that answers with the model shown.
3. **The same scan in the client,** for *LlmOnLan at home*: one person, one computer, no farm. Size **M**. [Strata's measures](../research/AGENTS_AND_SMALL_MODELS_2026-12-29.md)
   (2026-12-30) say: Strata with 64 GB of memory, Ollama below. It waits for the same measure on one real student's computer.

## What was built (2026-12-30)

- **The choice** (step 1): `farm/src/firstModel.js`, the table above and one function, with the screen's sentences. Tested at every edge of the table, for Macs of 8 to 96 GB, a DGX Spark (its
  shared memory counts two thirds as well), a computer with no card, and an AMD or Intel card (nothing is read of it: the last row, and the screen says so).
- **The screen** (step 2): the computer in one line, the model and why, what there is to download in all (the model, the second one that reads scanned pages beside the two biggest, the farm's
  programs), and the time, measured on at most 3 seconds and 64 MB of a model file. *Install*, and *Choose another model*. Too little disk is said there and *Install* is off; the farm leaves
  10 GB free, as everywhere else. While the model downloads, its bar runs over the whole of it, with the time left.
- **It says what we measured and nothing more:** *28 of 28 right on our quality check* for Gemma 4 26B, *27 of 28* for the three others (Qwen4 said 28 until 2026-12-31: a wrong figure). The line *it makes more mistakes*
  of the first draft is not used: one question apart is not a difference people would see.
- **The two small models, measured** (step 0, 2026-12-30, 23:30 and 23:45, on the RTX PRO 6000). The E4B, two people at 16k each: 5.7 GB of graphics memory, about 260 tokens a second for one
  person. In French, 1.6 refused words in a thousand. The 12B, the card held to 12 GB, two people at 32k each: 11.0 GB, all on the card, about 180 tokens a second; in French, 0.8. Both read a picture. **The
  table changed with it:** the 12B from 12 GB, not from 10. Not measured: their speed on a small card, on a Mac, or on a processor alone.
- **An installed farm doesn't change.** A setup run again shows the farm's own model first, its settings kept. A first setup that stopped half-way can take another model: the first one is
  not downloaded any more.
- **The panel's *Balanced* preset** would have downloaded the 26B on a 12 GB card. On a computer too small for the 26B, it now keeps the 12B or the E4B, whichever
  the farm serves.
- **Proof without the card:** the app's own setup with a stand-in 12 GB card and a stand-in Ollama downloaded the model shown and wrote it; a real `lol up` on the farm it wrote then listed
  that model and answered a chat. Not proved: a real clean computer, with the real downloads.

## Limits to know

- **Speed can't be promised from a table.** We own cards of 96 GB and two Sparks, not a student's laptop. The screen says what fits, not how fast.
- **A farm already installed doesn't change.** Only a first setup, or a setup run again by choice.
- **Privacy:** the scan stays on the computer, and nothing about it is sent. To say how long the download takes, the screen reads at most 64 MB of the model's file
  from Ollama's registry as soon as it opens, before *Install* is pressed: the same address the download then uses.
- **Not in this plan:** several graphics cards in one computer (the scan reads the first), AMD and Intel cards (no memory figure read today: they'd get the smallest row; to check in step 0).

## Questions

1. **Steps 0 to 2?** Recommended: yes, in the farm's release after v0.0.72. *If no answer:* nothing is built, and I only take the measures of step 0.
2. **On a big card, Qwen4 straight away (37 GB), or Gemma first (19 GB) with Qwen4 offered in the panel?** Recommended: Qwen4, since the screen shows the time and lets you choose. *If no answer:*
   Qwen4.
