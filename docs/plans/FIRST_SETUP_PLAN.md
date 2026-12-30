# FIRST_SETUP_PLAN: the first setup looks at the computer and picks its model

**Status: approved by the owner, 2026-12-30 (19:21, for the farm release after v0.0.72; 22:33, *"don't wait"*), being built.** The owner on [autobahn](https://github.com/tebjan/autobahn): *"yes keep this idea of scanning up and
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
| 10 to 23 GB | Gemma 4 12B | 8 GB | 26 of 28 |
| less, or no graphics card | Gemma 4 E4B | 6.6 GB | **not measured by us** |

- All four read pictures. A model that can't is never picked.
- **A Mac** shares one memory between everything: we count two thirds of it.
- **A big NVIDIA card** (Blackwell, 48 GB or more) starts on Ollama like the others. The panel then offers Basalt, which serves a class better.
- On a small computer the same 12B also reads scanned pages, so **19 GB less to download** than today.

## Steps

0. **Measure what the table assumes.** Size **S**, no code. The E4B on our 28 questions, in French too. The 12B with the card held to 12 GB. *Done when:* each row has our own figure, or
   the row changes.
1. **The choice, in one place:** a small table and one function, used by the setup, with a test for each row, for a Mac, and for a computer without a card. Size **S**.
2. **The screen above,** with the free disk space and a real download time, measured on the first seconds. If the disk is too small, it says so before starting. Size **S**. *Done when:* on
   a clean computer, one click gives a farm that answers with the model shown.
3. **The same scan in the client,** for *LlmOnLan at home*: one person, one computer, no farm. Size **M**. [Strata's measures](../research/AGENTS_AND_SMALL_MODELS_2026-12-29.md)
   (2026-12-30) say: Strata with 64 GB of memory, Ollama below. It waits for the same measure on one real student's computer.

## Limits to know

- **Speed can't be promised from a table.** We own cards of 96 GB and two Sparks, not a student's laptop. The screen says what fits, not how fast.
- **A farm already installed doesn't change.** Only a first setup, or a setup run again by choice.
- **Privacy:** the scan stays on the computer. Nothing new is sent.
- **Not in this plan:** several graphics cards in one computer (the scan reads the first), AMD and Intel cards (no memory figure read today: they'd get the smallest row; to check in step 0).

## Questions

1. **Steps 0 to 2?** Recommended: yes, in the farm's release after v0.0.72. *If no answer:* nothing is built, and I only take the measures of step 0.
2. **On a big card, Qwen4 straight away (37 GB), or Gemma first (19 GB) with Qwen4 offered in the panel?** Recommended: Qwen4, since the screen shows the time and lets you choose. *If no answer:*
   Qwen4.
