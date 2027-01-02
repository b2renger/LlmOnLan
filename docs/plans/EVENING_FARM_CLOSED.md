# EVENING_FARM_CLOSED: what needs this computer's farm closed, in order

Farm v0.0.73 waits for one thing (its two privacy sentences are approved, 2026-12-31 12:23 and 14:40): one evening with the farm of this computer (AN-A6000PRO) closed (it is closed since 2026-12-31, 12:28; the card is another session's until its sweep ends). This page is that evening. Everything is ready in the repository.

**Why closed:** beside the farm people use, about 15 GB of Windows' memory are left. Strata's run asks for 55 before it starts, and the presets' for 100: they load models of 19 to 62 GB.

## The owner's part

1. Choose an evening when nobody uses this farm. **Not Saturday 2 January** (the owner, 2026-12-31).
2. Close the Farm app, and write in the chat: *the farm is closed*. Say too whether the session may open it again at the end.

That is all. The session does the rest and gives the results.

## The session's part

Read `http://127.0.0.1:41997/lol/self` first: no answer means closed. One part at a time; each one refuses to start if the memory isn't there, and stops itself under 10 to 12 GB free.

| | What | What it proves | It blocks v0.0.73 |
|---|---|---|---|
| 1 | **Strata behind a real farm**, the card held to 7, 8 and 12 GB | It starts, answers, gives the card back, and leaves no word of a chat on the disk: the first privacy sentence | yes |
| 2 | **General, Code, Fast**, one press each | Each button ends on a farm that answers with its model. The first press also downloads and sets up Basalt (98 MB): the button broken in farm v0.0.68 to v0.0.72 | yes |
| 3 | **A film made inside LOL Motion**, with the new film library | The memory and the time of a real one. For the client's v0.2.38, not for the farm | no |
| 4 | Nano and Glimmer on Strata and on Ollama ([STARTING_PRESETS_PLAN](STARTING_PRESETS_PLAN.md) step 2) | Whether General and Code can be offered on a card that isn't a Blackwell | no. **Done for Strata, the night of 2027-01-02** (RESULTS, *Strata 0.2.49*); for Ollama, no script is written |

`S` is the session's scratch folder; `F:/lol-evening` is a new folder that the script makes and removes.

```bash
# 1. About 15 minutes (an estimate). Results: S/evening/strata/strata.log
LOL_SCRATCH=$S node docs/spike/runs/closed-farm/strata.mjs $S/evening/strata

# 2 and 3. Results: S/evening/presets/presets.log. Fast then goes on serving, for the film; the file "stop" ends it.
PRESETS_STAY=1 node docs/spike/runs/closed-farm/presets.mjs F:/lol-evening F:/LlmOnLan/basalt/models $S/evening/presets
# 3, when the log says "Fast stays": from the shell/ of the checkout of the branch film-matter (S/wg), with S/craft/real-run2.cjs copied as test/docs-pictures/real-run.cjs
REAL_NO_OWUI=1 REAL_SCENES=$S/craft/real-scenes.cjs REAL_OUT=$S/evening/film LOL_DSH_DIR=<main checkout>/shell/dsh/build/dsh-runtime \
  node test/docs-pictures/real-run.cjs --farm 127.0.0.1:34980 --cdp 9459 --sidecar $S/n50/sidecar-v0232/unpacked --only eolienne
touch $S/evening/presets/stop

# 4. One model (mistral-5-nano, or muse-glimmer-1.5-30b with CARDS="24:8:1:8 12:8:1:8 8:4:1:4 8:2:1:2"). About 45 minutes each (an estimate). ROOT is a folder where the farm's own setup put the model.
LOL_SCRATCH=$S STRATA_MODEL=mistral-5-nano STRATA_ROOT=$ROOT CARDS="24:4:1:4 12:4:1:4 8:4:1:4 8:2:1:2" QUALITY=1 FRENCH=24 node docs/spike/runs/closed-farm/strata.mjs $OUT
for m in refuse control proof; do STRATA_MODEL=mistral-5-nano node docs/spike/runs/closed-farm/strata-disk.mjs $ROOT $m $OUT; done   # no control for Glimmer: its engine writes nothing
# "Leave room for other programs", on a card held to 16 GB with 0, 4 and 6 GB left: what stays free while it answers, how much slower it is, and another program (hold_card.py) that takes the room meanwhile. About 22 minutes (an estimate).
LOL_SCRATCH=$S STRATA_ROOT=$ROOT ROOM="32768:2:0 32768:2:4 32768:2:6 524288:1:0 524288:1:4 524288:1:6" node docs/spike/runs/closed-farm/strata.mjs $OUT
# The panel's side of it, without a card or a model, at any hour: the three models through a real `lol up`, with a stand-in. About a minute.
node docs/spike/runs/closed-farm/strata-models.mjs $OUT
```

- **The three models are on this computer already** (140 GB in `F:/LlmOnLan/basalt/models`). The script gives them a second name in its own folder (a hard link): nothing is copied, and the farm's own files stay. It checks them again at the end.
- **Strata** needs the folder the farm's setup made on 2026-12-30: `S/wc-work/LlmOnLan Farm test/.strata` whose model files are those of `S/strata/model`. Keep both. If they are gone, a scratch farm's *Set up Strata* makes them again: a download of 36 GB.
- The scripts use ports of their own, on this computer only.

## What to look at

**Strata** (`strata.log`):
1. `the very first start: ok`, and in how many seconds.
2. `the words of the chat on the disk: none`, while it serves and after, **and** the line under it, `new or changed since the first start`: read each file it names, for an engine keeps a conversation as numbers, not as words. Its own logs, settings and pictures' files are expected; a kept conversation is not. **Anything else stops the release of Strata.**
3. `in its folder of pictures`: while it serves, one `.sve` file and no `.img`; after the stop, nothing.
4. `held to 7 GB`: what an 8 GB card has left beside a screen. If it doesn't start, or is far slower, `NEEDS.vramGb` in `farm/src/strata.js` goes up.
5. `8 places` on 8 GB: nobody has tried it. If it doesn't start, the number of people needs a ceiling by card size.
6. `Strata's processes left: none`, and the card given back.

**The presets** (`presets.log`): the last line is `all three serve`, or how many lines to look at. A line `LOOK` holds an answer that isn't the one expected: read it before calling it a fault.

**After:** the card and the memory are back, nothing of ours is left running, `F:/lol-evening` is gone. The figures go to [RESULTS](../spike/RESULTS.md), the state to [STRATA_ENGINE_PLAN](STRATA_ENGINE_PLAN.md) and [STARTING_PRESETS_PLAN](STARTING_PRESETS_PLAN.md).

## Then the release, and the two Sparks

The owner, 2026-12-31: *"Tell me when we are ready to push new farm to the sparks. I would like to test glimmer instead of nano mistral."* With the runs passed: farm v0.0.73 is published, the owner is told, then the Sparks, one at a time, when nobody is connected (`usage.clients` in `/lol/self`).

1. **spark-59f9** (Qwen4 on the farm's own Basalt 0.10.0): the new app, and nothing else. It must serve Qwen4 again by itself.
2. **spark-2cb5** (Mistral 5 Nano on a Basalt 0.9.0 started by hand, which the farm only points at): the new app first; the farm serves Nano as before. Then stop the hand-made service (`systemctl --user stop lol-m5-basalt`): it holds about 60 of the 121 GB, and Glimmer needs the place. Then, in the panel, **switch to Ollama**, and in *Get started* press **Code**. Glimmer's file is on it already, checked (19.3 GB); Basalt 0.10.0 is downloaded by the press.
   - **Don't clear `external.baseUrl` in the settings file:** the file is refused then, and the farm does not start. The switch in the panel writes `external.enabled: false` and leaves the address, which is right.
   - **To go back to Nano:** start the service again, put `external.enabled` back to `true`, restart the farm. Its file and its Basalt stay where they are.
   - Glimmer on a DGX Spark is for 1 or 2 people, and not for people under 18 (its licence).

Rehearsed with stand-ins on 2026-12-31, 13:36, on Windows (`PRESETS_FAKE=hand`): a farm that points at a server started by hand, the three buttons grey, *Serve with Ollama*, then the three pressed, each with an answer. Not rehearsed on Linux, nor with the real Glimmer.

## What was tried without the card

Both scripts have a stand-in mode, which needs no card, no model and no download: `C_STRATA_FAKE=1`, and `PRESETS_FAKE=1` (or `PRESETS_FAKE=refused`, where a download is refused, or `PRESETS_FAKE=hand`, where the farm points at a server started by hand). Run on 2026-12-31, all of them: the two good ways end with exit code 0, and each fault put there on purpose is said and ends with 1. `C_STRATA_FAKE=spill` puts a kept conversation on the disk: the search for the words of the chat doesn't see it, the comparison of the files does.
