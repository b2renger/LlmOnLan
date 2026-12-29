# The farm's capacity page and presets, brought up to Basalt

**Status: asked by the owner, 2026-12-21** (the chat, 11:19: *"update the plan capacity we have in the farm with the
new data and new recommendation. Aswell as new recommandation fo the use case / presets we have (balanced, documents,
vibe and computer)"*). The recommendations themselves, with every number, are in
[the report of 2026-12-21](../reports/2026-12-21-tests-and-capacity.html). This plan says what changes in the farm so
that its own pages say the same. Step 4 is [BASALT_SETTINGS_PLAN](BASALT_SETTINGS_PLAN.md), approved and built 2026-12-21. Steps 1, 2 and 4 are released in farm-v0.0.68; step 3 is left.

## What is true today (`main`, farm-v0.0.67)

Read in the code and run on 2026-12-21:

- **The capacity page knows vLLM and llama.cpp only.** `farm/src/capacity/estimator.js` is a model of vLLM's batching
  fitted in October (`meta`: *measured.json 2026-10-07*), and its measured cells are keyed `<box>/vllm/<model>`. Asked
  today for *A class chatting* (30 people), `scenarios.js` `recommend()` answers: on an RTX PRO 6000, **Qwen3.6 on vLLM,
  96 people, measured**; on a DGX Spark, **Gemma 4 12B, 11 people, estimated, does not cover 30**. Nothing in
  `farm/src/capacity/` names Basalt, Muse Glimmer, Mistral 5 Nano or DeepSeek.
- **The Presets card refuses on a Basalt farm.** `up.js` `makePresets` ▸ `refusal` returns `externalRefusal()` for any
  external engine (*"This farm routes to a server it does not run…"*), and Basalt sits in the external slot. The
  school's three farms serve Basalt, so no preset can be applied on any of them.
- **Basalt's seats and window are set in the config file only** (BASALT_SETTINGS_PLAN).
- **Setting Basalt up on a DGX Spark writes 8 seats** (`basaltSetup.js` `blockFor`: *the Spark's vLLM held 8 at 32k;
  Basalt there is not measured*). It is measured now: 8 people from a cold start, 16 once under way at 20 tokens a
  second each (RESULTS ▸ *The coding lab*: the engine reached directly, 16 seats, a window of 262,144 tokens, not
  the farm's 524,288).

## What the measurements say (the report has the tables)

- **RTX PRO 6000, Qwen4-35B-A3B on Basalt, through the farm:** 48 seats pass the class rule at a window of 64k and of
  524,288, with the plugins' 20 GB kept free (RESULTS, 2026-12-16 and 12-17). The engine alone: 64 once under way.
- **One window for every use:** 524,288 tokens a person costs no seat. On vLLM the presets traded people against
  context (48 at 64k, 24 at 128k); on Basalt they have nothing left to trade.
- **So on a Basalt farm the four presets differ by their plugins only.** LOL Vibe no longer needs document reading
  off: memory is not short.
- **A DGX Spark: a group of 8 to 16** on Qwen4.

## Steps

1. **A preset can be applied on a Basalt farm.** Where the farm runs Basalt (`external.basalt` set), a preset's pick
   keeps the engine, the model, the seats and the window as they are, and switches the plugins. Its reasons quote the
   measured rows for this card. The LOL Vibe preset keeps document reading on there. A server the farm does not run
   (`external.basalt` null) is refused as today. One runnable check: the picks for a Basalt box on a PRO 6000 and on a
   Spark; Apply changes plugins only and touches no engine control; the refusal stays for an operator's own server.
   **M.** Farm (`presets.js`, `up.js`, the panel's card text, `farm/README.md` ▸ *Presets*).
   **Built on `main`, 2026-12-21:** the measured rows are data (`farm/src/capacity/basalt.json`, the rows step 2
   will list); the farm's suite 345 on both Nodes with its test. **Pressed in the panel of a real Basalt farm**
   (2026-12-21 14:42–14:43, a scratch farm, the Farm app closed): Review shows the plugins only, Apply took 11 s and
   restarted nothing. It found that a pick looked the served model up in the capacity catalog, which holds Qwen4 but
   not Nano or Glimmer: their measured rows were never quoted. It now uses Basalt's library (`basaltModelOf`, as the
   capacity page does), and LOL Vibe's sentence no longer names a 64k window on Basalt.
2. **The capacity page shows Basalt's measured rows and recommends from them.** A data file beside `measured.json`
   with one row per box, model and setting (people from a cold start and under way, tokens a second alone, the first
   word, the date, the RESULTS section). On a card where Basalt was measured, *A class chatting* and the other cards
   put the measured Basalt row first; a pair that was not measured gets no estimate (the vLLM model does not describe
   Basalt). Models a farm cannot serve yet (Glimmer, Nano) are listed as measured, not recommended. One runnable check:
   a class of 30 on a PRO 6000 picks Qwen4 on Basalt with 48; a Spark answers 8 to 16 and does not cover 30.
   **M.** Farm (`capacity/`, its page, the suite's *capacity scenarios*).
   **Built on `main`, 2026-12-21, more narrowly than written above:** the rows are shown **apart**, a table above
   the cards and one line on each card for this farm's GPU (*"measured, not estimated"*), and a farm that serves
   Basalt gets no estimated line for its own model. The numbered picks stay the estimator's, for vLLM, and the
   page says so. Why not as picks: a row was measured in its own conditions (4,000-token prompts and 8,000-token
   conversations), which are not a card's 32k, 64k or 128k each, so ranking it among the cards' picks would claim
   a cover nobody measured. Its test, and the page looked at on a stand-in status of a PRO 6000 serving Basalt.
3. **16 seats on a DGX Spark** for a new Basalt setup (`blockFor`), with its test and the README's line. **Measured and
   built 2026-12-21** (through spark-59f9's farm: 16 pass under way, 8 from a cold start; RESULTS). A Spark
   already set up keeps its 8 until step 4, or until the owner changes its file. **Not measured through a farm's gate
   on a Spark, nor at the farm's window of 524,288:** to measure first, at night over SSH (it loads the Spark: the
   owner's yes for that run). **S.**
4. **Basalt's seats and window from the panel** ([BASALT_SETTINGS_PLAN](BASALT_SETTINGS_PLAN.md), waiting for its yes).
   With it the Documents preset can offer 1,048,576 tokens for a small group.
5. **The docs with each step:** `farm/README.md` (*Presets*, *Multiple users & capacity*), `docs/context/farm.md`, the
   capacity page's own text.

## Not in this plan

- Glimmer or Nano as a farm's model (both are in the panel's Basalt library since farm-v0.0.68, Glimmer with Meta's
  under-18 line).
- Refitting the estimator: it stays vLLM's. Basalt is shown as measured, never estimated.

## What needs the owner

- **Step 3's measurement** on a Spark through its farm (a night run over SSH that loads the Spark).
- **BASALT_SETTINGS_PLAN** (step 4): yes or no, as asked on 2026-12-16.
