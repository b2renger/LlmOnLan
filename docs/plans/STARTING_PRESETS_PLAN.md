# STARTING_PRESETS_PLAN: three presets to get a farm started

**Status: approved by the owner, 2026-12-31 (00:48).** *"In the farm we should offer better preset to get started. For a few users on any card : strata, for a class or a blackwell card : basalt. General purpose and good tool calling and french, should be mistral nano; code muse glimmer; fast qwen4."* **Step 1 is built (2026-12-31, released in farm-v0.0.73). Steps 2 and 3 are done for Strata (2027-01-02, for farm-v0.0.75).** Left: Ollama, and step 4.

## What the operator sees

At the top of the panel, **Get started**: three buttons, in this order. Each says its model, for how many people, what it downloads, and, when this computer can't run it, why.

| Preset | Model | For |
|---|---|---|
| **General** | Mistral 5 Nano | Chat in good French, documents, pictures, the tools (Blender, ComfyQ) |
| **Code** | Muse Glimmer 1.5 30B | LOL Vibe's agent, a coding lab |
| **Fast** | Qwen4 35B-A3B | The most people at once, the quickest answers, very long documents |

One press shows what will change. **Apply** does the whole of it: the engine's setup if it is missing, the download, the switch.
- **The farm keeps serving during the download.** At its end it switches by itself only if nobody is connected. Otherwise the panel says **Ready**, with a button **Switch now**: a class is never cut off by a download that ends.
- **If the new model doesn't start, the farm goes back to the one that served before**, and says why.

**The same three models exist for every engine, and the computer chooses the engine:**
1. **Basalt**, when the graphics card is an NVIDIA Blackwell and the model fits in it.
2. Else **Strata**, for a few people: what the card can't hold stays in the computer's ordinary memory.
3. Else **Ollama**, whose library has the three as well (53, 19 and 37 GB, read 2026-12-31). Fast only for now: the two others were not measured there.

**A button never installs another model under its name.** When none of the three can run that model here, or when we have not tried it, the button is grey and says so. A big card that is not a Blackwell and serves a class is sent to vLLM, under *By use*.

The four presets there today (Balanced, Documents, LOL Vibe, Computer) stay under them as **By use**. The farm remembers the two apart: which start was chosen, and which use.

**The Farm app's first screen** joins up with it. Where one of the three can run on Basalt or Strata, it installs a small model only (Gemma 4 E4B, 6.6 GB, the one that answers if an engine fails) and the panel opens on *Get started*. Nobody downloads 37 GB and then 60 more.

## What we know, and what we don't

**On Basalt, all three are measured** (`farm/src/capacity/basalt.json`):

| | RTX PRO 6000, once a session is under way | The same, when everyone starts together | DGX Spark, under way | Download |
|---|---|---|---|---|
| General | 32 people | 16 | 4 | 59 GB |
| Code | 48 people, at half Qwen4's speed | 16 | 1 or 2 coders | 19 GB |
| Fast | 48 people | 32 | 16 | 62 GB (34 on a Spark) |

- **The choice agrees with the measures.** Nano: 1.0 French word in 1,000 refused by a spell checker, where Qwen4 has 4 to 7 with its new settings; 48 of 48 Blender requests. Glimmer: 6 of 6 two-file projects, 45 of 45 on the agent's tasks. Qwen4: the fastest for a class.
- **For a class of 30 that starts at the same moment, only Fast holds.** General's card says so. On a DGX Spark, a class takes Fast.
- **Two licences to show before the download.** Glimmer: Meta's usage policy says not for people under 18. Nano is a preview, and a business that sells access to it needs a separate licence.
- **Only two Blackwell computers were measured.** On an RTX 50, a preset says *not measured on this card* and gives no number of people.
- **General on a card under 59 GB was never tried,** and its button is grey and says so. Not *it doesn't fit*: Basalt can keep a part of Nano in the computer's memory (its own page, [mistral5.md](https://github.com/jesdga95/basalt/blob/v0.10.0/docs/models/mistral5.md), lines 76 and 77 in v0.10.0:
  *"With ample RAM, the card can cache copies of experts held in RAM (about 270 of 512 a layer on a 32 GB card)"*). Nobody has measured how fast that is. Glimmer can't be split that way: it needs its 19 GB on the card.
- **Asked again on 2027-01-02, by night, on a Spark, beside the two others** (RESULTS, *Mistral 5 Nano for a night*): nothing in the presets changes, and **one of the reasons for Nano is weaker**. Documents: the three are equal, 20 of 20. The tools (Blender, Twinmotion, Unreal): Qwen4 is as good, three to five times faster. What still speaks for Nano in General: its French, and a request read word for word. The owner decides.
  *Good tool calling*: 20 of 20 on a folder of documents, 12 of 12 on two tasks of LOL Vibe's agent (Qwen4 missed five Arduino lamps of six), 6 of 9 in Unreal (Qwen4 9, Glimmer 6: nine tries a side, no proven difference), 18 of 24 in Blender, Twinmotion and Unreal with pictures (Qwen4 19). A forced JSON form is right 72 times of 72, where Glimmer needs it in words.
  Two things for whoever chooses it: **it is the slowest of the three** on a Spark (a middle of 26 s for a question on documents, Qwen4 7 and Glimmer 18), and asked *why* something is wrong in Unreal, it explains and leaves the repair to the person. Nano's French was not measured again; Glimmer's was: 1.5 words refused in 1,000, near Nano's 1.0. Measured with our own conversion of 18 December, not the file the button downloads.
- **Nano reasons even when asked not to:** a chat's title takes it 2 to 4 seconds, where Qwen4 takes half a second. Nothing comes back empty (8 of 8, 2026-12-31).

**On Strata, the three are measured** (2027-01-02, on a big card held to a small one's size: [RESULTS](../spike/RESULTS.md), *Strata 0.2.49*). Tokens a second for one person:

| The card held to | General (Nano) | Code (Glimmer) | Fast (Qwen4) |
|---|---|---|---|
| 24 GB | 67 to 84 | 42 | not asked again |
| 16 GB | 68 to 82 | 39 | 186 to 241 (about 120 on a real RTX 4080 SUPER) |
| 12 GB | 29 to 41 | 34, and 7 s before the first word of a new text | 151 to 180 |
| 8 GB | 15 to 30, and 5 s before it | a short question took 37 s | 56 to 61 |

**So General is offered from 8 GB, with 64 GB of memory; Code from 12 GB, with 32 GB; and each says its speed, with Fast's beside it.** Not tried: a real small card with General or Code, LOL Vibe's agent with Code on Strata, a card with document search on it.

What we had read before, in Strata's own pages (2026-12-31, v0.2.47):

| | Strata's own words | What is left to know |
|---|---|---|
| Nano, *Compact* | 38 GB; "40 GiB VRAM + RAM"; starts on 8 GB of graphics memory | speed, right answers, French, memory held |
| Glimmer | 11 to 16 GB; fits cards of 11 to 32 GB | the same; which size keeps its coding |
| Qwen4, *Balanced* | measured 2026-12-30: 27 of 28, 80 tokens a second on 8 GB | the farm's own run on a real card |

- Strata has a build of each for AMD, Intel, a Mac and Linux too. **"Any card" is, for now, Windows with an NVIDIA card:** what we tried. Each other kind waits for one real computer to try it on.
- On Ollama, Nano and Glimmer were never measured either.

## Steps

1. **The three presets on Basalt, and Fast on Strata and Ollama**: what is measured. General and Code are grey elsewhere until step 2. The first screen as above. *Done when:* on a stand-in of each kind of computer (PRO 6000, Spark, an RTX 50 of 32 GB, an RTX 40, a Mac), the three buttons say
   the right engine, people and download, or why not; Apply ends on a farm that answers with that model; with somebody connected it waits for **Switch now**; a refused download, a failed one, and a model that doesn't start each leave the farm as it was.
   **Built 2026-12-31:** `src/starts.js` (the three, the engine for this computer, the people measured on it, one path for Apply), each pack's memory with its source in `basalt.json`, the panel's *Get started*, `start` beside `preset` in the config, the Farm app's first screen. The setups, the downloads and the switches are the panel's own.
   How it works: [farm.md](../context/farm.md) ▸ *Get started*. **Still to see on a real card:** one press of each button, on this computer ([EVENING_FARM_CLOSED](EVENING_FARM_CLOSED.md), the script is ready) and on a Spark.
*Asked again by the owner on 2027-01-01 (19:03): "in strata we should be also able to serve mistral nano and muse glimmer". Steps 2 and 3, for Strata, are for farm v0.0.75.*

2. **Nano and Glimmer measured on Strata, and on Ollama where they fit**, on this computer's card held to 8, 12 and 24 GB (Nano takes about 40 GB of memory: an evening with this computer's farm closed): the 28 questions, French, speed for one and for four people, memory held, a tool call. **Nano with Basalt on a 32 GB Blackwell card with 64 GB of memory or more** belongs here too, and no computer of ours can measure it: it waits for one lent, or for someone's own figures. *Done when:* the figures are in RESULTS, and each model is offered or refused with its reason.
   **Read on 2026-12-31 in the version we pin (control program 0.1.98), nothing run:** it has both models, each file with its size and checksum.
   - Nano is under its other name, *NemoChonk*: `NemoChonk-Nano-95B-A7B-Compact.strata` with its drafter, its vision part and its tokenizer, 41 GB in all (`strata_control/nemochonk_family.py`). *Ultra* is 12.5 GB more.
   - Glimmer: ISTA-DASLab's builds, from *IQ2_XS* to *IQ3_S*, 15 to 17 GB with the drafter and the vision part (`glimmer_family.py`).
   - **Each has an engine of its own** (`strata-nemochonk`, `strata-glimmer`), not Qwen4's: two more programs to pin, with their checksums.
   - **Conversations on the disk** (read on 2027-01-01 in the source of 0.2.48; the line before this one said the two engines weren't read, and that only Hy4's went to the disk): each can, by a way of its own, and each has a switch. The farm closes both, and refuses an engine that
     doesn't say so at its start ([STRATA_ENGINE_PLAN](STRATA_ENGINE_PLAN.md) ▸ *Moving its pin*).
   - **The builds taken** are GSQ-RCO *IQ3_XXS*, by ISTA-DASLab: 37 GB for Nano, 12.6 for Glimmer, without the drafters. Strata runs this one of Nano since 0.2.48, and it takes 2 to 4 people.
   **Ready to run** (2027-01-01): [`strata.mjs`](../spike/runs/closed-farm/strata.mjs) and [`strata-disk.mjs`](../spike/runs/closed-farm/strata-disk.mjs) take `STRATA_MODEL`. **Done for Strata on 2027-01-02** ([RESULTS](../spike/RESULTS.md), *Strata 0.2.49*): both are slower than Qwen4 on every size, and Glimmer too slow on 8 GB. Ollama was not asked.
3. **Nano and Glimmer on Strata in the panel:** the pinned files, as Qwen4's (size and checksum in our code). **Built on 2027-01-01, before step 2's measures, at the owner's word** (*"in strata we should be also able to serve mistral nano and muse glimmer"*): a choice of three models in the Strata section, and
   the panel gives each one's measured speeds (2027-01-02). **Get started uses them since 2027-01-02.** The line here left that to the owner; their two messages had said it: *"For a few users on any card: strata … general … mistral nano, code muse glimmer, fast qwen4"* (2026-12-31, 00:48) and the one above (2027-01-01, 19:03).
   General and Code run with Strata where Basalt can't, as the table above says, and are grey with the reason elsewhere. How it works: [farm.md](../context/farm.md) ▸ *Get started*. **Still to see:** one press of each on a real small card.
4. **Another kind of computer** (AMD, a Mac, Linux): one at a time, when someone has one to lend.

**Before the release:** Strata's own run behind the farm ([STRATA_ENGINE_PLAN](STRATA_ENGINE_PLAN.md) step 3), its sentence in the privacy page, and the owner's word.
