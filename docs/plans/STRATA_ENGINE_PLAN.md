# STRATA_ENGINE_PLAN: Strata as an engine beside Ollama

**Status: approved by the owner, 2026-12-30 (19:37, 22:33).** *"we should have it as an alternative to ollama"*. For the farm's release after v0.0.72.

[Strata](https://github.com/Niko1221/Strata) (MIT) runs one model, Qwen4 35B, on a small graphics card: what the card can't hold stays in the computer's ordinary memory. Measured on
2026-12-30 ([RESULTS](../spike/RESULTS.md)): on a card of 8 GB, 80 tokens a second where Ollama gives 30, with answers as good.

## Who it is for

**One person at home, with a gaming computer.** Never a class: its speed is shared, about 300 tokens a second in all, whether one person asks or eight.

## What you would see

In the farm's panel, a section **Strata**, closed, under the other engines. Opened:

> For one person at home, not for a class. This computer can run it: RTX 4070, 12 GB of graphics memory, 64 GB of memory.
> **Set up Strata.** Downloads 36 GB (the program from GitHub, the model from Hugging Face), checks every file, and keeps them in this folder. The farm keeps serving meanwhile.
> **[ Set up Strata ]**

Then **Serve with Strata**, like the other engines. Afterwards: *People at once* (1 to 8), *Pictures*, and **Remove Strata**, which gives the disk back.

On a computer that can't run it, the same section says why, in one sentence, with no button.

## Where it is offered

| It needs | Because |
|---|---|
| Windows, an NVIDIA card of 8 GB or more | the only computer we tried it on |
| 64 GB of ordinary memory | it held 33 to 42 GB in our tests |
| a graphics driver 580.65 or newer | the build we pin needs it |
| 53 GB free on the disk | 36 to download, what it prepares from it, and 10 left free |

## The rules it follows

- **Everything from the panel.** No file to edit, no command.
- **Pinned.** The program, the engine and each model file have a version, a size and a checksum in our code. Strata's own updater is off.
- **Nothing leaves the computer.** Strata has no telemetry (its [SAFETY.md](https://github.com/Niko1221/Strata/blob/main/docs/SAFETY.md), and its code read on 2026-12-30). The farm also starts it with no way out:
  the address it would use to reach the internet leads nowhere. It listens on this computer only.
- **Nothing is kept.** It writes no conversation to the disk. A picture is written while it is read, in a folder the farm empties at each start and stop.
- **Eight requests at most.** Strata is started with the number of places the farm's seat gate gives, never more than 8. A ninth person waits, as on every engine.
- **It lives in the farm's own folder,** not in the person's Windows profile, so removing it removes everything.
- **One engine at a time,** as always. Basalt and Strata share one place in the farm's settings: a farm that has one isn't offered the other.

## Steps

1. **The engine:** set up, start, stop, start again once after a crash, switch from and to every other engine. *Done when:* the farm serves with a stand-in Strata, answers a chat, and a
   failed start puts the previous engine back.
2. **The panel:** the section above. *Done when:* each state has its picture, and a person can do everything from it.
3. **The real one, on the graphics card:** the main session runs it (`Serve with Strata`, a chat, a picture, eight at once, a stop, then a search of its folder for the words of the chat).
   *Done when:* it works on a card held to 8 GB, and nothing of the chat is on the disk.

## What we don't know

- Its speed on a real home computer: we imitated a small card inside a big one, beside a strong processor.
- More than 32,768 tokens for each person, a Mac, Linux, an AMD card, a week of use.
- Several people at once on a small card: tried only with the whole big card.
