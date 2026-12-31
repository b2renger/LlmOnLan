# STRATA_ENGINE_PLAN: Strata as an engine beside Ollama

**Status: approved by the owner, 2026-12-30 (19:37, 22:33).** *"we should have it as an alternative to ollama"*. For the farm's release after v0.0.72. **Steps 1 and 2 are
built; step 3, the real Strata behind the farm, on this computer's card used as one of 7 and of 12 GB, passed on 2026-12-31 ([RESULTS](../spike/RESULTS.md)).**

[Strata](https://github.com/Niko1221/Strata) (MIT) runs one model, Qwen4 35B, on a small graphics card: what the card can't hold stays in the computer's ordinary memory. Measured on
2026-12-30 ([RESULTS](../spike/RESULTS.md)): on a card of 8 GB, 80 tokens a second where Ollama gives 30, with answers as good.

## Who it is for

**A few people, with a gaming computer** (the owner, 2026-12-31: *"for a few users on any card: strata"*; *one person at home* until then). Never a class: they share its speed. On an 8 GB card: 77 tokens a second for one person, 30 to 45 each for two, about 20 each for four.

## What you would see

In the farm's panel, a section **Strata**, closed, under the other engines. Opened:

> For a few people, not for a class: they share its speed. This computer can run it: RTX 4070, 12 GB of graphics memory, 64 GB of memory.
> **Set up Strata.** Downloads 36 GB (the program from GitHub, the model from Hugging Face), checks every file, and keeps them in this folder. The farm keeps serving meanwhile.
> **[ Set up Strata ]**

Then **Serve with Strata**, like the other engines. Afterwards: *People at once* (1 to 8, 4 at most on a card under 12 GB), *Pictures*, and **Remove Strata**, which gives the disk back.

On a computer that can't run it, the same section says why, in one sentence, with no button.

## Where it is offered

| It needs | Because |
|---|---|
| Windows, an NVIDIA card of 8 GB or more | the only computer we tried it on |
| 64 GB of ordinary memory | it held 33 to 42 GB in our tests |
| a graphics driver 580.65 or newer | the build we pin needs it |
| 55 GB free on the disk | 36 to download, about 8 for the programs and what it prepares from the model, and 10 left free |

## The rules it follows

- **Everything from the panel.** No file to edit, no command.
- **Pinned.** The program, the engine and each model file have a version, a size and a checksum in our code. Strata's own updater is off.
- **Nothing leaves the computer.** Strata has no telemetry (its [SAFETY.md](https://github.com/Niko1221/Strata/blob/main/docs/SAFETY.md), and its code read on 2026-12-30). The farm also starts it with no way out:
  the address it would use to reach the internet leads nowhere. It listens on this computer only.
- **Nothing is kept once Strata stops.** It writes no conversation to the disk. A picture is written while it is read, then deleted; what the model made of it (numbers, not the picture)
  stays there for the last 64 pictures, so that a chat that goes on doesn't read it again. The farm empties that folder at each start and stop; after a crash, at the next start.
- **It stays inside the card.** The farm says how much to leave free: more for each person, and for the plugins (`cardPlan` in `farm/src/strata.js`). Pictures are read by the processor on a card under 23 GB, and so is document search under 10 GB.
- **Eight requests at most,** four on a card under 12 GB. Strata is started with the number of places the farm's seat gate gives, never more than 8. A ninth person waits, as on every engine.
- **It lives in the farm's own folder,** not in the person's Windows profile. Removing it deletes what the setup and Strata made there, and nothing else: a person's file stays, and the
  message says in which folder.
- **One engine at a time,** as always. Basalt and Strata share one place in the farm's settings: a farm that has one isn't offered the other.

## Steps

1. **The engine:** set up, start, stop, start again once after a crash, switch from and to every other engine. *Done when:* the farm serves with a stand-in Strata, answers a chat, and a
   failed start puts the previous engine back.
2. **The panel:** the section above. *Done when:* each state has its picture, and a person can do everything from it.
3. **The real one, on the graphics card:** the main session runs it (`Serve with Strata`, a chat, a picture, eight at once, a stop, then a search of its folder for the words of the chat, and a look at the folder of pictures).
   *Done when:* it works on a card held to 8 GB, and nothing of the chat is on the disk.

4. **A longer window for each person** (proposed on 2026-12-31, **not approved yet**). The owner asked how a person raises it *"up to the max the model cand handle"*. Today they can't from the panel:
   the farm starts Strata with 32,768 tokens each, the only window we tried. The model reads 1,048,576 (its `max_position_embeddings`), and so does the engine we pin (`context_1m`, since its 0.1.75).
   By its maker's figures each person's window takes about 11 MiB of the card for 1,000 tokens as the conversation grows (`strata_control/qwen4_family.py`): 1.4 GB at 128K, 2.8 at 256K, 11 at 1M. On a small card that room
   comes from the model's own share, so everybody's answers slow down.
   - **Measure first** (a session's own work): 64K, 128K, 256K and 1M, with one, two and four people, on the card held to 8, 12 and 24 GB: does it start, does it find a sentence at the far end, how long before the first word, what is left of the speed, does it stay inside the card (`cardPlan` was measured at 32K only).
   - **Then, with the owner's yes:** *Context per person* in the Strata section, beside *People at once*, offering only the sizes that passed on a card of that size, with the time a long document takes.
   - Until then, by hand: `external.contextLength` in the farm's `lol.config.json`, then a restart of the farm. `launchArgs` passes it on, the clients are told it, and the panel's *Apply* keeps it. Read in the code, not run.

## What we don't know

- Its speed on a real home computer: we imitated a small card inside a big one, beside a strong processor.
- More than 32,768 tokens for each person, a Mac, Linux, an AMD card, a week of use.
- A real card of 8 GB: we imitated one inside a big card, and it stayed inside it.

## What was built (2026-12-31)

- **The engine** (step 1): `farm/src/strata.js`, in the place Basalt uses. Set up, start, stop, one new start after a crash, settings, remove. How it works:
  [farm.md](../context/farm.md); for an operator: [the farm's README](../../farm/README.md#strata-run-by-the-farm-a-few-people).
- **The panel** (step 2): the section, with a picture looked at for each state: not set up, can't run here, standby, starting, serving, stopped, couldn't start.
- **One hole closed on the way:** Strata's server opens a picture named by its path on the computer. The farm's gate now refuses such a request, for every engine.
- **Proof with a stand-in Strata** (a real `lol up`, its gate, LiteLLM, the panel's own routes; no graphics card): 33 checks. Among them: a chat through the gate; the third person told to
  wait with two places, the ninth with eight; settings and a switch that fail put back what served before; a crash started again once, not twice; `lol down`, also after the farm was
  killed; Remove. And the Farm app's own Start, Stop (the one closing its window runs) and restart after a crash: 8 checks.
- **Proof with the real Strata, without the card:** the farm's own setup installed the real programs in a folder with a space, from files already here; Strata then said there was nothing left
  to download. Its real server, with its own stand-in for the model, answered the farm's health check, and its log didn't hold the words of a chat.
- **When the Model storage folder moves,** Strata stays where it is and goes on working from there. The review before the move says so.
- **A new version of Strata** is a change in our code, then *Remove* and *Set up* on each farm: there is no *Update* button.

## Moving its pin (read on 2026-12-31, version 0.2.47)

We stay on 0.2.46, with its Qwen4 engine from 0.2.45. The new version has things we want: no PowerShell in the background, which some antivirus programs took for an attack, and pictures read on every
graphics card. But it breaks our first rule. **From 0.2.47 on, Strata keeps Qwen4's conversations on the farm computer's disk by default, and finds them again after a restart.** It is meant for one person at
home; a farm is shared.

- **Where:** a folder `conversation-spill`, beside the prepared model, or beside the nearest folder named `models` above it, which may be outside the farm's own folder. *Remove Strata* would then not find it.
- **When:** after 20 seconds without a question, and when Strata stops.
- **The trap:** the engine has a switch, `--conversation-spill-mib 0`. Given the usual way (`strata launch --set conversation-spill-mib=0`), Strata drops it with a warning and starts all the same, because the
  engine's own help doesn't list it. So a farm would believe it had turned it off.
- **Why today's version is fine, and by how little:** its server never asks for it, but its engine turns the disk on **by itself** when the prepared model sits directly in a folder named `packs`. Qwen4's sits three
  folders further down (`data/packs/qwen4-35b-a3b/main/balanced-…/pack`), so it doesn't. Read in the sources of 0.2.45, 0.2.46 and 0.2.47; the real run of 2026-12-30 left no such folder. **Never move or rename
  those folders,** and read this again for another model than Qwen4 (the presets' Nano and Glimmer).

**What a move needs:** a way to give the switch that reaches the engine for sure (the `user_args` of the settings file Strata writes for the model is the one to try, or a later version that lists the switch);
a start that is refused if the engine's log says `SSD tier in`; then step 3's proof, a search of the whole disk place for the words of a chat, after 30 seconds without a question and after a stop. It needs an
evening with this computer's farm closed.
