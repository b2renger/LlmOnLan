# Basalt's context, seats and pictures from the panel

Status: approved by the owner, 2026-12-21 (the chat, 12:22: *"4, yes"*); **built the same day** (released in farm-v0.0.68), with the
model switch the owner asked for at the same time (*"In basalt we need to be able to have button to switch models"*):
farm/README ▸ *Basalt, run by the farm*, and DEVLOG 2026-12-21. **Clicked in the panel** of a real Basalt farm the
same day (14:43–14:45): Serve switched Nano to Qwen4 in 43 s, a picture read; the form's 256k and 24 seats applied in
41 s. Written 2026-12-16 (session n° 36, by evening).

**The owner, 2026-12-16 21:17:** *"64k is short when working with almost anything, how far can we go ? i'd say we
would need at least 512k (default) and we should be able to push to the full to 1M even if it means reducing the number
of seats."*

## What is true today (farm-v0.0.64 and `main`)

- Basalt's window, seats and pictures are set **only in the farm's config file** (`external.contextLength`,
  `external.parallel`, `external.vision`). The panel refuses a change for any external engine (`up.js`
  `setContextLength` and `setSlots` return `externalRefusal()`), the one the farm runs itself included.
- The farm reads its config only at start, so a change means closing and opening the Farm app.
- Measured on the PRO 6000 (n° 36, scratch farm, `--image-remote-only`, vision on, 524,288 tokens; RESULTS):
  - Basalt granted all 48 seats at 524,288, and an elastic pool of 7,646,208 tokens (its `/metrics`).
  - A 492,395-token prompt found its hidden fact, first token at 21.4 s.
  - 48 people on 8k conversations passed (first token p95 3.3 s, decode p10 42.3), as at 64k.

## What it would change

1. **In the panel's Basalt section**, the controls the other engines have:
   - **Each person's window:** 64k, 128k, 256k, 512k (recommended), 1M. Qwen4's own limit is 1,048,576.
   - **People at once:** 1 to 64.
   - **Pictures:** on or off. On only for a pack with a vision tower; Qwen4's has one.
2. **Apply** writes `external.contextLength`, `external.parallel` and `external.vision`, then restarts Basalt as a
   job: about 40 s to load, with people told *starting* meanwhile, as at a switch.
3. **The trade line says what Basalt does:**
   - The seats share one pool, and each person can reach the whole window.
   - The GPU bounds how many long conversations run at once.
   - Past its free memory, Basalt moves experts to RAM and slows down.
   - It does not say seats × window.
4. An operator-run external server keeps the refusal: the farm cannot change what it did not start.

## What it does not change

- **LOL Vibe and the coding agent stay at 256k** (`shell/src/main/studio.ts` `agentWindow`, LOL Vibe's
  `trustedBudget`). Raising them is a client change, with its own question: a coding agent that reads 500k tokens at
  every step waits about 20 s each time.
- Downloads from the panel and presets stay phase 2 of [BASALT_ENGINE_PLAN](BASALT_ENGINE_PLAN.md).

## Open questions measured or to measure

- **The class with long documents beside it** (bench B, n° 36): 30 people on 8k conversations while two people send
  fresh ~300k-token documents. Result in RESULTS.
- **1M once**, then back.
- **A farm that starts on Basalt** keeps free, for plugins not running yet, what they will take (the SVG tracer 10 GB,
  document search 1.5 GB), plus document reading's 9 GB. Basalt's pool is sized once those are running. How much
  slower that makes long conversations, against a switch from the panel, is not measured.

## Tests

- The panel shows the three controls in Basalt's section, and none for an operator-run server.
- Apply persists the three keys, restarts Basalt, and reports *starting*.
- `basaltArgs` passes the new window, seats and `--vision dynamic`; the gate's seats follow.

**Size:** S–M, farm only.
