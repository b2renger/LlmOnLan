# LOCAL_LIVE_PLAN: a live conversation with the farm, in French, with nothing leaving the school

**Status: proposed, 2026-12-29; step 5's trial approved by the owner, 2026-12-30 19:40 (*"ok yes to those two"*): Sophon-Realtime v2, 4-bit, 22 GB, one evening, its built-in voice only. Nothing is built.** The owner (20:22), on Gemini Live: *"ok but we need a local alternative do
some research in parallel to update and come with a plan on this"*. It takes the place of
[the Gemini plan](GEMINI_LIVE_PLAN.md), which is not built. Part of [the overview](NEXT_CHAPTER_OVERVIEW.md); the research is in
[LIVE_TEACH_EXPORT](../research/LIVE_TEACH_EXPORT_2026-12-29.md).

## What "live" means

You speak, it answers at once. You can cut in. It sees what you show. It can do something for you (run a graph, light a lamp).

## Where we are

The Computer's ***Converse*** box already listens, thinks, speaks, in French, and lets you cut in. All on the farm. What it lacks:

| | Converse today | Live |
|---|---|---|
| The wait before the first sound | **never measured**; my estimate is about 1.5 s | under 1 s |
| Sees | no | yes |
| Can use tools | no | yes |

**The surprise in our own notes:** in October we timed Open WebUI's voice call on the farm. Out of 2.4 s, **1.6 s was only
silence**: the program waiting to be sure that you had finished. Hearing, thinking and speaking took 0.8 s together,
with a small model (1.5 billion parameters, not Qwen4, which needs longer). So the first thing to improve isn't a model. It is *knowing when someone has finished their sentence*.

## Three ways

- **A. Make Converse live (recommended).** Same models, French already good, works on any farm. We shorten the silence, then
  add the camera and tools.
- **B. One model that does everything: MiniCPM-o 5.5.** Published on 28 December, free (Apache-2.0), and its makers place
  it above GPT-Live and level with Gemini Live. It listens, sees, speaks and uses tools at the same time. But **its page
  names English and Chinese, not French**, and its simple engine holds **one conversation at a time**: a booth in an
  exhibition, not a class.
- **B2. Sophon-Realtime v2** (read on 2026-12-30, [LIVE_OPEN_WEIGHTS](../research/LIVE_OPEN_WEIGHTS_2026-12-30.md)). Free (Apache-2.0), **it names French**, talks and listens at once, sees and uses
  tools. In its 4-bit form it takes about 27 GB of the graphics card. How many people at once: its makers don't say for this version.
- **C. Qwen3-Omni.** Speaks French and sees, one turn at a time. It would take the farm's graphics card from Qwen4, for no
  gain over A.

**A for everybody, and B2 as an evening's experiment** (it was B until 30 December): if its French is good, it becomes the exhibition booth.

## Steps

0. **Measure (S).** Twenty French questions said to Converse on the farm's Qwen4: alone, then with ten people talking at once.
   *You see:* a table with the wait, cut in four: silence, hearing, thinking, speaking. *Done when:* it is in RESULTS.
1. **Start early (S).** Converse begins to write down and to prepare its answer after **a quarter of a second** of silence. If
   you go on talking, it throws that away and listens. If the sentence is complete, it doesn't wait for the full 0.8 s. No new
   model. *Done when:* the first sound comes in under 1 s for nine questions out of ten, **and** it cuts nobody off more
   often than today, on the same twenty recordings plus ten with hesitations (*"je voudrais… euh… un vélo"*).
   Its cost: some answers prepared for nothing on the farm. Measured too.
2. **It sees (S).** A switch, *Show the camera*: one picture goes with each of your turns. *You see:* you hold up an object and
   ask what it is. *Done when:* a conversation about five objects, and the camera's light goes off at Stop. One privacy
   line (below).
3. **It does things (M).** Converse may run the graphs **you ticked** ([published graphs](COMPUTER_BACKEND_PLAN.md), step 2). It
   says what it is doing while it does it. *You see:* *"allume la lampe en rouge"*. *Done when:* the talking plant works from
   voice alone.
4. **A better voice, a better ear (M, only if step 0 says so).** Two French voices against today's (Qwen3-TTS, Kyutai), and
   hearing word by word (Kyutai, Voxtral). *From you:* ten minutes to listen without knowing which is which.
5. **The experiment: Sophon-Realtime v2, 4-bit (S, one evening, the farm closed).** French first, ten minutes, with its built-in voice only. If it can't speak it, we stop
   and write that down. If it can: the camera, cutting in, tools, against step 3. *From you:* a yes for about 22 GB and for
   its programs (vLLM and vllm-omni 0.30.0, in a folder of their own in Linux). *Done when:* a page with the two compared, and a film.

## Privacy: the sentence to add at step 2

> With *Show the camera* on, a Converse box sends one picture from the camera with each turn to the farm's model. Nothing is
> kept, and the camera is open only between a person's ● Start and Stop.

Today's rules stay: a person presses Start, never a model; no emotion reading, never a class filmed.

## What I would not promise

- **Thirty people in thirty live conversations.** Step 0 tells how many the farm holds. The noise in the room is a limit too.
- **As smooth as Gemini Live.** It answers in the middle of your sentence with *"mm-hm"*. A won't do that. B might.

## Questions

1. **Steps 0 and 1 first?** Recommended: yes. They are small, and Converse gets better for everyone.
2. **May I download Sophon-Realtime v2 for step 5** (about 22 GB)? Recommended: yes, for one evening. **Answered: yes (2026-12-30 19:40).** Downloaded the same evening. **It can't run beside this computer's open farm** (read 23:45): its own guide says 27 GB of graphics memory, which is free (45 GB), but on Windows a program's graphics memory also counts against the computer's own, where about 46 GB is left while Basalt serves, and its 22 GB of files are read through that memory too. If it runs out, the farm people use stops. So it needs one evening with the farm closed, as step 5 says. Its makers tried it on an H100 only.
