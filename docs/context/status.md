# Status: what is released, verified, and still to check

> Moved verbatim from CLAUDE.md on 2026-11-12 (the split into context modules). It describes `main` unless a line
> names a release or says *not released yet*. Keep it true: a change to the code it describes changes this file in the same commit.

## Build status (2027-01-02) — released: client `v0.2.39` (OWUI `0.14.3`, Electron 45.7.0) · Farm app `farm-v0.0.75`

> **On `main`, not released** (2027-01-02, for the client after v0.2.39): LOL Vibe's check of a page waits for a film that is still looking at itself, so what is wrong in its last shots is said on a slow computer too; **in LOL Chat, a scheduled automation (*every Monday at 9*) and a repeated event of the calendar are accepted** (Open WebUI refused every one in our client, for a fault of our launcher), with no new download of the chat engine; a graph of LOL Computer is called open once its boxes are drawn; the Previews' addresses and the repositories' sealed tokens are written beside, then put in place; in LOL Computer, a picture written inside a box's text (a page with its photo) no longer goes to the model: it has a name there, and comes back in its place when the model writes the text again; in LOL Vibe, a Pull brings all of its files or none (a full disk, a name that Windows refuses); on an Intel Mac, LOL Chat opens with a farm that does not index documents, or with no farm yet (in v0.2.39 Open WebUI never starts there; documents still need a farm that indexes them).
>
> **On `main` for farm-v0.0.76:** the farm stays healthy, and says that its model is starting, while it puts Basalt or Strata away for a change of model (every client left it at that moment).

> **Client v0.2.39, released 2027-01-02 (the owner's word for one release, 2027-01-01, 21:59 and 22:01).** What a person gets:
> - **LOL Vibe, a folder of the person's documents** (75, [EXPLORE_DOCUMENTS_PLAN](../plans/EXPLORE_DOCUMENTS_PLAN.md)): the agent searches it, reads around what it found and names the document; the same folder on the **Agent** box of LOL Computer. And **LOL Chat's notes and workspace**, read and never written, off until a person ticks it;
> - **LOL Vibe, *Export as an app…*** (73, [EXPORT_PROJECT_PLAN](../plans/EXPORT_PROJECT_PLAN.md)): a page and its graphs in a folder that runs without LlmOnLan, with Ollama;
> - **LOL Vibe, p5.js** ([VIBE_P5_PLAN](../plans/VIBE_P5_PLAN.md)): a sketch has its own copy of p5 in the project: it works without the internet, goes into the export, and is checked after the reply; and that check also says, in every page with a 2D canvas, when a drawing does not show because its place is not a number;
> - **LOL Vibe:** a page for a Meta Quest 3, in the real room or a virtual one, with things to take in one's hands, and a finished example to start from (71, the skill `webxr-quest`); *Share on the LAN* keeps its address; what the agent remembers is shown, and *Compact now* sums it up (70); the agent asks to run a command, and nothing runs before the person's yes to that one (63, Windows only; off by default); *Pull*, *Save* in the Code tab and a change by hand no longer write over each other; a page that asks with `prompt()` works; what is installed in a project no longer counts in its limit;
> - **LOL Motion, the film's making:** six ready-made films to start from (69); five colours of the person's own in the place of a palette (68); a table of theirs drawn as a chart, its rows never sent (66); a title or a transition made by a card of a ComfyQ machine (67); a word of the film corrected in a field, and words of their own over a picture or a clip, with no call to the model (64); a 3D model of theirs that turns, drawn by their Blender (65);
> - **LOL Motion, what the agent can draw:** an end in black, a logo without its ground, a word that shines and an arrow or a circle that follows a thing, in every style; a hand that holds, opens and points, in *Matter and light*; a film says by itself which text goes before it can be read; a picture in the style Neon is drawn many times faster, with the same look (the old drawing took down the graphics program of GitHub's Mac at nearly every film, and v0.2.38 draws it that way); and it waits when the computer's 3D has stopped, in place of a wrong complaint to the agent;
> - **LOL Computer:** four graphs about how a computer sees (72, 74): an edge, what changed between two pictures, what is on the table, a game of poses with the camera; a published graph with a *yes* way and a *no* way answers, and says which way was taken; with Muse Glimmer, yes/no questions and choices are no longer answered at random;
> - **the Docs:** *Show me* points at the button a step speaks of, and *Ask* answers from the tutorials, with the farm's model; a tutorial for Cline in VS Code on a farm (76);
> - **the creative apps:** the words to paste once in the Unreal Editor's own *Instructions* (14); Twinmotion 2027.1 is found; the chat knows how to write for the thirteen cards that ComfyQ 2.3.0 brought, eleven of them motion graphics, and LOL Motion offers eight of its twelve motion cards (the four others need a clip or a 3D file);
> - **a film shared on the network plays on the other computers** (up to v0.2.38 they saw an empty page), its clips too: seen on 2027-01-01 in Firefox 161 on a Spark, all but the shots in 3D, which that Firefox without a screen does not draw; in Safari, a photo keeps the tones of its style and a drawing of AniCraft moves: seen on 2027-01-01 in a real Safari 27.2 on two Macs of GitHub, ten shots of ten as in Chromium, with every canvas drawn by the processor (run 53077975058; **not with a graphics card, nor on a person's Mac**); a 3D file that points to another computer is refused before it is opened, however its address is written;
> - **corrected:** the model picked in LOL Vibe or LOL Motion could go back to the one before; a film or a plan began in English for a person who writes in another language; a message sent just after *Make the film* or *Redo this shot* could stay without an answer; a shot saved while the agent wrote could be lost; the agent's memory was not summed up when the model thought long (4,096 tokens, now up to 8,192); a heavy 3D page on a slow computer is no longer called *stalled*; the check of a page sees whether it moves; a long file was sent whole to a farm with little room per person, and is searched there now; LOL Computer's and the creative apps' tools say what they take when a request is refused.
>
> **Checked:** on the very commit whose code goes out (`90ae9e7a`): the lint (350 files, nothing), 2,774 unit checks here and 2,766 on GitHub's Mac, none red; the real app driven by a program, 555 scenarios of 555 here and 555 on that Mac (run 53287934277), none red at the first try; the packed client through the whole release check, on the new farm, its PDF read there; a data folder made by v0.2.38 opened, its conversations and its film unchanged. Three scenarios had been red once each that morning, two on the Mac and one here: the fault was in the test for two, and for the third most likely in the program that presses the buttons (shown here with a slowed page, not on the Mac itself; 120 good of 120 there since); the app's code did not change after them. And the packed client on an older farm, v0.0.73 with Qwen4 on a Spark: the whole release check passed, with chats, a PDF read by that farm, the agent, a graph, a client killed and a database repaired.
> **Not checked:** a person's Mac and its Safari; a real job of a ComfyQ card; the page for a headset in a real Quest 3; the check of a page on an ordinary laptop; a shared film on a phone; its shots in 3D on a second computer; an exported app on a real Mac with Ollama; a real teacher's folder, a Mac's or OneDrive's; Strata on a real card of 8 or 12 GB; Nano, Glimmer or the room on any real small card, or with a creative program at work beside it; two cards; going back to farm-v0.0.74 with a farm that runs (its settings were read by that version's own code on 2027-01-02: Nano, Glimmer or a room make it refuse the file; after *Remove Strata*, or with Qwen4 and no room, it opens).

> **The published files**, downloaded again: 37 for the client and 10 for the farm, the same list as the release before; the six installers and packages downloaded for the client (the Intel Mac's `.dmg` apart: its size only) and the farm's four are the files their update lists describe; the ten archives of the chat engine and the coding agent have the digest of their own list. Inside: the Windows installer holds the tested pack, file by file (1,314 files, `package.json` apart, which carries the version); the Mac's package holds the tag's code (584 files); the farm's code in its Windows and Mac packages is the tag's (112 files each).

> **Farm app farm-v0.0.75, released 2027-01-02 (the owner's word for one release, 2027-01-01, 21:59 and 22:01).** What an operator gets:
> - **Get started's General and Code run with Strata** on a Windows computer where Basalt can't run them: a few people, each button with its measured speed and Fast's beside it; Code is refused under 12 GB of graphics memory, with its 37 seconds (the owner, 2026-12-31 and 2027-01-01). Both pressed for real on 2027-01-02, on this computer's card held to 16 GB;
> - **Strata serves one of three models**, Qwen4, Mistral 5 Nano or Muse Glimmer 1.5 30B, and **leaves room on the card for other programs** when the operator asks (Strata 0.2.49); its engine writes no conversation on the disk, seen with the three; a farm already out there goes on with the Strata it has, and nothing is downloaded until the operator asks ([farm.md](farm.md); [RESULTS](../spike/RESULTS.md), *Strata 0.2.49*);
> - **the reader of documents:** the tables of Word, Excel, PowerPoint and PDF files are rows, at their place, also in a PDF made with a layout program, where an empty cell has a dash (a model counted them wrong); what it lost is read (a slide's groups of shapes and SmartArt; Word's text boxes, forms' fields, insertions under review and notes); an Excel sheet's column names are said again every few rows, a slide's title stands beside its number, a web page's headings are marked; a page with thousands of drawn shapes no longer holds up everybody's PDFs ([RESULTS](../spike/RESULTS.md), *A school's documents in French* and the sections after it);
> - **a forced form goes to Muse Glimmer in words** on Basalt before its v0.11.0, which fills it at random;
> - **on a full farm, Cline is told to come back within a minute**; the farm's documentation says how to use VS Code with it.
>
> **Checked:** on the very commit whose code goes out (`90ae9e7a`): the farm's whole suite, 415 checks and none left out; the Farm app's 25; the packed Farm app's own files served the release check's farm. **Strata's three models started for real** by that code on this computer's card: *General* and *Code* pressed in *Get started*, the card held to 16 GB, serve 128 and 57 s after the press (the files were already on the computer), each answered a sum and a question in French; Qwen4 started in 49 s the first time and in 39 s with the card held to 12 GB; there it answered a question, a picture and a tool's call, wrote 115 to 131 tokens a second for one person, took 9.0 GB of the card at most, and left no word of the chat on the disk (the working file of a picture stays there until Strata stops, and is gone then); four people who ask at the same moment wait up to 6.6 s for their first word, more than our rule allows, and are within it once under way.
> **Not checked:** Strata on a real card of 8 or 12 GB; Nano, Glimmer or the room on any real small card, or with a creative program at work beside it; two cards; the update from farm-v0.0.74 by the Farm app itself on a farm that serves; going back to farm-v0.0.74 with a farm that runs.

> **Farm app farm-v0.0.74, released 2026-12-31 (the owner, 2026-12-31, 19:41).** What an operator gets:
> - **Context per person** in the Strata section, 8k to 1M: the panel says what full contexts take of the card and of the computer's memory, and never refuses one;
> - a farm that switches from the operator's own server to a model of the list no longer keeps that server's name.
>
> **Checked:** farm tests 398 and the Farm app's own tests. **The real Strata behind a real farm,** on this computer's PRO 6000 held to a true 8 GB: 128k for one person and for two, 1M started, and what each takes of the card and of the memory read from the running engine ([RESULTS](../spike/RESULTS.md)). **The button,** pressed by mouse in the panel on a stand-in farm: the size is written, Strata starts again, the page says what it takes; a start that fails puts the settings before back; a size written by hand is kept (38 checks). **The packed Farm app's files** with the client of v0.2.38 packed here: a chat, a PDF read by the farm and found again, the coding agent and its fence, the Computer, a farm changed during the start, a quit and a kill during a reply. **The published files:** the four installers are the files their lists describe, and the farm's code inside the Windows and Mac ones is `main`'s.
> **Not checked:** a real card of 8 or 12 GB (the PRO 6000 held to that size); 1M on a small card; a computer with 64 GB of memory; a text longer than 232,656 tokens; the panel's button pressed while people are connected.

> **Farm app farm-v0.0.73, released 2026-12-31 (2026-12-31 12:23).** What an operator gets:
> - **Get started** on top of the panel: General (Mistral 5 Nano), Code (Muse Glimmer 1.5), Fast (Qwen4 35B-A3B); the farm picks the engine for the computer, sets it up, downloads, and switches when nobody is connected;
> - **Strata**, an engine beside Ollama for a few people on a Windows computer with an NVIDIA card of 8 GB or more and 64 GB of memory;
> - **the first screen looks at the computer** and picks the model it installs;
> - Qwen4 answers with calmer settings when it does not think (Basalt, Ollama);
> - corrected: **Set up Basalt**, which stopped at its last step from farm-v0.0.68 to v0.0.72; **a farm that ends gives the graphics card back**, however it ends (on a Spark, Basalt kept it).
>
> **Checked:** farm tests 396 and the Farm app's own tests. **On this computer's PRO 6000, its farm closed, the three models already on its disk:** the three choices of Get started pressed one after the other, each answering in French, reading a picture and calling a tool: General (Basalt v0.10.0 set up from nothing) served 137 s after the press, Code 20 s, Fast 40 s; at the end the card was given back. **On a DGX Spark (spark-2cb5), nobody connected:** *Serve with Ollama*, then Code: Basalt set up from nothing and Muse Glimmer 1.5 serving 38 s after the press (its file was there), five questions right through the farm's door, and the same after a restart of the Farm app. **Found there, in v0.0.73, and corrected in the code for the next one:** a farm whose settings gave a name to a server of the operator's own went on showing that name (*Mistral 5 Nano*) while Glimmer answered; a farm that never had such a line does not have the fault. **Strata behind the farm,** on that card used as a small one: it stays inside a card of 8 GB with 2 and with 4 people, and inside one of 12 GB with 8; on a card under 10 GB document search leaves the card to it; no word of a chat stays on the disk. **A farm that ends badly ends its engine,** with a stand-in for the engine: 15 ways of ending it on Windows with the real LiteLLM, and five tests that are red on the old code, on Windows and in WSL's Linux. **The packed app,** with the client people have (v0.2.37): a chat, a PDF read by the farm and found again, the coding agent and its fence, the Computer, a farm changed during the start, a quit and a kill during a reply.
> **Not checked:** Get started pressed with people connected, with a model it must download, or with Strata as its engine (set up and served in one press); the first screen on a computer that has nothing yet; Strata on a real card of 8 or 12 GB, and on a card of 24 GB as the farm now sets it; a farm that stops badly on a real Spark.

> **Client v0.2.38, released 2026-12-31 (the owner, 2026-12-31, 19:41).** What a person gets:
> - **a person's notes on a film's pictures** ([FILM_CRAFT_PLAN](../plans/FILM_CRAFT_PLAN.md) step 1): draw on the picture, write what to change, and one press corrects every shot that has a note;
> - the films' style **Matter and light** (step 3): solid things, shadows, a camera that places itself. *Not checked: a Mac's graphics chip; a person's opinion of a film made in the app;*
> - in every style of a film, simple people with no face, and a menu of fifteen typefaces that come with LlmOnLan;
> - **a shot of the person's own Blender file** ([client.md](client.md)): Blender draws it from a copy, their file is never written. Run whole on this computer's Blender 5.1.1, on the processor. *Not checked: a Mac, Linux, the graphics card through LlmOnLan;*
> - what a film's own check finds goes back to the agent by itself, twice at most; and the agent asks ComfyQ for a shot's first picture when the person's own words name ComfyQ;
> - in LOL Vibe, what a person changed by hand is kept in the project's history before the agent's reply or a *Go back* writes over it.
> - LOL Computer's **Where is it?** and **Watch** ([COMPUTER_SENSES_PLAN](../plans/COMPUTER_SENSES_PLAN.md) steps 1 to 3): a box around each thing named in a picture; hands, a body, a face, objects through this computer's camera. Its files are published ([senses-1](https://github.com/b2renger/LlmOnLan/releases/tag/senses-1)). *Not checked: a real camera, a real person, a slow laptop;*
> - a shot in 3D says when a thing falls beside what should receive it; quitting keeps the last half second of typing; five presses of LOL Motion that could vanish without a word now act, or say why; on a slow computer it no longer looks idle while the agent works on a film;
> - **the agent looks after the files of a project** ([AGENT_COMMANDS_PLAN](../plans/AGENT_COMMANDS_PLAN.md) step 1): it lists, moves, renames, copies and deletes inside the project, and History keeps the version before. 30 jobs of 30 right with Qwen4;
> - a Blender shot's program is read before it runs, and one that asks for more than drawing waits for a yes.
>
> **Checked:** 2,440 unit tests of the client under Electron, 0 failed, 1 skipped; the client driven for real in its test windows, 512 scenarios of 512 (2026-12-31, ended 21:08); lint 0; the release check on a client packed from `main` with farm-v0.0.74's own files, in a hostile environment: passed (21:13), with a chat, a document read by the new farm, the coding agent in its fence, a program it ran, five tabs, eight film styles, 62 tutorials with 62 pictures, two quits in the middle of work and a database repaired; on a Mac rented from GitHub (run 53029055832): 2,439 unit tests, 0 failed, 2 skipped, and 512 scenarios of 512, all at the first try. **That Mac said no twice before:** five Watch and LOL Motion checks (four took a slow Mac for a broken one, one was a real fault), then one time in ten a LOL Motion that looked idle during a reply (a real fault, older than this version); repaired, that check then passed 24 times of 24 there (run 53029910483). The published files, downloaded again: the 7 installers are the files their update lists describe (both kinds of Mac are in the Mac list), the 10 archives of the chat engine and the coding agent have the digest of their own list, and the app inside the Windows installer and the Apple Silicon Mac package is the tag's code, file by file (475 files, `package.json` apart, which the packer rewrites).
> **Not checked:** a person's Mac (how smoothly *Matter and light* plays on an M1), a real camera, Blender's EEVEE through the client, a real ComfyQ machine for a shot: HUMAN_TESTS T18, 57 to 62.

> **Client v0.2.37, released 2026-12-31 (the owner, 2026-12-31, 12:23).** What a person gets:
> - **LOL Motion looks at its film and corrects it** (the farm's model, small pictures, twice at most), and keeps what a person asked to change in a shot ([LOL_MOTION_PLAN](../plans/LOL_MOTION_PLAN.md));
> - **a shot by other hands:** opened in EffectCraft or AniCraft, drawn in 3D in the window, made by a ComfyQ machine, or drawn by the computer's Blender with no window of its own;
> - texts of 60,000 characters for a film; **Make the film** installs the coding agent when it is missing;
> - **Let the agent run its code** ([VIBE_RUN_PLAN](../plans/VIBE_RUN_PLAN.md)): a switch of each LOL Vibe project, off by default; no gain was measured (10 of 15 with and without);
> - Preferences with the servers first, *About & updates* on one page; six tutorials more (51 to 56);
> - corrected: Open WebUI keeps its address when it restarts; *New chat* at the very end of a reply no longer brings the old chat back; with *reduce motion* on, a window is drawn right from its first picture.
>
> **Checked:** 2,308 unit tests of the client under Electron, 0 failed, 1 skipped (06:47); the client driven for real in its test windows, 483 scenarios of 483 (2026-12-31, 06:51 to 06:58; a run at 06:38 had two failures: one was the test, an old history written before the page had looked for one, corrected; the other, a drag on a graph's preview that moved nothing, happened once, its cause is not known, and every run since passed); lint 0; the release check on a packed client against two farms, in a hostile environment: passed (06:47 to 06:48), with a chat, a document read, the coding agent in its fence, a program it ran, five tabs, seven film styles, 56 tutorials with 56 pictures, two quits in the middle of work and a database repaired; on a Mac rented from GitHub (run 52909672714, 2026-12-31, 06:36 to 06:54): 2,307 unit tests, 0 failed, 2 skipped, and 483 scenarios of 483
> **Not checked:** EffectCraft's and AniCraft's own windows, a real ComfyQ machine for a shot, Blender's EEVEE through the client; a person's Mac: HUMAN_TESTS T18, 51 to 56.

> **Client v0.2.36, released 2026-12-31 (the owner's word of 2026-12-31 01:00: published once every check passes).** v0.2.35, published the same night (00:33), and two repairs of LOL Computer and LOL Vibe's pages, nothing else:
> - a sketch in ▶ Live that never ends, with another closed page beside it, **stopped the whole window, for twenty seconds or more** (v0.2.35 only: its own repair of a stuck sketch ended the process they share, and an error in the main process left the page waiting). The window goes on;
> - a Code box that waits for something that never comes no longer stops the ▶ Live sketch beside it.
>
> **Checked:** on Windows, the whole harness on the code of the release (468 scenarios: 467 passed; `p2-notify` lost its connection to the test's own farm once, then passed 4 times of 4 alone and its whole family 99 of 99), 2,245 unit tests, the lint, and the release check on the package itself (first start, two farms, a chat, a PDF, the coding agent and its fence, the Computer, the five tabs, the tutorials, a quit and a kill during a reply, a damaged database repaired). On a hosted Mac (run 52868887270, the same code): 2,244 unit tests, and 459 of 468 scenarios, among them the nine `k12` ones that hold the two repairs. Of its 9 failures, 8 were seen on that Mac before; the ninth, `k1-runbar-escape-stops-from-the-bar`, presses Stop before a slow Mac has drawn it: the test's own race, in code this release does not touch
> **Not checked:** a person's Mac: HUMAN_TESTS T18.

> **Client v0.2.35, released 2026-12-31 (the owner's word of 2026-12-30 22:33: published by the session once every check passes).** What a person gets:
> - **everything ComfyQ makes, from the chat** ([COMFYQ_FROM_CHAT_PLAN](../plans/COMFYQ_FROM_CHAT_PLAN.md)): a video, a song, a voice, a 3D object. A card that starts from a file opens a window to pick it; a sound or a video plays in the answer, a 3D object is a link;
> - **the chat names what makes it** ([LEARN_AND_SUGGEST_PLAN](../plans/LEARN_AND_SUGGEST_PLAN.md) step 1): asked for a teaser, a page, a leaflet, its first sentence says which tab or which app of the computer makes it. One switch in *Preferences ▸ Creative apps* stops it;
> - **Tell it** ([SPEAK_WHILE_IT_WORKS_PLAN](../plans/SPEAK_WHILE_IT_WORKS_PLAN.md)): a word to LOL Vibe's agent while it works, read at its next step;
> - three tutorials more (48, 49, 50); a computer stuck on a looping sketch in LOL Computer is free at once; Stop works from the instant a message is sent; the page check lets nothing out by WebTransport; LOL Motion keeps a name typed while it reads the folder.
>
> **Checked:** on Windows, the whole harness on the code of the release (463 scenarios: 457 passed; the 6 others, run while another client was open on this computer, then passed 3 times of 3 alone), 2,239 unit tests, the lint, and the release check on the package itself (first start, two farms, a chat, a PDF, the coding agent and its fence, the Computer, the five tabs, the 50 tutorials with their 50 pictures, a quit and a kill during a reply, a damaged database repaired). On a hosted Mac (run 52858623203, `78d09696`): 2,238 unit tests, and 454 of 464 scenarios. Of its 10 failures, 9 were seen on that Mac before, and one is a test that read two moments (`k6-shots-a-pdf-with-too-many-pages`), corrected since and not run there again.
> **Not right in it:** the freeze v0.2.36 repairs.
> **Not checked:** a real ComfyQ job of each kind asked from the chat (a stand-in answered); the three features on a person's Mac: HUMAN_TESTS T18, numbers 48 to 50.

> **Client v0.2.34, released 2026-12-30 (the owner's word of 19:21: "give me a release to test with new features").** What a person gets:
> - **the tabs in the owner's order:** LOL Chat · LOL Motion · LOL Vibe · LOL Computer · Docs. *LOL Chat* is Open WebUI, unchanged, with its own name and logo inside;
> - **LOL Motion** ([LOL_MOTION_PLAN](../plans/LOL_MOTION_PLAN.md) steps 2, 3 and 5): a film made of code as a list of shots; each shot's sentence, length and place changed by hand, **Redo this shot** alone, the `.mp4` made on the computer;
> - **the Docs** ([DOCUMENTATION_PLAN](../plans/DOCUMENTATION_PLAN.md)): 47 numbered tutorials with pictures of the real app, in the tab or in a window of their own, with no farm and no network;
> - four faults corrected: LOL Computer's *Publish* panel lost the words typed after the name; a third box landed on the two others; a long path ran out of its card; a reply that streams pulled a reader who had scrolled up back down.
>
> **Checked:** on Windows, on `5e1abc01`: the whole harness 460 of 460, the lint 0; the unit suite 2,224/0/1 skipped on `4da8c7eb`; the release check (`--hostile --farm2`) passed on the packed `4da8c7eb`, whose code is the tag's (only pictures and tests changed after it): five tabs, 47 tutorials with 47 pictures, the Docs in their own window and back. On a hosted Mac, twice: unit 2,223/0/2 skipped, harness **444 of 459** (`52836009437`), then **453 of 460** (`52839079236`) on the same app code. The nine that failed only in the first run (a reply continued, the canvas's fit among them) passed in the second, as one did the other way round: the slow Mac. The six that failed in both failed on v0.2.33 too: `k27-converse`, `k9-fit`, `k11` twice, `c1-canvas-contract`, `p0-skeleton-dark`.
> The published files: all 37, the archives' sums and six installers checked (23:00). A third hosted Mac run, on the released commit: **449 of 460** (`52841657049`). **Not checked:** the packed client on a Mac; the tutorials that need a ComfyQ job, a microphone, a GitHub account or a phone, to their end; all of these are HUMAN_TESTS T18. **Left out:** *Open in EffectCraft / AniCraft*, the agent's own look at its film, people who sit.

> **Client v0.2.33 and farm-v0.0.72, released 2026-12-30 (the owner's word of 19:21: publish, then test on a Mac).** What a person gets:
> - **the thirteen ArtCraft apps** behind one tool of the chat, each with its switch ([APPS_DOOR_PLAN](../plans/APPS_DOOR_PLAN.md) steps 0 to 2; on Windows each did a job; on a Mac each answers *Test connection*, no job tried yet), and Preferences in a new order;
> - **films made of code** in LOL Vibe, in seven styles ([LOL_MOTION_PLAN](../plans/LOL_MOTION_PLAN.md) steps 1 and 1b), and **solid objects to print** (step 7b, sculta's engine in the client);
> - **a picture changed by ComfyQ inside an Open WebUI chat** without the detours; Open WebUI's *ComfyQ* tool answered by ComfyQ's own server; LOL Vibe's Generate followed after a restart of the app;
> - **a graph of the Computer published as a tool** in Open WebUI, and a LOL Vibe page in front of a graph ([COMPUTER_BACKEND_PLAN](../plans/COMPUTER_BACKEND_PLAN.md) steps 1 to 3);
> - **the 26 findings of the review of 2026-12-30**, seventeen of them faults of v0.2.32 (a move of the data folder could delete files outside it); a project's Preview fills its panel; a long reply cut at its limit goes on by itself;
> - farm: a chat is no longer told that the model server is not answering when it is (`23c18e5d`); *Plan capacity* says 32 people may start together on an RTX PRO 6000 (it said 16).
>
> **Checked:** the suites, the harness on Windows (459 scenarios) and on a hosted Mac (443 of 458; the 15 others by cause in the DEVLOG), the release check on the packed client (DEVLOG, that evening). **Not checked:** a job asked of a creative app on a Mac; the packed client on a Mac; HUMAN_TESTS T17, T16 and T14 part F, which wait for the owner.

> **Client v0.2.32 and farm-v0.0.71, released 2026-12-29 (the owner's go of 18:29), tags on `0a076b15` and `3f2d0ff1`:**
> the two reviews' fixes listed below as the candidates. The release check passed on both packed apps with Open WebUI
> 0.14.3 (18:46). CI published every platform. The first ten `.sha256` files were compared with GitHub's own digests of
> the archives: ten *same*. **Not checked:** the release check on 0.14.0 (last passed on the same code, night n° 46), and
> HUMAN_TESTS T16 and T14 part F, which wait for the owner.
>
> **Client v0.2.31, released 2026-12-23 15:47 (the owner's word of 15:20), tag on `728178aa`:** every client change
> below marked *on `main`, not released* up to `985b97d0` is in it. That includes Open WebUI 0.14.3 with no sign-in, the
> ComfyQ steps in LOL Vibe and Open WebUI, the Twinmotion and Unreal switches, and the picture edits through Open WebUI's
> *Image* switch. The release check passed on the packed `985b97d0` with 0.14.3 and 0.14.0. CI published every
> platform, and the sidecar manifest reads 0.14.3.
>
> **Farm** changes in those notes are in **farm-v0.0.70** (tag on `6d474fd8`, 2026-12-23 11:03), checked with
> `git merge-base --is-ancestor` on 2026-12-25: the ComfyQ plugin's steps (`farm/src/comfyq.js` since farm-v0.0.68),
> the presets and the capacity page on Basalt (`c0366d1a`, `49d884e0`), and Basalt from the panel (`41c2d173`).
> The panel's *Update Basalt* (`54cf542a`) and the 2026-12-24 review's M4, L10 and L14 came with farm-v0.0.71.

> **Released in client v0.2.32 and farm-v0.0.71 (built 2026-12-24 and 25, nights n° 45 and 46):**
> - **The review of 2026-12-24's fixes**
>   ([SESSION_REVIEW_2026-12-24](../reviews/SESSION_REVIEW_2026-12-24.md), all but the two parts that are the owner's).
>   - The client:
>     - a picture job the farm loses track of for a minute is cancelled and said;
>     - no picture is sent for a job that is refused;
>     - an upload the farm turns away is tried again;
>     - LOL Vibe's Generate corrected: the jobs ahead counted, a deleted chat's job cancelled.
>   - The farm:
>     - one computer can no longer make the gate refuse every chat;
>     - ComfyQ's job list is asked at most every 2 s;
>     - the one-job refusal no longer tells every caller to write *cancel*.
> - **The farm panel's *Update Basalt*** offered only when the farm's Basalt is older than its pin (2026-12-23 15:18).
> - **The review of 2026-12-21's L8** (night n° 46): the downloaded Open WebUI bundle and the coding agent's runtime are
>   compared with their release's `<archive>.sha256` before they are unpacked ([release.md](release.md)). With it, a
>   download cut short or an archive that does not unpack no longer leaves its part in the temp folder at each
>   *Retry*.
> - **Still to run by a person, on these releases:** HUMAN_TESTS T16 and T14 part F (their test builds, `0.2.31+n46`
>   and `0.0.70+n45`, are superseded).
> - **Checked:**
>   - `test:chat` 2,135/0;
>   - the release check on the packed `7ef8c753` (`--hostile --farm2`) on 0.14.3 and 0.14.0;
>   - the whole client harness 446/0 (on `538387f4`, the fix of the temp folder aside);
>   - farm 362 on both Nodes (n° 45).

> **Released in farm-v0.0.68 (built 2026-12-21, by day; checked 2026-12-25 with `git tag --contains`): the farm's ComfyQ plugin, step 1** ([COMFYQ_PLAN](../plans/COMFYQ_PLAN.md)):
> off by default; on, the farm lists the ComfyQ machines of the network and the models each serves (the panel's
> Plugins, and `comfyq {machines, models}` in `/lol/self`); steps 2 and 3 (below) read it and generate.
> **Tested:** the farm's suite, 344 on both Nodes (six new tests: the strict reader, the table's limits, a real
> datagram and a stand-in ComfyQ on loopback, its own process, the panel's row); the client's contract test, 5 of 5;
> the listener run for real, four machines in 8 s. Since tested: inside a running scratch farm on the real network
> (2026-12-21 evening, and night n° 43), the panel's row on that farm. **Night n° 43 (2026-12-22): the panel's field for
> a machine added by its address** (Add, Remove, *answers* or *no answer yet*; asked at once, no restart); the farm's
> suite 356 on both Nodes (four new tests, each failing on the code before). **Not tested:** a machine added by its
> address on the other subnet (tonight's answering one is on this computer's own subnet).
>
> **Released in farm-v0.0.68 (built 2026-12-21, by day; checked 2026-12-25 with `git tag --contains`): a preset applies on a Basalt farm**
> ([CAPACITY_BASALT_PLAN](../plans/CAPACITY_BASALT_PLAN.md) step 1): the engine, its model, seats and window kept,
> the plugins switched, the reasons from what was measured on that GPU (`farm/src/capacity/basalt.json`).
> **Tested:** the farm's suite, 345 on both Nodes (the picks for a PRO 6000 and a Spark on Basalt, the dry run,
> Apply through stubbed controls: plugins only; the refusal for an operator's own server; the card's line).
> **Pressed in the panel of a farm really serving Basalt** (14:42–14:43): Review, Apply (plugins only, 11 s); it found
> Nano's and Glimmer's measured rows never quoted (looked up in the wrong catalog), fixed.
> **And its step 2, the same day:** the capacity page shows Basalt's measured rows apart from the estimator's picks
> (a table above the cards, a line on each card for this farm's GPU). Tested: the suite, 346 on both Nodes; the page
> served by the farm's own code with a stand-in status and looked at. Not tested: on a real farm's page.
>
> **Released in client v0.2.31 (built 2026-12-21, by day): Open WebUI 0.14.3 with no sign-in, and a port per install**
> (OWUI_COOKIE_PLAN, the owner's yes of 16:29): the page's calls send the token when there is one, else the cookie
> goes by itself; the chat shown 1.9 s after Open WebUI is ready on 0.14.3 (minutes before); Open WebUI's port drawn
> at random once per install (review M4). **Tested:** the release check on the packed client with 0.14.3 and with
> 0.14.0, `owui_doc_check` on both, a 0.14.0 folder upgraded; unit.js 42, the chat suite 2,107; and (night n° 43)
> with a hostile environment around the client on both (SIDECAR_ENV step 2, `--hostile`). Not tested: the Mac,
> Linux, a laptop (a test build runs the 0.14.0 a laptop has: a client takes its bundle from a release; the Mac's is
> built only on a tag), a chat in Open WebUI calling the Computer's or Blender's MCP tools on 0.14.3 (their entry only
> read in its source).
>
> **Released in farm-v0.0.68 (built 2026-12-21, by day; checked 2026-12-25 with `git tag --contains`): Basalt from the panel** (BASALT_SETTINGS_PLAN and the owner's model
> switch): the model library (Qwen4, Mistral 5 Nano, Muse Glimmer 1.5, shown since the owner's yes at 16:29 with Meta's under-18 line), Download, Serve, Update Basalt (v0.10.0), the
> window, seats and pictures with one Apply, a restart when Basalt stops by itself, Start. **Tested:** the farm's
> suite, 348 on both Nodes; on this computer's real Basalt from a scratch farm (the Farm app closed 12:58–13:09):
> each path, with a picture chat through the gate; **clicked in the panel** at 14:43–14:45 (Serve, the settings'
> Apply), which found four panel sentences false on a Basalt farm or since ComfyQ's step 3, fixed. **Not tested:** the
> Farm app's own build of it; a Spark.
>
> **Released: the farm's part in farm-v0.0.68, the client's in v0.2.31 (built 2026-12-21, by day): ComfyQ step 3: generating from LOL Vibe** (ComfyQ untouched, no
> priority, the place in the queue said, the result kept with the chat). Tested against a stand-in ComfyQ (farm 351,
> chat 2,106). Not tested: a real ComfyQ machine. **Walked in the client's window** (14:31, the harness scenario
> `k44-comfyq-generate`, steps 2 and 3 end to end against a stand-in): it found two bugs, fixed: Generate's replies were
> drawn as plain notes (their markdown shown as text), and a picture for ComfyQ was refused when the chat's model is blind.
> **Released: the farm's part in farm-v0.0.68, the client's in v0.2.31 (built 2026-12-21, by day): ComfyQ step 2:** LOL Vibe's Generate pill lists the models ComfyQ's
> machines serve now and gives each one's guide, from ComfyQ's own data through the farm (`/lol/comfyq`). Tested: the
> farm's suite 349, the client's chat suite 2,104 and its lint. In the client's window: see step 3's note above.
>
> What each release brought, from v0.2.0 on: the DEVLOG's release entries ([docs/DEVLOG.md](../../docs/DEVLOG.md), headed
> "Release …"; v0.2.5 is in its 2026-09-29 afternoon entry, farm-v0.0.47 and 0.0.48 in its 2026-10-13 ones).
> `origin/main` = `3f2d0ff1` (2026-12-29 19:05), the tag of farm-v0.0.71; client v0.2.32 is `0a076b15`, 18:46 (the
> owner's go of 18:29). Before them: client v0.2.31, 2026-12-23 15:47 (the
> owner's word of 15:20, DECISIONS); Farm app farm-v0.0.70, 2026-12-23 11:03, and farm-v0.0.69, 09:08 the same day;
> Farm app farm-v0.0.68, 2026-12-22 09:51 (the owner's go after T14 part D; the times are the tagged commits', from
> `git log`, read 2026-12-25). Before them: client v0.2.30, 2026-12-18 11:46, on the owner's "yes tag the 2.30 please"; Farm
> app farm-v0.0.67, 2026-12-18 10:23, on the owner's "tag now and test via ssh"; Farm app farm-v0.0.66, 2026-12-17 16:43,
> on the owner's "Yes you can tag and publish a new farm version for the spark"; client v0.2.29 and Farm app farm-v0.0.65, 2026-12-17 09:36, on the owner's "I want
> you to publish the farm 65 and the client 29"; before them Farm app farm-v0.0.64,
> 2026-12-16 17:00, on the owner's "commit tag release a new version so that I can test basalt"; client v0.2.28 and Farm app farm-v0.0.63, 2026-12-10 10:22–10:23, cut by day by the
> session on the owner's "yes release" and "let build all these and then cut the new releases"; client v0.2.27 and Farm
> app farm-v0.0.62, 2026-12-08 09:48, cut by the session on the owner's "1 yes cut it, 2 yes cut it I install"; Farm app farm-v0.0.61, 2026-12-07 11:21, cut by the session on the owner's "cut the releases so I can install them"; client v0.2.26 and Farm app farm-v0.0.60, 2026-12-07, tagged by the owner on the session's RELEASE READY, auto mode having refused the session's push; client v0.2.25 and Farm app farm-v0.0.59, 2026-12-04, cut by day by the session on the owner's go of 16:57: the stack's updates, the SVG tracer, the review's fixes; client v0.2.24, 2026-12-02, cut by day by the session on the owner's go of 09:47: D-C7, mcpo 0.0.21, the L3 removals, D-C3's first half; Farm app farm-v0.0.58, 2026-12-01, the Spark's vLLM fix, cut by the session on the owner's go of 13:25; client v0.2.23 and Farm app farm-v0.0.57, 2026-12-01, cut by day by the session on the owner's go; v0.2.22 and farm-v0.0.56, 2026-11-30, the same; v0.2.21 and farm-v0.0.55, 2026-11-25, cut by day on the owner's go;
> before them v0.2.20, 2026-11-23, v0.2.19, 2026-11-18, v0.2.18 and Farm app farm-v0.0.54, 2026-11-16, and v0.2.17 and
> farm-v0.0.53, 2026-11-12). Since 2026-11-12 the work is
> committed on `main` in the owner's checkout, backed up to the `night` branch, and pushed to `main` only at a release
> (CLAUDE.md, *How we work*). The modules
> describe the code; a change from 2026-11-05 on names the release that brought it.

**Released in client v0.2.31 (nights n° 39 to n° 44 and the work of 2026-12-23), first in the client test build
0.2.30+d1223d** (built 2026-12-23 12:39, HUMAN_TESTS T13 and T15; installed on the PRO 6000 by a session; in place of
0.2.30+d1223c and the builds before it: it adds Generate's video playing, full screen in the Preview, Other project on a
new chat, a picture from Open WebUI's ComfyQ tool shown in the answer, the **Twinmotion** and **Unreal Editor** switches
(TWINMOTION_MCP_PLAN, UNREAL_MCP_PLAN), and the listener's refusal in words a model passes on); the farm's part (the gate below,
with its ceiling on what it reads at once; Basalt's cache share and reading speed; the line after *Update Basalt*) is
**released in farm-v0.0.69 and farm-v0.0.70** (below; DEVLOG 2026-12-19 to 2026-12-23):
- **2026-12-22 and 23:** the client's **ComfyQ tool in Open WebUI** (COMFYQ_PLAN step 4; it takes a machine's name and
  a shortened model id, as Qwen4 writes them) and LOL Vibe's Generate sending a model's required settings with their
  defaults; the farm's **seat gate refusing a picture, a sound, a video
  or a file named by an address**, for every engine (review M5's remainder). Both test builds passed the client's
  release check with a hostile environment (0.14.0 and 0.14.3 for the client; 0.14.3 through the Farm app build's own
  farm files).
- **The review of 2026-12-21's fixes** ([SESSION_REVIEW_2026-12-21](../reviews/SESSION_REVIEW_2026-12-21.md)).
  Client: a sketch's syntax error is found from the end of the sketch, so a call written over several lines above
  it is not blamed; Open WebUI starts without seven names of the person's environment (`sidecar.ts` `inheritedEnv`:
  Python's four, `DATABASE_URL`, the plural `OPENAI_API_BASE_URLS` and `OPENAI_API_KEYS`) and with
  `PYTHONNOUSERSITE=1` (the old build, with them set, failed its release check: no database in the data folder, the
  model list asked of another server; the new one passes it); the weak-model hint names Qwen4. Farm: a model added
  by its Hub name is refused when chosen once its folder is known blind. Checked: `test:chat` 2,100/0/1, farm 338 on
  both Nodes, the Farm app 15 + 3, the whole harness 444 and one scenario's own fault (corrected), the release check
  on the packed client alone, with the stray variables, and with the Farm app's files as the second farm, the
  real-farm set 11 passed (1 failed on the scratch farm's stand-in reader, 2 skipped). **Since (2026-12-21 and 22):**
  the high finding (a farm that one request with no password can end, every released farm) is fixed and **released in
  farm-v0.0.68** (2026-12-22 09:51, after the owner's T14 part D; below); every other inherited
  name is closed by the keep-list (SIDECAR_ENV_PLAN, built, and its release check with a hostile environment passed);
  Open WebUI answering under another site's `Host` is the owner's call; the three tested patches below are on `main`
  since 2026-12-21 16:37 (`docs/reviews/2026-12-21-n41.*.patch`; `f4b8cfb3`, released in farm-v0.0.68 and v0.2.31), and llama.cpp fetching a public web picture is closed on
  `main` by the seat gate, for every engine (2026-12-23; released in farm-v0.0.69). The three: vLLM
  fetching a web address a request names, LOL Vibe's labels by a name's first letters, and the Farm app emptying
  `farm.log` when a farm that ran long is started again (it took the record of the farm's stop of 2026-12-21
  04:28). Filed: the Project panel's Files menu misses what the Preview copied until the panel is reopened (fixed 2026-12-24,
  released in v0.2.32).
- **Client:** the pill's panel shows each farm's lines whole (440 px, wrapped, a taller list; the owner's *"the pill
  information is often truncated"*); a farm card names the real model; the five patches of the 12-16 review and night
  n° 38 (the page check's WebRTC, the preload's comment, the Project panel's listeners, a sketch's syntax-error line,
  Read the news' credit); LOL Vibe's profile for Qwen4 (good at edits, 32,768 a step). `test:chat` 2099/0/1, the whole harness 445/0, the real-farm set 12/0, the release check
  passed on the packed build, alone and with the Farm app's files as the second farm.
- **Farm:** every model the farm lists or recommends sees pictures (Nemotron 3.5 Lightning and Flint out of the vLLM
  list, a saved list drops blind entries, Add refuses a blind folder or path, a model added by its Hub name is
  refused when chosen once its folder is known blind (review 2026-12-21), and the take-over never marks one; the
  owner's *"remove the blind models"*); every id in the model list named with its real model and checkpoint (the owner's *"the real names of the
  models and checkpoint versions"*), the panel's field **Name chats use**. Farm 338 on Node 26 and the Farm app's Node 24.
- **Farm, 2026-12-20 (`fd327a2`, in the test build 0.0.67+n40, built that day at 12:31 in place of 0.0.67+n39):** the
  panel's speed for a Basalt engine is the generated tokens over `basalt_decode_seconds_total`; it was read from a
  histogram that takes one value a reply and showed 14,362 tok/s on a Spark's panel (farm-v0.0.64 to 0.0.67 carry that
  reading). Farm 338 on both Nodes, with the mutation; again at 12:33 with the Farm app's 15 + 3. The build's farm
  files are 0.0.67+n39's by hash but for `src/perf.js`, its test and the README, and the client's release check
  passed with them as the second farm (12:50–12:52 that day, the packed client 0.2.30+n39.2).

**Client v0.2.29** (2026-12-17 09:36, `fc48b1f`, on the owner's go; the test build 0.2.28+n33's code, the client's
freeze diff from `68fc622` empty; CI green at 10:19: 27 files with v0.2.28's names, `latest.yml` 0.2.29, the sidecar
manifest unchanged, 0.14.0 bundle 2; the release check of 2026-12-16 21:48 passed on that code). From sessions n° 32
(2026-12-11) and n° 33 (2026-12-14), by day:
- **three.js r187 in a LOL Vibe page, and the `threejs` skill** ([LOLVIBE_SKILLS_PLAN](../plans/LOLVIBE_SKILLS_PLAN.md)
  step 2): r187 vendored unmodified in `shell/assets/three-r187` (2.35 MB: r187 has no minified build), copied by the
  Preview into a project's `vendor/three/` the first time its page asks (missing files only, never through a link), so
  it travels with the project; the skill teaches the import map to it. Unit tests, harness `k41`, the packaged
  `app.asar` checked; the bench kept it (RESULTS: 6/6 pages run offline with it, 0/6 without; it fires on an edit too).
- **The `slides` skill** (the owner's yes of 2026-12-10): a deck in one `index.html`, 16:9, arrows, full screen, print;
  harness `k42`; kept by its bench (RESULTS: fired 6/6 and never on a poster; 6/6 decks at 16:9 and printable with it,
  0/6 without).
- **The `computer-box` skill** (session n° 33, 2026-12-14; LOLVIBE_SKILLS_PLAN step 3): a page, a 3D scene or a p5
  sketch rewritten as a Computer box in a second file; with *Use the Computer*, the graph built through the MCP tools.
  Harness `k43`, the skills test; kept by its bench (RESULTS: fired 6/6, never on a 3D page; its box files draw in the
  Computer 6/6, a three.js page 0/3 without it).
- **The `devices` skill** (session n° 33, 2026-12-14; LOLVIBE_SKILLS_PLAN step 3): an Arduino or ESP32 sketch in
  the Computer's protocol (115200 baud, one JSON reading a line; on Wi-Fi the farm's message bus), and the Computer's
  Receive, Code, Preview and Send boxes; a page never talks to a board itself. The skills test; kept in its second
  round (RESULTS: fired 6/6, never on a page with a slider; its sketches type-check 6/6 against a stub, no board).
  **Untested on a board** (the owner, 2026-12-14: the focus is the digital part; no board test until the owner says).
**Client v0.2.30** (tagged 2026-12-18 11:46 on the owner's *"yes tag the 2.30 please"*, `17e3e06`, CI green 12:23, the
`latest` release; built 2026-12-17 by day,
a reproduced bug, the owner's Mac):
- **The farm Open WebUI chats with is always polled** (`discovery.ts` `setInUse`, `index.ts` `pollInUse`). On another
  subnet a client chatted with the PRO 6000 through its remembered endpoint while its farm search never saw it: the
  pill said *No server*, no presence ping reached the farm (0 clients), and the panel did not list the laptop.
- Tests: `test:chat` 2098/0/1 (the bug reproduced, then fixed); the harness 443/444 (`c1-run-stop`, a flake: 3/3 alone);
  the release check `--endpoint-only` passed on the packed client (the farm counted it at once).
- **The freeze line:** `git diff 6843524 HEAD -- shell/src shell/renderer shell/assets shell/package.json
  shell/package-lock.json shell/electron-builder.yml` stays empty until v0.2.30's tag (the release check ran on that code).

**Farm app farm-v0.0.66** (2026-12-17 16:43, `b9b59a3`, on the owner's go of 16:42; CI green at 16:48, 10 files, a
prerelease; `farm-linux-arm64.yml` names `LlmOnLan-Farm-0.0.66-arm64.AppImage`). BASALT_SPARK_PLAN, the owner's *"I want
you to build the spark version so I can test"*:
- **Set up Basalt from the panel**, on a Blackwell farm with no Basalt: the release for this computer (the DGX Spark's
  `linux-arm64`), its Python side, a Qwen4 pack chosen for the card, each checked, `basalt doctor`, then the block
  switched off. On shared memory Basalt keeps 8 GiB more for the system; on Linux cuBLAS 13's folder goes on
  `LD_LIBRARY_PATH`.
- Farm 336 on Node 26 and on Electron's Node; the whole job run on this PC; the Python step with the Farm app's own
  Python; the packed app's refresh and window checks pass. Not run on a Spark: HUMAN_TESTS T14 part B.
- Its farm diff from farm-v0.0.65 is this feature alone (12 files). HUMAN_TESTS T14 part B, on spark-2cb5, is the first
  run on a Spark.

**Farm app farm-v0.0.70** (released 2026-12-23 11:03 on the owner's word; DEVLOG of that date): farm-v0.0.69 and the
panel's numbers on Basalt (a cached prompt token is not counted as read: a full cache hit showed 50 %, the reading
speed 326,410 tok/s) and, after *Update Basalt*, which release still serves and how the new one starts. The test build
`0.0.69+d1223a` (the same code) passed the client's release check `--hostile` as the second farm on 0.14.0 and 0.14.3.
Installed by a session the same morning on the PRO 6000 and on both Sparks (`lol-farm-app-0070`).

**Farm app farm-v0.0.69** (released 2026-12-23 09:08 on the owner's word; DEVLOG of that date): farm-v0.0.68 and the
seat gate that fetches nothing: a picture, a sound, a video or a file named by an address is refused for every engine
(400 `lol_remote_media`), and what the gate reads at once is capped (1 GiB; a new request past it is told to wait).
Installed by a session the same morning on the PRO 6000 (Basalt, Qwen4 MXFP8) and on both Sparks (`lol-farm-app-0069`;
spark-59f9 then on Basalt v0.10.0); HUMAN_TESTS T14 part E passed on the PRO 6000.

**Farm app farm-v0.0.68** (released 2026-12-22 09:51 on the owner's go after HUMAN_TESTS T14 part D; DEVLOG of that
date): the fix of review n° 41's H1 (no request ends the farm: both servers answer 500 and go on), and everything of
the farm since farm-v0.0.67: every listed model sees pictures and has its real name; the panel's speed for Basalt;
Basalt from the panel (Qwen4, Mistral 5 Nano, Muse Glimmer 1.5 with Meta's line; Serve, Download, Update Basalt);
presets on a Basalt farm; the capacity page's *At a glance*; the ComfyQ plugin, off by default (the machines and
models listed, LOL Vibe's Generate served through the farm, a machine added by its address); vLLM fetches no web
address a request names (M5); `farm.log` kept as `farm.log.1` (L10). Checked: the farm's suite 357 on Node 26 and on
Electron's Node, the Farm app 16 + 3, the packed farm's files equal `main`'s by `diff`, no config, venv or runtime
file; the client's release check (the test build 0.2.30+d1222) with those files as the second farm passed; the
request that ended released farms answered there. The owner's own test was the test build `0.0.67+n42` (T14 part D),
which lacked only the address field. **The client side of Generate came with v0.2.31** (2026-12-23; `d65b00fc`,
`6a2e1368`): v0.2.30 has none of it (field note 2026-12-22); the test build 0.2.30+d1222 had it (HUMAN_TESTS T13 part C).

**Farm app farm-v0.0.67** (built night n° 38, released 2026-12-18 by day; DEVLOG of that date):
- **llama.cpp b12774 → b13368** (v1.2.0; plans item 8, the owner's *"we should update llamacpp then"*): it serves
  Qwen4's GGUF, which b12774 refuses. Document search's vectors identical, the stop check and the engine check pass,
  the first boot unpacks it and Document search comes up, nothing kept (`nothing-kept.real.js` 39/0), the password
  check 22/0, and the default Qwen3.8's four quality runs equal b12774's (13 misses each) at 9–21 % more speed. A model
  too new for the build now gets the plain sentence for its tokenizer too, not two *failed to load model* lines.
  Qwen4 on it (RESULTS, the Farm app closed 03:31–03:48): one person 205 tok/s, the gate 28/28; Basalt stays faster.
- **`--mamba-cache-mode` leaves vLLM's command from 0.35.0** (plans item 7), by the installed version; 0.33.0's
  command and adoption are unchanged.
- **Proof with the coding agent is for the model, not its fine-tunes** (PROVEN_NAMES_PLAN, review M2): of 303 names,
  only the four fine-tunes lost it; the capacity picks unchanged.
- Farm 338 on Node 26 and on Electron's Node; the Farm app 15 + 3. **The test build `0.0.66+n38.2`** from `c6b856c`
  (`farm-app/dist/LlmOnLan-Farm-Setup-0.0.66+n38.2.exe`; n38 before it lacked the length rule of `matchModelWhole`):
  tonight's code inside, no key, config, runtime record, venv or models; Electron 45.7.0; `farm-refresh.real.js` over
  the installed farm-v0.0.65 (read only): 743 files, 18 new or changed, config, ids and venv kept; `window.real.js`:
  the welcome screen alone. **The freeze line:** `git diff c6b856c HEAD -- farm farm-app ':(exclude)*.md'` stays empty
  until the farm's tag (HUMAN_TESTS T14 part C runs on it).
- **Released 2026-12-18 10:23** on the owner's *"tag now and test via ssh"* (`6f3fe9c`, CI green 10:26, a prerelease).
  Tested the same morning on spark-2cb5 over SSH: updated from 0.0.65, Document search fetched llama.cpp b13368 and
  came up in 72 s, vectors equal to the PRO 6000's (cosine 1.0000000), a chat through its gate. Left: T14 part C on
  the PRO 6000, T14 part B (Basalt on the Spark).

**Farm app farm-v0.0.65** (2026-12-17 09:36, on the owner's *"I want you to publish the farm 65 and the client 29"*;
`npm run release:patch` in `farm-app/`, `1932002`; CI green at 09:40, 10 files as for farm-v0.0.64, a prerelease). Its
farm code is the test build 0.0.64+n36's (`git diff 8eb6133 farm-v0.0.65 -- farm farm-app`: the version only). From
session n° 36 (2026-12-16 evening; the owner's 21:27 *"fix up things with the new basalt inference engine ... a release
tomorrow morning"*):
- **Basalt always gets `--image-remote-only`.** farm-v0.0.64 let a laptop's `/v1/responses` with a file's path have
  the model quote that file of the PRO 6000 (proved 21:30 with a marker file); the live farm went back to vLLM at
  21:32. With the flag every such request is refused; pictures and documents come inline, as Open WebUI and LOL Vibe
  send them. privacy.md says so.
- **The panel's Basalt line in plain words,** with whether it reads pictures and each person's window.
- Tested on a scratch farm with Basalt at 524,288 tokens and pictures (RESULTS, n° 36), and by the client's release
  check; farm 333 on Node 26.
- **Checked before the tag:** the test build 0.0.64+n36 (Electron 45.7.0, no key, config or runtime file; the refresh
  and window checks pass), and a farm started on Basalt with the live plugins' reserve (RESULTS, n° 37). T14 was not
  run before it: the owner tests on the release.

**Farm app farm-v0.0.64** (2026-12-16, by day, on the owner's go of 16:58: *"commit tag release a new version so that I
can test basalt"*; `npm run release:patch` in `farm-app/`, `75f76e9`, tag 17:00, only that tag went). Its farm code is
the test build 0.0.63+n35.3's (`git diff 3d9350c farm-v0.0.64 -- farm farm-app`: the version only). Before the tag:
farm 333 on Node 26 and on Electron's Node, the Farm app's tests, `farm-refresh.real.js` and `window.real.js` on the
packed build. CI green at 17:05, 10 files as for farm-v0.0.63, a prerelease. T14 was not run before it: the owner
tests on the release.
- **Farm: speed, busy and waiting on the Ollama engine** (session n° 33, plans ▸ 3. Later D-F2,
  [OLLAMA_LOAD_SIGNALS_PLAN](../plans/OLLAMA_LOAD_SIGNALS_PLAN.md)). The seat gate measures what Ollama's missing
  `/metrics` would give: LOL Vibe's strip shows the speed, the connection pill the waiting count, the panel its
  Performance. In farm-v0.0.64; the client is unchanged. With it: `lol up`'s banner names 127.0.0.1 on a
  private farm (it named a LAN address). Night n° 34 fixed its speed on replies that end in a tool call (the coding
  agent's): Ollama sends the call in one event at the end, and the meter timed only the text before it (576 tok/s on
  the strip for a model at about 90).
- **Farm: a name the operator gave shows in Open WebUI's menu again** (session n° 33, [MODEL_NAMES_PLAN](../plans/MODEL_NAMES_PLAN.md),
  the owner's yes 2026-12-14): the seat gate names only the default `assistant` with the model behind it. Farm 329/0 on
  the Farm app's Node; on a scratch farm `assistant` got its model's name and *Studio Assistant* none. In
  farm-v0.0.64.
- **Farm: Qwen4 in the capacity catalog and among LOL Vibe's proven models** (night n° 34,
  [QWEN4_RECIPES_PLAN](../plans/QWEN4_RECIPES_PLAN.md) step 2). Measured on Ollama 0.40.21: the coding agent 43/45 with
  the eight skills (Qwen3.6 33/45). The capacity page's picks are unchanged on all six cards; a farm whose served model
  matches the catalog's Qwen4 (Ollama's `qwen4:35b-a3b`, or a checkpoint's name on another engine) now counts as proven
  for the LOL Vibe preset. No vLLM release serves Qwen4 yet. Farm 330/0 on both Nodes. In farm-v0.0.64.
- **Farm: Basalt as an engine, NVIDIA Blackwell only** (session n° 35, 2026-12-16; BASALT_ENGINE_PLAN phase 1, the
  owner's yes the same day).
  - `external.basalt` makes the farm start, wait for and stop Basalt in the external slot, said to run only on
    Blackwell, in the panel.
  - Its privacy conditions are tested (privacy.md); farm 333 on Node 26 and on the Farm app's Electron Node.
  - Measured on the RTX PRO 6000: RESULTS ▸ *Basalt on the RTX PRO 6000*.
  - In farm-v0.0.64 (the owner: *"In farm-v0.0.64"*). A farm serves it only once a session or a developer writes its
    `external.basalt` block (phase 2 puts that in the panel); T14 step 4.
- The review of session n° 35 ([SESSION_REVIEW_2026-12-16](../reviews/SESSION_REVIEW_2026-12-16.md)) found no high
  finding in these farm items; its M2, a community fine-tune counted as proven, is built (PROVEN_NAMES_PLAN, night n° 38, `67e63119`, released in farm-v0.0.67).

**Client v0.2.28 and Farm app farm-v0.0.63** (2026-12-10, by day, on the owner's go of 09:33; built, checked and cut by
the session, `npm run release:patch` in each, tags at 10:22 and 10:23, no local-only tag rode along). Before the tags,
on the packaged build: the release check with Open WebUI 0.14.0 and with the released 0.13.3 (farm B, the Farm app's
own files on Electron 45.7.0, read the PDF), About's click from 0.13.3 to 0.14.0 through the client's own apply step
(every message kept), the harness 441/0, the suites (DEVLOG 2026-12-10 09:49–10:20). After: the Farm app's three
builds green at 10:28 (10 files, a prerelease as every Farm app); the coding agent's runtime built and booted on Node
24.24.0 on all five platforms (`build-dsh-runtime`); the client's six jobs green at 11:03 (27 files, the same names as v0.2.27: five Open WebUI 0.14.0 engines, five coding-agent
runtimes, the four update feeds at 0.2.28; each engine installed and decoded a recording on CI, the Intel mac's with
onnxruntime 1.23.2; only Windows's was started, here, as at every release); `/releases/latest` = v0.2.28 (the
lookup About's click makes), the sidecar manifest `{"owuiVersion":"0.14.0","bundleRev":"2"}`. **No person has run
0.14.0 on a real laptop yet:** HUMAN_TESTS T12 on one laptop before a class. What they brought:
- **A LOL Vibe page's errors under the reply** ([VIBE_PAGE_ERRORS_PLAN](../plans/VIBE_PAGE_ERRORS_PLAN.md), approved
  and built by day 2026-12-08): after a reply that changed files, the page runs once, hidden, reaching nothing outside
  the project; its errors show under the reply, and **Try to fix the errors** sends them as the person's message.
  `test:chat` with its tests, the harness's `k32`, the shipped check on six pages (0 requests out). Measured: of
  the shader pages with errors, 4 of 4 ran clean after one click, 2 of 4 then showed what was asked (RESULTS).
- **The Trace box says "switched on but not running"** when the farm's SVG tracer is on but did not start (HUMAN_TESTS
  T1, 2026-12-08), not "the farm offers no SVG tracer".
- **The coding agent's `shader-art` skill** ([LOLVIBE_SKILLS_PLAN](../plans/LOLVIBE_SKILLS_PLAN.md) step 1, by day
  2026-12-08): built and measured in three rounds on the farm's Qwen3.6; kept by its rule in the third (the owner's
  go): it fires on every shader request and never on a CSS gradient, no failure comes from the skill, and the pages
  that show what was asked are 4 of 12 with it against 2 of 12 without; a shader that does not compile shows its
  error and line on the page (RESULTS ▸ *LOL Vibe's shader-art skill*).
- **A picture goes with the message in any LOL Vibe chat; Shift puts it in the project** ([DROP_TO_MESSAGE_PLAN](../plans/DROP_TO_MESSAGE_PLAN.md),
  approved and built by day 2026-12-08, HUMAN_TESTS T3): a dropped, pasted or picked picture is a chip that goes with
  the message (a plain chat's request as `image_url`, a project chat's agent as dsh's own picture blocks); Shift +
  drop, **Add to project's code** or the chip's menu save it in `refs/`; a model that does not see pictures is named
  in the notice. `test:chat`, the harness's `k24`/`k33`/`k34`; on the farm's Qwen3.6 the agent described dropped
  pictures right, 8 near-cap pictures in one session went through (7.4 MB requests).
- **The coding agent has room to write a big page anew** (the owner's report of 2026-12-09, a reproduced bug): Qwen3.6's
  step budget 8,192 → 24,576 (a 32 KB page in one `write` was cut at max-tokens 3 of 3; done 3 of 3 at 24,576; a
  three-turn thread crossed dsh's compaction and wrote again); **no meter in a project chat** (a farm change showed
  "~0 / 65.5k" there; `k35`). Test build 0.2.27+n30.2, HUMAN_TESTS T7.
- **The Preview at a screen's size** ([PREVIEW_SIZES_PLAN](../plans/PREVIEW_SIZES_PLAN.md), approved and built
  2026-12-09; `k36`) and **a switch per skill** ([SKILL_SWITCH_PLAN](../plans/SKILL_SWITCH_PLAN.md), approved and built
  the same day; `k37`). HUMAN_TESTS T9 and T10.
- **The page check's offline note** (the owner's question of 2026-12-09, a reproduced false alarm): a web font or a
  stylesheet no longer sets it, and it names where the page went (*"The check runs the page offline: what it gets from
  example.org was not loaded…"*; `k32` steps 4–5).
- **LOL Vibe, calmer, with the model's name and a live line** ([VIBE_REDESIGN_PLAN](../plans/VIBE_REDESIGN_PLAN.md),
  approved and built 2026-12-09, all four parts): a model chip naming the farm's model (`k38`); one live line under a
  reply on its way, *Reading your message*, *Thinking*, *Writing · about N a second*, the agent's tool and file,
  *Checking the page*, *Waiting for a seat*, and a dot on a working chat in the list (`k39`); the composer as one card
  (**+**, Plan first, Keep going until done, the meter as a ring, round Send and Stop), the Project panel in one line
  with **⋯** and **Files ▾** (`k40`, and the harness restated for the card). HUMAN_TESTS T11. **The Farm app's half:**
  the seat gate adds `name` to `/v1/models`, so Open WebUI's own picker names the model; in farm-v0.0.63 (`f12b268e`; farm test *the model list names each
  model*; a scratch farm checked).
- **A quit keeps the LOL Vibe reply on its way** (archive A5, a reproduced bug, 2026-12-10): a quit in a reply's first
  second kept nothing; now main asks the chat to save before it exits. The release check's A5 quit 0.3 s into a reply:
  0 kept before, all of it after (the save heard on the page's console; a first version never ran in the app: the
  Computer's hook replaced the chat's). **The release scripts refuse a tag origin lacks** (review n° 30's L3).
- **The Computer asks once more for a p5 sketch that loops** (review n° 30's M2, the owner's yes of 2026-12-08), and
  **the sandbox's first rebuild after a loop is tried once more** instead of leaving *"could not start"* (the rebuild
  race): `k8-gen-a-sketch-that-loops-…`, unit tests.
- **Web search off when the SearXNG hook did not load** (review n° 30's M3, 2026-12-10): a `sxng_cache_*` file in
  `farm/.searxng/tmp` at its start stops it with a line saying so. Farm test; farm-v0.0.63.
- **Open WebUI 0.14.0** for new installs and for a laptop whose person clicks *Check for chat-engine update* (the
  owner, 2026-12-10; [OWUI_0140_2026-12-08](../research/OWUI_0140_2026-12-08.md) ▸ *The run*): it starts on Windows, a
  0.13.3 folder upgrades with every chat, branch and file kept, the tool servers, web search, the reader and document
  search work, with no LOL code change. **One way:** 0.13.3 cannot open a folder 0.14.0 migrated; installed laptops keep
  0.13.3 until the click, so a class may run both (each checked by the release check). **The chat-engine update offers
  only a newer Open WebUI**, or the same one rebuilt with a higher `BUNDLE_REV`, never an older one (checked again where
  the download starts).
- **Electron 45.6.1 → 45.7.0** in both apps (Chromium backports; Node stays 24.23.0; sealed tokens read both ways) and
  **the coding agent's Node 24.23.0 → 24.24.0** (a security release).

**Client v0.2.27 and Farm app farm-v0.0.62** (2026-12-08, by day, on the owner's go of 09:46; the session ran both
`npm run release:patch`, tags at 09:48, no local-only tag rode along): the Farm app's three builds green at 09:52 (10
files, a prerelease as every Farm app); the client's six jobs green at 10:22, 27 files as v0.2.26, `/releases/latest` =
v0.2.27, the four update feeds at 0.2.27, the sidecar manifest unchanged (Open WebUI 0.13.3, bundle rev 2).
farm-v0.0.62 installed on the PRO 6000 by the owner (the farm stopped by `lol down` at 09:58, up at 10:00), checked by
the session at 10:06–10:08: 0.0.62, healthy, vLLM Qwen3.6 NVFP4, 65,536, 48 seats verified, no password, the same four
plugins; a chat "Blue" in 383 ms; a scanned page read right in 4.9 s. What they brought:
- **client v0.2.27:** a p5 sketch an Instruction writes gets one second try when it fails on its own code
  ([SKETCH_RETRY_PLAN](../plans/SKETCH_RETRY_PLAN.md), the owner's "error once"): Creative coding's sketch ran 89 of
  90 times with it on Qwen3.6, 84 of 90 before, the median run 4 s both (DEVLOG 2026-12-07 by day). `test:chat` 2043,
  the harness 431; the packaged client's release check passed (13:22–13:25). And `owui.log` keeps no request line
  after a start again (review n° 30, H2: Open WebUI's coloured `INFO` slipped past the filter; v0.2.26 and before keep
  them); the packaged client's release check passed again with it (2026-12-08 03:15–03:18).
- **Farm app farm-v0.0.62** (review n° 30, 2026-12-08, `farm/` and `farm-app/`): a process number from the farm's runtime
  record is stopped only while its program was started from the farm's folder (`lol down`, `lol up`'s clean-up of a
  dead run, the Farm app's reap at launch). Windows runs no quit handler at a restart or a logout, so after one the
  record's numbers belonged to other programs and the next launch tree-killed them (H1, proved on a dummy program).
  The storage move now recognises the farm's own Ollama on Windows (a `cmd.exe` wrapper; M1). Checked: the farm suite
  323 on both Nodes, the Farm app 18, `nothing-kept.real.js` 40/40 with a real stop, and the release check with the
  packed farm as farm B (DEVLOG 2026-12-08).

**Farm app farm-v0.0.61** (2026-12-07, tag at 11:21, its three builds green at 11:25, a prerelease of 10 files; the client
stays v0.2.26: only a test file changed under `shell/`; installed on the PRO 6000 by the owner at 11:35, checked by
the session, SearXNG's old cache files deleted): no search stays on the farm. SearXNG's caches, where DuckDuckGo's web engine
  kept `nextpage_url|<the query>|<page>` for 2 hours in `%TEMP%`, are in memory (`src/pysvc/searxng_hook`), and its
  temp folder is the farm's own; the log drops SearXNG's *HTTP Request failed: GET <url>* line, which carried the
  query. Both found by `nothing-kept.real.js`'s new K12 searches; 38 of 38 twice, the farm suite 322 (DEVLOG
  2026-12-07 by day). Every Farm app has both leaks, farm-v0.0.60 included: SearXNG's pin (`0f9e30e`) is the same since it came to the farm (2026-07-02, farm-v0.0.1); the cache one where DuckDuckGo's web engine is on, as it is in every settings version.
- Tests in it: the K12 searches, a kept scenario for SKETCH_RETRY_PLAN's measure (`r1-creative-coding-first-runs-…`).

**Client v0.2.26 and Farm app farm-v0.0.60** (2026-12-07, by day, on the owner's go of 09:25, "We can install and
test new versions now"; the owner ran both `npm run release:patch`, tags at 10:27): the Farm app's three builds green
by 10:31; the client's six jobs green at 11:03, 27 files as v0.2.25, `/releases/latest` = v0.2.26, the four update
feeds at 0.2.26, the sidecar manifest unchanged (Open WebUI 0.13.3, bundle rev 2). What they brought:
- **client v0.2.26:** three fixes, each with its test: a paste longer than the context on vLLM shows the engine's
  sentence, not LiteLLM's dump; a farm clicked before Open WebUI's first start no longer starts it with no data folder;
  Open WebUI no longer imports Python modules from beside the client's working folder (night n° 27). The packaged
  client's release check passed (n° 27, n° 28, and n° 29 with A28, I1, I2, I4, I5, the coding agent's fence, a farm's
  password with D4, a relaunch with B2, and A5's quit, kill and temporary chat). What a person runs: HUMAN_TESTS T5.
- **Farm app farm-v0.0.60** (`farm/` only; `farm-app/` changed in its tests): a farm with a password answers 401 itself
  on every route but liveness and preflight (the owner's yes 2026-12-05); three panel texts (*1 people*, the quality
  range); `lol <command> --help` runs nothing (n° 28); document search's per-text lines kept out of `farm.log` again
  (llama.cpp b12774 renamed one; `log.childPrefix` joins a stream's lines, n° 29). Its pre-tag check passed (n° 29:
  the release check with the Farm app's packed farm as farm B, `window.real.js`, `farm-refresh.real.js`). Installed
  on the PRO 6000 by the session at 10:34–10:37 (the owner's "it is free"): the same engine, model, seats, plugins and
  configuration, a chat and a scanned page checked.

**Client v0.2.25 and Farm app farm-v0.0.59** (2026-12-04, by day, cut by the session on the owner's go of 16:57,
"push new releases for farm and client"; tags 17:02 and 17:08; the Farm app's three builds green by 17:14, a
prerelease of 10 files; the client's six jobs green by 17:40, 27 files as v0.2.24, `/releases/latest` = v0.2.25,
the four update feeds at 0.2.25, the sidecar manifest unchanged (Open WebUI 0.13.3, bundle rev 2: an update downloads
no Open WebUI); Electron 45.6.1 in both Windows builds' logs): everything below, which was on `main`, plus the
Ollama swap's move-aside (the owner's yes of 16:57: a broken `manifests-v2` entry of the farm's own models folder moved
to `<folder>-aside` before the check, OLLAMA_UPDATE_PLAN ▸ *Built*). J24 passed on the PRO 6000 the same evening (the owner's install at about 17:36, the session's checks:
the archived HUMAN_TESTS ▸ J24); the client runs on the owner's laptop. What a person runs: [HUMAN_TESTS](../HUMAN_TESTS.md) T1–T4.

**Was on `main` until then (2026-12-02, by day):** the SVG tracer and the Computer's Trace box
([SVG_TRACE_PLAN](../plans/SVG_TRACE_PLAN.md) steps 1–4, approved 15:59; HUMAN_TESTS A36). Farm and client together:
the farm ships the plugin (off by default), the client the box; either alone changes nothing a person sees. Since
night n° 25 (2026-12-03) also: the review's fixes ([SESSION_REVIEW_2026-12-03](../reviews/SESSION_REVIEW_2026-12-03.md):
the tracer's gate survives a bad request and a hang-up, the Trace box's port colours, `FARM_PORTS` 8895, the panel's
sentences, the queue's place), the Computer's Stop within 100 ms ([COMPUTER_STOP_PLAN](../plans/COMPUTER_STOP_PLAN.md)),
and the tests on the apps' Electron Node (tests only). By day on 2026-12-03 (the owner's yes): the LAN share no longer
serves a project's `refs/` (review M2; client); `privacy.md`'s three lines (M3; no code); Electron 45.5.0 → 45.6.0 in
both apps, python-build-standalone 20261201 (the Farm app) and the coding agent's Node 24.23.0; the tracer's switch
kept on for the restart that makes its room, and its download's *still receiving* (the owner's A36 run; farm); a
project chat's paste taking a picture inside HTML and keeping the text beside it (the owner's A37 run; client). Night
n° 26 (2026-12-04, farm): the panel's presets no longer say an Ollama model reads pictures when it does not, three
model notes corrected (and a saved list's built-ins take this version's), and the tracer's row says what it needs
before Enable (review 2026-12-03 pass 3, L12–L14); the Farm app's 5-minute error screen and top bar say *Restart*
(pressing them starts a still-running farm over); and about 110 in-app sentences of the client, the panel and the
Farm app corrected to the code (DEVLOG 2026-12-04); a model's Home command can no longer open, set or stop the tilt
of a cover that does not say it is a blind (a garage door; client). The tracer ran whole on the PRO 6000 on 2026-12-03 (10:28–10:31,
from a trial root, the Farm app closed; DEVLOG): what is left is the owner's HUMAN_TESTS A36 and A37. By day
on 2026-12-04 (the owner's yes, 14:10): Electron 45.6.1 in both apps (a security patch); the Farm app's Ollama pin
v0.40.16 → v0.40.21 (the trial: RESULTS ▸ *The Ollama trial*), and an installed farm's Ollama swapped for the pin after
an app update ([OLLAMA_UPDATE_PLAN](../plans/OLLAMA_UPDATE_PLAN.md); the PRO 6000's is 0.33.0): HUMAN_TESTS J24.

**Deployed (owner, 2026-11-16 morning):** farm-v0.0.54 on the PRO 6000 (vLLM, Qwen3.6; it reads 0.0.54 at 10:31) and on
one of the two Sparks; client v0.2.18 on the PRO 6000 and a Windows laptop. The owner: "everything looks good". The
second Spark is not updated yet.

**The class of 2026-11-17 failed on Open WebUI** (FIELD_NOTES): farm switches killed its first start and broke its
database (*keeps exiting (code 1)*). **The fix is released in client v0.2.19** (2026-11-18, CI green on all 5 builds, 28 files, the update feeds at 0.2.19; [OWUI_START_PLAN](../plans/OWUI_START_PLAN.md),
DEVLOG 2026-11-17), with a **Repair Open WebUI's database** button for the laptops the class broke
([OWUI_REPAIR_PLAN](../plans/OWUI_REPAIR_PLAN.md), approved 2026-11-18). (Test A28 is in the archived list; on a Mac it is still to run, HUMAN_TESTS ▸ Later.) On v0.2.18
and before, those laptops need the manual repair (the archived A28's last lines).

**Client v0.2.20** (2026-11-23, by day, on the owner's go after G14's re-check on `0.2.19+n14`: tag 17:41 from
`5cf6743`'s `shell/`, CI green on all 5 builds at 18:19, 27 files as v0.2.19, the four update feeds at 0.2.20, the
sidecar manifest unchanged, Open WebUI 0.13.3 bundle rev 2, so an update downloads no Open WebUI): LOL Vibe's page
beside its code and the pop-out window (VIBE_PAGE_PLAN, HUMAN_TESTS A29); *Plan first* beside the message box, one per
chat, its *Go ahead* and *Change the plan* shown without a hover on the newest plan (G14); an attached document read
once per chat (`RAG_SYSTEM_CONTEXT`, J16 step 6); a Computer run no longer stands still up to a minute after a person
answers a Dialog, a Confirm or a Timer (the run loop's lost wake-up); a project's page keeps its saved data across a
restart (the Preview's port); the coding agent's session logs kept 30 days; dsh's own plan mode off; a chat tied to a
project says the coding agent answers it (not *press Project*); a coding-agent turn that did nothing, or only read,
says so (it said the Changes tab showed what it did).

**Client v0.2.21 and Farm app farm-v0.0.55** (2026-11-25, by day, on the owner's go of 08:51, *"cut a release for
testing"*: the owner tests on the released installers, HUMAN_TESTS J16's 10-minute check, J17, J19, J16 steps 1 and 6,
G14 steps 6 and 7, A30; the same code as the local builds `0.2.20+n16` and `0.0.54+n16`, since them only tests and one
comment in `install.sh`; tags 09:00, CI green: the client's six jobs by 09:35, 27 files, `/releases/latest` = v0.2.21;
the Farm app's three by 09:04, a prerelease; DEVLOG 09:36). **Client:** a new chat opened from a project's chat stays in that project, and *Plan first*
is offered in a chat with no project too, asking for one (PLAN_FIRST_NEW_CHAT, G14 steps 6 and 7); Electron 45.5.0 (42
is past its end of life; the full harness 424/424 on both; macOS 13 Ventura and later, the owner: no Macs on Monterey,
A30); Open WebUI unchanged (0.13.3, bundle rev 2), so an update downloads no Open WebUI. **Farm:** Qwen3.8 drafting ahead and keeping its state in 16 bits (J19); 128k of
context per person by default, Automatic 24 on the PRO 6000 (J16); a saved vLLM list running its built-ins with the
current flags; the panel's seat text; a finished job's bar that leaves the panel's top after 5 minutes (a failed one
stays); every vLLM root but production's builds FlashInfer's kernels in its own folder (`serve.sh`); a vLLM start's
bar says the farm stops a stuck one by itself, and its kernel phase says *several minutes the first time with a model, or
after vLLM is installed or updated*, as *Use this* does (FARM_START step 2, review 2026-11-24 M1); Qwen3.8's note says
what passed everyone deep (32 at 32k, 21 at 64k, 11 at 128k; review L5); a model folder filled by hand with a stale
download temp file no longer reads *partly downloaded* (`status.sh`, review M2, low: the panel's Download already
cleaned it); Install and Update vLLM put in FlashInfer's precompiled kernels on a 12.x card, a first start ~3½ minutes
shorter (FARM_START step 3); the built-ins read their weights with `prefetch`, ~16 s off a cold start (step 4); vLLM's
start begins before LiteLLM and the other plugins, ~10 s sooner (step 1). **Open WebUI stays at 0.13.3:** 0.13.4 would drop the Blender tools
([BLENDER_TOOLS_ENV_PLAN](../plans/BLENDER_TOOLS_ENV_PLAN.md), approved by the owner 2026-11-26, not built yet).

**Farm app farm-v0.0.58** (2026-12-01, by day, cut by the session on the owner's go of 13:25: "pushed the fix, pull and
adjust to cut a new release for testing"; DECISIONS). One fix, `ec4027b`, found and checked on spark-59f9 by the owner's
Claude there: **vLLM starts on a DGX Spark again.** vLLM wants `--gpu-memory-utilization` (0.92 by default) of the
memory free before it starts, and on unified memory CUDA's free memory leaves out Linux's page cache, so on farm-v0.0.57
every switch to vLLM failed with *Engine core initialization failed* unless the box had just booted. The farm passes
`0.01` on unified memory beside its pool in bytes (`vllm.js` `UNIFIED_UTIL`); a discrete GPU's command line is
unchanged, so a vLLM still running when the farm starts is kept, not restarted (an install that closes the Farm app
stops vLLM like any quit, `farm-app/src/main/index.ts:308`; corrected night n° 24); the panel names that cause in plain
words. Started on the PRO 6000 by night n° 24 (03:22): vLLM's command line has no `--gpu-memory-utilization`.
HUMAN_TESTS **L5** first, on spark-59f9. Farm suite 308/308 on Windows; on the Spark 301 with the same 3
platform-only failures before and after the fix (DEVLOG 2026-12-01 12:20). Released: run 46646766696 green, 10 files,
the three feeds at 0.0.58 (DEVLOG 2026-12-01 13:28).

**Client v0.2.23 and Farm app farm-v0.0.57** (2026-12-01, by day, cut by the session on the owner's go of 10:13: "go,
cut the release"; DECISIONS). Night n° 23's work ([summary](../sessions/2026-12-01-n23.md); its local builds
`0.2.22+n23`, 03:34, `a5acd60`, and `0.0.56+n23`, 03:44, `aa55d8b`, the same code):
- **Farm app:** llama.cpp b12774 (Document search too: every GPU farm downloads it once), LiteLLM 1.108.19, Document
  search's first install as a job (review L5), the Classify cap advertised (L14). HUMAN_TESTS **J23** first, outside a
  lesson. The Spark's `llamacpp-b12774` binary failed its first CI build (`nvml.h`), fixed by day (`b22081e`) and
  published before the Farm app's tag.
- **Client:**
  - the Blender hint (Blender Lab's page), one Preview and LAN-share call at a time (L7), the Classify cap (L14);
  - **a picture pasted in a project chat reaches the coding agent** (PICTURE_TO_PAGE; its `privacy.md` line is in, the
    owner's yes 2026-12-01);
  - **Annotate on the Preview** (VIBE_ANNOTATE; its line is in).
  - HUMAN_TESTS **A33**, **A34**, each run once by the session on the packaged build and, for the model's work, on
    Qwen3.6 through a scratch farm.
- **Tested:**
  - farm 308/308, the lifecycle suite 184/184, the Farm app 13 + 3;
  - `test:chat` 2029 + lint, `test:unit` 36;
  - the harness 429 passed, 1 failed in its full run (`h0-no-real-lol`, its pinned preload shape lacked `capture`:
    updated, passed alone); by day, 415 + the 15 project scenarios re-run under the default `TMP` (DEVLOG 2026-12-01);
  - the rehearsal clean.

**Client v0.2.22 and Farm app farm-v0.0.56** (2026-11-30, by day, cut by the session on the owner's go of 12:32: "you
can run most of the tests by yourself … If everything is ok we shall cut a release"; DECISIONS).
- **What they bring:** nights n° 17 to 20 below.
  - The client closes review H1: Open WebUI answers only its own page. It also brings the Computer's dots beside
    their fields, and the Blender tools on Blender Lab's MCP extension through Open WebUI's env.
  - The farm brings Classify answered by its vLLM, a plugin's first install on the panel's bar, and the panel's port
    held before WSL starts.
  - Plus, by day: the bar's time left no longer climbs to *about 15341071h* while Hugging Face writes a model late
    (`e40f1ec`).
- **Tested by the session before the tags** (HUMAN_TESTS A32, A31 and J22, *Run 2026-11-30*):
  - the client built from `main`, on a fresh profile and a scratch farm: first start, an Open WebUI chat streaming in
    the real webview, the dots by real drags, and the Blender tools set up from the packaged app with a call landing
    in a scratch Blender 5.1.2;
  - J22 in the panel on a scratch copy of the farm, before and after the fix;
  - farm 307/307, client 2010 + lint, the Farm app 13 + 3.
  - Not run: the installers over the n18 builds, the live PRO 6000 (it was off), the vision step, and whether the
    dots read clearly to a person.
- **Released:**
  - tags 13:31 (`e7c611d`, `c0480cb`);
  - CI green by 14:07: the client's six jobs, the Farm app's four;
  - v0.2.22 has 27 files, `/releases/latest` is v0.2.22, and `latest.yml` reads 0.2.22;
  - Open WebUI 0.13.3, bundle rev 2, unchanged, so an update downloads no Open WebUI;
  - farm-v0.0.56 is a prerelease, as every Farm app release; `farm.yml` reads 0.0.56.
- **Next:** the PRO 6000's Farm app updated at a quiet moment, then HUMAN_TESTS J21 step 2 on its vLLM.

**Released in them, night n° 20 (2026-11-29, the review; the local client build `0.2.21+n20`, 03:29, `1a1713b`; the
Farm app's stays `0.0.55+n19`):** [SESSION_REVIEW_2026-11-29](../reviews/SESSION_REVIEW_2026-11-29.md).
- **Client:** Open WebUI answers only its own page (`CORS_ALLOW_ORIGIN`, H1: a page of another origin could act as its
  admin, in every released client); a Stop pressed while the coding agent starts stops it (M1), and a Send right after
  it runs on one runtime (M2); Classify's help in its box's order and the weak-model advice naming Gemma 4 26B.
- Only docs and tests changed after these builds.

**Before that, night n° 19 (2026-11-28; the local builds `0.0.55+n19` and `0.2.21+n19`):** the three
fixes the owner held the releases for (2026-11-27 14:23).
- **Farm:** a plugin's first install runs as a panel job, with each step, pip's bytes and the weights a service
  downloads at its first start (PLUGIN_PROGRESS_PLAN, J22). Classify counts as installed only with Laya's weights.
- **Client:**
  - the Computer's input dots beside the rows they fill, named, a wired field read-only and naming its source, the
    names on hover (COMPUTER_DOTS_PLAN, A32);
  - the Blender tools on Blender Lab's MCP server, shipped as a wheel, its screenshot tools on with `privacy.md`'s
    line, its background-Blender tools hidden, and *Test connection* naming what answers (BLENDER_LAB_MCP_PLAN, A31).

**Before that, night n° 18 (2026-11-27; the local builds `0.0.55+n18` and `0.2.21+n18`):**
- **Farm:**
  - `lol up` holds its panel's port before its first WSL call (WSL_PORTS_PLAN, J20);
  - the Classify service answered by the farm's own vLLM when it serves Qwen3.6 or Qwen3.8, else Laya
    (CLASSIFY_VLLM_PLAN, J21);
  - the llama.cpp sizing counts a draft head's memory when MTP is on (0.4 GB + 0.32 GB a slot + 0.08 GB per 16k);
  - Ternary Bonsai 2.5 27B in the llama.cpp library, not the default until K18.
- **Client:**
  - the Blender tools through Open WebUI's env, `TOOL_SERVER_CONNECTIONS` (BLENDER_TOOLS_ENV steps 1–3, A31);
  - the Classify box naming who answered;
  - the boot's crash recovery leaving a first message sent before its scan alone.
- **Open WebUI stays 0.13.3:** 0.13.5 does not start on Windows (`research/OWUI_0135_2026-11-27.md`).

**Before that, night n° 17 (2026-11-26):** **Farm app:** Electron 45.5.0 (it runs the farm on Node
24.22); after an app update the bundled Python swapped for pbs 20261124's build of the same CPython (RUNTIME_UPDATE_PLAN:
expat 2.11.0 on Linux farms; the PRO 6000's 3.12.14 is left alone and `farm.log` says so); HUMAN_TESTS J20 on the local
build `0.0.55+n17`. **Farm** (in that build's farm copy): Qwen3.8's measured labels at 64k and 128k follow its drafting
(≥ 21, ≥ 11; review 2026-11-24 L7); an Ollama model's vision from Ollama's own `/api/show` (D-F4: `gemma3` and its
kind no longer refused pictures by LOL Vibe and the Computer). **Client:** the kept tokens (the Home Assistant link, the
IDE's git tokens) on `safeStorage`'s async API, which Electron 46 keeps (A30 step 4); Preferences' *Bring over 1
remaining chat first* (D-U2).

The full plan is built, released and in multi-user testing. Where to look: the map of the docs,
[docs/README.md](../../docs/README.md); the dated build log with how each piece was tested, [docs/DEVLOG.md](../../docs/DEVLOG.md);
what a person must still check, [docs/HUMAN_TESTS.md](../../docs/HUMAN_TESTS.md) (at most five open tests since 2026-12-04;
the old list, its Part 4 of what was verified on real machines included, in `docs/archive/HUMAN_TESTS_2026-12-04.md`); the next work in
order, [docs/plans/README.md](../../docs/plans/README.md) (the open plans are listed there); the version‑specific integration facts, [docs/INTEGRATION_BRIEF.md](../../docs/INTEGRATION_BRIEF.md) (a dated
snapshot of 2026-06-29 on 0.10.1, with each pin bump's notes and what to check again at the next). The last full
consistency pass (code ↔ in‑app text ↔ these docs) is `docs/reviews/DOCS_REVIEW_2026-09-27_{FARM,SHELL,COMPUTER}.md`;
the review of 2026-11-05 (code, docs, plans, tests) is [docs/reviews/PROJECT_REVIEW_2026-11-05.md](../../docs/reviews/PROJECT_REVIEW_2026-11-05.md),
and its next work goes to docs/plans/README.md. Snapshot:


**Verified on the live stack (single box, 2026-06-30):** a **full chat through the OWUI UI** (Playwright →
streamed gemma4 reply); **document‑locality** (a doc embedded into the local Chroma with **zero
`/v1/embeddings`** to the farm; since document search, 2026-10-08, this holds only for a data folder still on MiniLM:
with the farm's document search the farm computes the vectors and the laptop keeps them); **load‑balancing + transparent failover** across two Ollama hosts
(killing one → 10/10 completions still succeed, after tuning the router).

**Still needs a person** (devices, other machines, a class, reboots): [docs/HUMAN_TESTS.md](../../docs/HUMAN_TESTS.md),
at most five open tests (the owner, 2026-12-04); the sessions automate the rest
([TEST_AUTOMATION_PLAN](../plans/TEST_AUTOMATION_PLAN.md)). The list of 2026-10-09 to 2026-12-04 is archived in
`docs/archive/HUMAN_TESTS_2026-12-04.md`, and the lists before it in `docs/archive/testing/`.
