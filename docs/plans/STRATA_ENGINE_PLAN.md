# STRATA_ENGINE_PLAN: Strata as an engine beside Ollama

**Status: approved by the owner, 2026-12-30 (19:37, 22:33).** *"we should have it as an alternative to ollama"*. For the farm's release after v0.0.72. **Steps 1 and 2 are
built; step 3, the real Strata behind the farm, on this computer's card used as one of 7 and of 12 GB, passed on 2026-12-31 ([RESULTS](../spike/RESULTS.md)).** The pin moved from 0.2.46 to 0.2.48, then to 0.2.49 on 2027-01-01 (*Moving its pin*, below).

**Since 2027-01-01 it serves one of three models** (the owner, 19:03: *"in strata we should be also able to serve mistral nano and muse glimmer"*): *Three models*, below.

[Strata](https://github.com/Niko1221/Strata) (MIT) runs a large model, Qwen4 35B at first, on a small graphics card: what the card can't hold stays in the computer's ordinary memory. Measured on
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

4. **The context, the operator's choice** (approved by the owner, 2026-12-31, 19:41: *"The farm operator should always be able to set the context size he wants, we can only warn about gpu and ram usage for many connection"*). **Built the same evening,
   for farm-v0.0.74:** *Context per person* in the Strata section, 8k to 1M, with what full contexts take for that many people said before *Apply*. Nothing is refused for its memory; a size that does not start is undone.
   Measured first on the real Strata ([RESULTS](../spike/RESULTS.md)): it took one thing off the first draft, which said that memory is taken only as conversations grow. One whole context is reserved at the start.

5. **Leave room for other programs** (approved by the owner, 2027-01-01, 21:41: *"Yes definitely we want this asap"*). Their RTX 4080 SUPER held 14.3 GB of 16, 15.1 during a film: nothing was left for Blender, Unreal or Twinmotion. **Built the same evening, released in farm-v0.0.75:** in the Strata section, 0 GB (as before) to
   what the card can give. The panel says what it costs before *Apply*, and nothing is refused but what could not start: then it says the most. **Not run on a card yet.** *Done when:* on a card held to 16 GB, 4 and 6 GB are really left while the model answers, and the owner has opened one of those programs beside it
   ([HUMAN_TESTS](../HUMAN_TESTS.md)).

## What we don't know

- Its speed on a real home computer: we imitated a small card inside a big one, beside a strong processor.
- A Mac, Linux, an AMD card, a week of use.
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
- **A new version of Strata** is a change in our code, then *Remove* and *Set up* on each farm: there is no *Update* button. Adding a model also does it: the download brings an older Strata up to date, with the engines it has.

## Three models (2027-01-01)

- **In the panel:** Qwen4 35B, Mistral 5 Nano, Muse Glimmer 1.5 30B, each with its size, what it needs and its licence before any download. One more downloads beside the one that serves, *Serve* switches, *Remove* deletes one and leaves the others. A farm that has Strata with Qwen4 changes nothing:
  same files, same command.
- **The pattern is Basalt's** (a table of models, one button each). The names and the licences are read from the same file, `capacity/basalt.json`.
- **Run on the card the night after** (2027-01-02, RESULTS, the big card held to 24, 16, 12 and 8 GB): the panel gives the speeds beside each. Nano and Glimmer are slower than Qwen4; Glimmer is too slow to talk with on 8 GB, and on 12 for four people.
- **Two sizes were ours to confirm:** 32 GB of memory for Glimmer (it kept 3 to 9 GB there, and 14 to 24 counted against Windows' limit), and a card of 8 GB for Nano (Strata's page for its own build says 10): it serves there, at 15 to 30 tokens a second.
- **Left out:** the drafters (1 to 1.6 GB each), which guess words ahead. Nano's does nothing for two people or more; Glimmer's may be worth a measure.
- **For one person, Nano keeps up to 8 GB of earlier conversations in the computer's memory** (Strata's own choice, 40 % of what is free at most), so that a question that follows doesn't read all again. We left it, and the panel says it. For two people or more it keeps none.

## Moving its pin

**From 0.2.47 on, Strata writes people's conversations on the farm computer's disk, and a farm keeps nothing.** It is meant for one person at home; a farm is shared. So a new version is never only a new number.

**What it does, seen on the real 0.2.48** (2027-01-01, [RESULTS](../spike/RESULTS.md)): its server always gives its engine a folder, `conversation-spill`. A conversation that the memory no longer holds is written there: ten
conversations of 4,300 tokens, and six files of 179 MB were on the disk. They are numbers, not words: **a search for the words of the chat finds nothing, and proves nothing.** An engine that is killed leaves them, until the next
start. In 0.2.47 they were also kept from one start to the next.

**What the farm does:**

- **It forbids it, by a switch that reaches the engine.** The engine's own switch for this (`--conversation-spill-mib 0`) did not pass in 0.2.48: `strata launch --set` dropped it with a warning, because the engine's help doesn't list it, and
  Strata started all the same. 0.2.49 passes it, and then the engine says nothing of its disk, so the farm couldn't check it. The farm uses one that is listed: `session-min-free-mib`, how much of the disk must stay free before the engine writes a conversation. The farm says a petabyte. No disk has it, so nothing is written, and
  the engine says so at its start: `no SSD tier: the disk is full`. (`NO_DISK_MIB` in `farm/src/strata.js`.)
- **It checks.** After each start the farm reads what the engine has just written in its log. If it doesn't say `no SSD tier`, the farm stops it: *"Strata was stopped: its engine did not say that it keeps no conversation on the disk, and
  this farm keeps none."* So a later version that drops this switch too, or says it in other words, doesn't serve. Tried on the real 0.2.48 with the switch taken out: stopped.
- **It cleans what an engine leaves when it hangs.** Stuck for a minute, the engine writes what its threads hold in memory to `app/strata-stall-<number>.dmp`, for a report to its maker: pieces of a chat may be in it. 0.2.46 does it too.
  The farm now deletes these files at each start and stop.

**To move it again:**

1. Download the two programs by hand from the release, and compare their checksums with the release's own.
   Then, before anything touches a card: `node docs/spike/runs/closed-farm/strata-plan.mjs farm <the folder>` has the real launcher read the farm's command for each of the three models (`--plan`: nothing starts). And give the stand-in, `farm/test/fake-strata.js`, the options
   its `launch --help` lists: it refuses the others.
2. Set it up in a folder of its own, then, with this computer's farm closed, the three runs of [`strata-disk.mjs`](../spike/runs/closed-farm/strata-disk.mjs), about 4 minutes each: `control` (without the switch it must write, or the
   proof proves nothing), `refuse` (the farm stops it), `proof` (with the switch, the same load, and nothing on the disk: after the load, after 35 quiet seconds, after a killed engine, after a stop).
3. Its speed and its answers beside the version before, the same evening: [`strata.mjs`](../spike/runs/closed-farm/strata.mjs), with `STRATA_ROOT` for the folder and `QUALITY=1` for the 28 questions. **With the most people a card takes,
   not one only:** 0.2.48 was as quick as 0.2.46 for one person and for four, and eight people waited 38 seconds for a word instead of 13. It no longer lets the engine choose how much it reads at once when several chats are served; the
   farm now asks for it (`--set prefill=auto`), and the wait is 13 seconds again.
4. Only then the pins in `farm/src/strata.js`.

**0.2.49** (published 2027-01-01, 20:27; the pin moved the same evening, and its run on the card the same night says it stays: RESULTS): it corrects two things the farm rests on. Nano's engine went up to 1.25 GB past the memory it was told to leave after a long chat (their #12868), and
`--set` lost names without an error (#12784). Glimmer's engine is now of the same release as the others. Read in its source: the three sentences about the disk are the same, and nothing new goes out. Its server reads pictures with memory it borrows from the model and gives back; the farm still keeps 1.6 GB for that on a card of 23 GB or more, and 3.7 with Glimmer, whose reader stays on the card (3.6 GB, measured).

**A farm that already has Strata keeps its version** until it is removed and set up again. The switch and the check hold for it too: its engine, 0.1.97, knows the switch and says the same words.

**For Nano and Glimmer** the engines are others, and so are their ways to the disk. Read in the sources of 0.2.48 and 0.2.49 on 2027-01-01; run on 2027-01-02 (`strata-disk.mjs` with `STRATA_MODEL`, RESULTS): nothing of a chat nor of a picture on the disk.

- **Nano:** set for one person, with a long context and too little memory, its engine puts the end of the conversation in a file, `nck*.tmp` in its temporary folder, which Windows deletes when the engine ends. `NCX_KV_SSD_SPILL=0` forbids it, and the farm sets it at every start. The farm stops an engine whose log says
  `SSD spill ON`, or doesn't say `READY`. The file is made as the engine starts, before a word is written, so finding it proves little: `control` also wants more than 50 MB written by the engine (Windows' own count), and `proof` less than 16.
- **A second way, in code that isn't in the program we pin:** `nemochonk_tier_store.cu` writes conversations as `.kvbin` files in `%TEMP%/strata_nemochonk_spill`. It is built into another program of theirs, `strata-nemochonk-pack`. **At each new pin, search every `.exe` and `.dll` of Nano's engine for the words `strata_nemochonk_spill`
  and `.kvbin`:** none in 0.1.100 and 0.1.101 (every program of the engine searched on 2027-01-01; the same search finds `NCX_KV_SSD_SPILL` there). If they are there one day, this plan is to be read again before the pin moves.
- **Glimmer:** `--set kv-spill-dir=0` is its own word for none, and its `ready:` line then says `spill=0`; the farm stops it on anything else. From 0.1.99 to 0.1.101 the folder is read and nothing writes there yet: a later one may.
- **Glimmer's second way:** it can keep the pictures it has read in a folder (`--image-cache-dir`). Strata's launcher passes no such thing in 0.2.48 and 0.2.49, and the farm stops an engine whose log says `image disk cache`. To look at again at each pin.
- **In the computer's memory, both keep what they made of the last pictures, until Strata stops:** a chat sends its picture again with each question, and it isn't read twice. By their sources, Glimmer's engine keeps 512 MB at most (`image_cache_mib`), and Nano's 16 pictures, 128 MB at most (`IMG_EMB_CACHE_MAX_BYTES`), of which its log
  says nothing. Seen with Nano: 27 seconds for a picture, then 5 for another question about the same one.
- **A forced JSON form** (`response_format`), by the source of 0.2.48: Strata writes the form into the system text itself (for Nano, into the model's own settings), and checks the reply at the end. It holds the reply to the form word by word only with a Python package, `llguidance`, which the
  program we install doesn't have (searched in 0.1.101 too). So the fault seen on Basalt 0.10 with Glimmer (a reply held from its first word, and wrong answers in valid JSON) isn't here: Glimmer had 69 of 72 yes/no questions right, where that Basalt gave 40 (2027-01-02, RESULTS). At each pin: is `llguidance` in the program?
- **A picture** is written in the farm's own temporary folder while its question is answered, and deleted when it ends, cancelled or not. A server killed in the middle leaves it there: the farm empties that folder at each stop and at each start.
