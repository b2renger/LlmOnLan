# COMPUTER_BACKEND_PLAN: the Computer behind a small AI app, with a page made by LOL Vibe in front

**Status: steps 1 to 3 approved by the owner, 2026-12-29 (20:22), with step 2's sentence for privacy.md; steps 4 to 7 wait.
Steps 1 to 3 are built (2026-12-29), released in v0.2.33.** The owner's words (18:29): *"I would like the
computer to also have and mcp and it should be accessible through owui. The computer should be able to programm agentic
workflows and be the backend of a local ml app, while lol vibe (still being a general purpose coding tool for web, xr,
micro controllers) should help us write frontends that connects to it and write custom nodes. This should all be agent
native."* Part of [the overview](NEXT_CHAPTER_OVERVIEW.md). Each step is **S** or **M**; you can stop after any of them.

## What exists already

Two of the wishes are further along than they look:

- **The Computer has an MCP server, and Open WebUI reaches it** (since 27 September). In a chat's tools it is called *LlmOnLan
  Computer*. A model can list, open and create graphs, add boxes, join them, set them and run them: nine tools
  (`computer/mcp-tools.mjs`). LOL Vibe's agent has them too, behind the project's *Use the Computer* switch.
- **A page made in LOL Vibe can already talk to the model** (since 30 September): its Preview serves the page a small library
  (`/lol-agent.mjs`) and the farm's address. The page can't talk to the Computer yet.

## What is missing

1. **A graph has no doorway.** Nothing says *this box is what comes in, that one is what goes out*. So neither a page
   nor a model can use a graph as one thing.
2. **A model can't tidy up:** no tool removes a box or an arrow.
3. **One run at a time, in the visible window.**
4. **No box of your own.** The *Code* box holds a program, but it can't be named, kept and reused.
5. **No box can use another app** (Blender, PhotoCraft…).

## The idea in one picture

```
 a page made in LOL Vibe ─┐
 a chat in Open WebUI ────┼──►  a published graph  ──►  boxes: the model, your own boxes,
 another graph ───────────┘     "caption my photo"       vision, sound, ComfyQ, Blender…
                                in: a picture
                                out: a sentence
```

A published graph has a name, what goes in, and what comes out. From that alone we get three uses at no extra cost: a
**tool** in a chat, an **address** for a page, and a **box** in another graph.

## Choices

**How a graph gets its doorway**
- (a) Two new boxes, *In* and *Out*.
- (b) **A name on boxes that exist (recommended):** *Use as an input, called "photo"* on a Text, Image, Sound or Document
  box; *Use as an output* on a Preview, Text or File box. Every graph and template we have can be published without being
  rebuilt.

**Where a published graph runs**
- (a) Only in the Computer on screen, as now. Enough for a first version.
- (b) **In a second, hidden window of the Computer (recommended, step 4):** the same code, so the same boxes. LOL Vibe's page
  check already works that way (`pageCheck.ts`).
- (c) A new engine outside the window: every box written a second time. No.
- **Built in step 2: neither (a) nor (b), but a copy in the same window** (`computer/published.mjs`). (a) as written would have
  opened the published graph in place of the one on screen, stopped a conversation going on there, and written the chat's text over
  the person's. A copy with its own runner touches none of that, and works with the Computer hidden. One run at a time stays the rule;
  step 4's hidden window is for several at once, and for a page.
- In all cases it stops when LlmOnLan closes: *close means close* stays.

**Your own boxes**
- (a) *Save as my box* on a Code box: a name, an icon, its inputs. The smallest start.
- (b) **A folder per box, which LOL Vibe writes (recommended, after (a))**: a short description file and a JavaScript file.
  It runs in the sandbox the Code box already uses: no network, no files. So a box from a classmate can't harm the computer.
- (c) Boxes in Python. No: a Python for everyone, and code with full access.

## Steps

1. **The missing tools for agents:** remove a box, remove an arrow, rename a graph. *You see:* in Open WebUI, *"remove the
   second box"* works. *Done when:* a model builds a graph, corrects it, and runs it, in a test and once for real.
2. **Publish a graph.** Names on boxes, and a *Publish* switch. *You see:* a published graph appears by its own name in the
   chat's Computer tool. *Done when:* three of the Computer's templates are published and called from Open WebUI, with a
   text in and a text out. **A photo attached to a chat can't reach a graph** (Open WebUI never gives a tool those files): a
   picture comes in through the file window of [the apps' plan](APPS_DOOR_PLAN.md), or from a page (step 3), which sends it itself. What only a person may choose stays a person's: devices, addresses, hosts.
   **Built** ([computer.md](../context/computer.md)): *Creative coding*, *Research → problematic* and *Ask a dataset*, published from the
   panel and called by Qwen4 from Open WebUI, asked in French without naming a tool ([DEVLOG](../DEVLOG.md), 2026-12-29).
3. **A page in front.** The Preview serves `/lol-computer.mjs`: `const out = await run('caption my photo', { photo })`, with
   the steps as they happen and a Stop. A LOL Vibe skill teaches the agent to write such pages. The first time a page
   wants a graph, **a person is asked**. *You see:* a page of your own with a *Take a picture* button and its caption.
   *Done when:* the agent, with Qwen4, writes three such apps from one sentence each. On this computer only, never on the
   LAN share.
   **Built** ([computer.md](../context/computer.md)). Qwen4 wrote the three, each from one French sentence: a photo and its caption, a
   word and its pictogram, an idea and three research questions, in 17 to 30 s; each ran in the Preview after the person's yes ([DEVLOG](../DEVLOG.md), 2026-12-29).
   Left out: sound and documents as ways in, a list of pictures as a way out.
4. **Runs in the background.** The hidden window, a queue, a list of what is running with a Stop on each. *Done when:* a page
   works while Open WebUI is on screen, and a closed app leaves nothing behind.
5. **Your own boxes**, (a) then (b). *You see:* *"make me a box that finds the dominant colours"* in LOL Vibe, and the box in
   the Computer's menu under *Mine*. *Done when:* the agent writes five boxes, each with its test, and a box that tries
   the network is refused.
6. **A box that uses an app**, through [the apps' door](APPS_DOOR_PLAN.md) (after its step 2): one box, *Use an app*; and
   the Agent box gets the apps **a person ticked**. *Done when:* a graph makes a poster in PhotoCraft from a sentence.
7. **Several requests at once.** On 16 November you kept *one request at a time per computer*. An agentic graph would like
   more. The way noted then: a second one **only when the farm says it has free places, the person's chat first**. It
   needs its measure first, 30 computers with two requests each. *Done when:* the class's figures hold (first word under
   5 s, 15 tokens a second), or the rule stays.

**Not in this plan:** a graph that serves other computers; a graph running with LlmOnLan closed; a Python box.

## Three apps to keep us honest

Every step is checked against these, so that we build for real uses:
- **The photo booth:** the webcam, a caption, a picture restyled by ComfyQ.
- **The talking plant:** a board's humidity sensor, a sentence said aloud, a lamp.
- **The pose game:** a pose to copy, points on screen (needs [the vision boxes](COMPUTER_SENSES_PLAN.md)).

## Privacy

A published graph sends what its boxes already send. One sentence is new, at step 2, and needs your yes:

> The name and the description of a graph a person published go to the farm's model with each message of a chat where the
> Computer's tool is on.

**For your yes (2026-12-29):** what is sent is a little more than that sentence says: the names of what goes in and what comes out go too, and
LOL Vibe's agent gets the same list with *Use the Computer* on. The panel says so already. Proposed for privacy.md: *"The name and the description of a
graph a person published, and the names of what goes in and comes out, go to the farm's model with each message of a chat where the Computer's tool
is on, and of a LOL Vibe project with Use the Computer on."*

A page reaches the Computer on this computer only (127.0.0.1, the project's own page, after a person's yes). Step 6 follows
the apps' line.

## Questions

1. **Start with steps 1 to 3** (a graph published, a page in front)? Recommended: yes, they give the whole idea a first
   form.
2. **A person's yes the first time a page uses a graph:** recommended, once per page and graph.
