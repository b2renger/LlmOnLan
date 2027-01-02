# The owner's standing decisions

Read first by every session ([CLAUDE.md](../../CLAUDE.md) ▸ *Sessions*). A decision here stands until the owner changes
it, and **a question it answers is never asked again**, in a summary, a plan or a test. Newest first. Each line: the
date, the decision in the owner's words where there are some, and where it was said.

**How this file grows:** the questions are asked in the chat at a session's end (at most five, each with the default the
next session takes without an answer). The owner answers in the chat. The next session copies each answer here, with
its date, before anything else, and commits it. An unanswered question's default is taken, and written here as
*default taken, <date>*, so the owner can overturn it.

## How the sessions work

- **2027-01-02, the chat (15:19), by day; recorded at 15:21.** Three projects to study, *"Use an agent for each one and write a report on how this could be integrated into our multiple workflows"*:
  - [warpgrid](https://github.com/cglab-public/warpgrid), *"maybe as an alternative to vllm for serving mutliple people without the basalt blackwell lock"*;
  - [agenfk](https://github.com/cglab-public/agenfk), *"we could use some of their ideas and code to improve our lol vibe agent and our coding across all lol"*;
  - [code-driven-h3](https://github.com/xxheyu/code-driven-h3), *"for lol motion with a job booked via comfyQ"*.
  A study and a report: nothing is built, installed or downloaded from them before their yes.
- **Closed at noon, 2027-01-02, with no answer: each took its default** (asked in the chat between 23:31 and 01:40, no answer at 02:02). The last message of session 53 asked for (4) and (5) before 10:00, the last merge, and for (1) to (3) before the freeze at 12:00; then each takes the default written here, and the owner can overturn it.
  - (1) The privacy page, pictures on a farm that runs Strata: the question comes back with one sentence once Glimmer's disk is read. *Default taken, 2027-01-02 (12:00), no answer:* the page keeps its stricter words.
  - (2) One more sentence after LOL Chat's notes (what LOL Vibe's agent read there stays in its own record of the project, on the computer, 30 days at most, or until the switch is off). *Default taken, 2027-01-02 (12:00), no answer:* only the general line on the agent's record.
  - (3) One line in `CLAUDE.md` on the door to LOL Chat's notes, opened by their word of 2027-01-01 21:41. *Default taken, 2027-01-02 (12:00), no answer:* the file stays as it is.
  - (4) Printed tags and a picture to follow: the sentence of `privacy.md` (corrected in the chat on 2027-01-02, after a second reading), and OpenCV's file published as `senses-2`. *Default taken, 2027-01-02 (10:00), no answer:* both jobs stay out of the release; the branch `teach-tags-shown` waits for their word, and nothing is published.
  - (5) The small farm, asked at the end of session 53: on a farm that gives 8,192 tokens to each person, LOL Chat refuses the first message, and at 16,384 it stops after seven to nine answers (Open WebUI sends the description of its 32 tools each time; v0.2.38 does it too). The correction is two of Open WebUI's own env settings, only under 24,576 tokens, on the branch `small-farm-tools`. `ENABLE_TOOL_SEARCH` waits for the owner in [the plans](../plans/README.md), so it does not join without their word. With a yes it joins alone: it is in the client. Today it helps only farms whose context was set by hand. **The farm's automatic context** (branch `auto-context`, a reproduced fault: with Ollama 0.40.21 it always takes the model's maximum for Gemma 4, the model a new farm is offered first) is not in this release: once right, a 6 GB card, or a 12 GB one with Gemma 4 12B, falls near 16,384 tokens a person, where LOL Chat stops without this correction. So the client goes first, the farm after. *Default taken, 2027-01-02 (10:00), no answer:* not in this release; the branch waits for their word.
- **2027-01-02, the chat (00:22), by night; recorded at 00:22.** On the VS Code extension's report (*a-vs-code-extension-of-ours*): *"For now we wait on the vscode extension"*. So nothing of [VSCODE_EXTENSION_PLAN](../plans/VSCODE_EXTENSION_PLAN.md) is built or downloaded, and its question is not asked again until they speak of it.
- **2027-01-01, the chat (22:58), by day; recorded at 23:07.** Two pages answered.
  - (1) Teaching your own object (*teach-your-object-and-follow-it*, its four questions): *"yes to all"*. Read as a yes to what each question recommends, and told so in the chat. So, in [TEACH_A_MODEL_PLAN](../plans/TEACH_A_MODEL_PLAN.md): **steps 0 to 2** (the drawn films, printed tags, your poster), with OpenCV downloaded for our tests (11 MB), **then the measure of step 3** (teaching by example) with Google's small comparer (4 MB). **People are not taught by name.** **Step 4**, the 3D file, after the posters, in a scratch folder on the PRO 6000. **A class's pictures on the farm:** decided after step 4's result, not before.
  - Not covered by it: publishing those files for people to download, and the sentences for `privacy.md`. Both are asked before a step ships.
  - (2) Cline in VS Code: *"Should we write our own vscode extension ? from what we have in lol vibe"*. A question: answered in the chat, then in a plan. Nothing is built before their yes. **Then at 23:09:** *"I want an agent and a report on the vscode extension. We should reuse what we have and what works. I want it to feel like claude code extension."* So the plan is for **LOL Vibe's own agent inside VS Code, with a panel that feels like Claude Code's**, made from the code we have; its look stays LlmOnLan's.
- **2027-01-01, the chat (21:59), by day; recorded at 21:59.** *"Yes to all your questions, You do not need to publish to early, put as many things (tested) in the release as you can, you do not have a specific time to release it. We have credits and time but it should be before sunday"*, and two pages answered. So:
  - (1) **One larger release, before Sunday 3 January,** of the client and of the farm, with everything that is built **and tested** by then. Nothing has to go out tonight. It replaces *v0.2.39 tonight if its checks pass*: the go for the release stands, every check first, on the very commit that goes out.
  - (2) **Farm v0.0.75** goes out with its two changes to `privacy.md`: *"Strata's programs from GitHub (its own, and one engine for each model) and the models the operator picks from Hugging Face"*, and *"With Mistral 5 Nano and Muse Glimmer nothing made from a picture is kept."* (the second only if the run on the card confirms it).
  - (3) **p5 inside a LOL Vibe project, and its page looked at:** [VIBE_P5_PLAN](../plans/VIBE_P5_PLAN.md) is approved, both steps.
  - (4) **Two sentences for `privacy.md`,** word for word. LOL Chat's notes: *"When you switch on LOL Chat's notes and workspace in Documents, the agent of LOL Vibe or LOL Computer can read them. What it reads goes to the farm's model. It changes nothing in them."* They were told that the tool that reads a whole note can also write, and that our code only ever asks it to read. A folder used by a graph: *"When a box of LOL Computer looks in your folder, its answer can say what your documents say. Whoever can run that graph can get that answer: a person who opens its page on your network, a chat, or a program you connected. A web host you listed on the box can get it too."*
  - (5) **Inkling-2-Mini is downloaded on this computer** (12 to 16 GB) and tried in Strata with Blender and the other creative programs, once the card is free.
  - (6) The tables of a PDF, *"Not tried yet: a question asked in LOL Chat itself, and a PDF made with a layout program"*: *"we need to try it"*.
  - (7) Muse Glimmer's forms, *"We stay on 0.10 until their next version is measured with a class of 32"*: *"We should measure as soon as possible"*.
  - (8) *"If you want to test nano, you can easily switch a model during the night on one of the spark."* So **at night, on one Spark at a time, a session may switch the model it serves, and puts it back.** It eases the rule of 17:16 (*nothing stops, restarts or updates the farm of a Spark before 4 January*) for that only: no update of the farm, no change of its key, no restart of the computer.
- **2027-01-01, the chat (21:41), by day; recorded at 21:43.** Five pages of the evening, answered in one message.
  - (1) *Leave room for other programs*, in Strata's section of the farm's panel: *"Yes definitely we want this asap"*. So it is built for farm v0.0.75.
  - (2) The folder of documents, its question 1: *"yes C I revise my first judgement"*. So **LOL Vibe and LOL Computer may read the notes and the workspace of LOL Chat through the door that Open WebUI keeps for other programs (`/api/v1/mcp`)**, behind a switch in *Documents*, **off at first**, with the tools that only read and no other. (Corrected at 21:57: this line first said *read-only door*. The door has 49 tools and some write; the page the owner read says so. It is our list that lets only reading through.) It revises the decision of 2026-11-05 (*"not even by a new REST call"*) **for this one door**; the rest of that decision stands.
  - (3) Its question 2: *"ok for the privacy page"*. So both sentences of that page go in: the folder's, in the fuller form told in the chat at 21:27 (*the names of the files and of the folders inside yours*), and the one on the project's path. Step 1 may be released.
  - (4) The vision graphs: *"What about yolo libre 2026 ? What about teaching it to recognize a specific object and track it's position ? Can we also borrow things from openCV ? => we will get to the tests with real camera later."* Questions, answered in the chat and in a plan. **No test with a real camera is asked of them for now.**
  - (5) A paid service behind an exported app: *"I agree it stays out"*.
  - (6) Cline: *"We need to improve that, and we need to document how to use cline in vscode with our farm, this needs to go in the documentation of the farm and of the client."* So: a page for it in **both** documentations, and the two weak points the page named are worked on (LOL Vibe on Qwen4; what Cline does on a full farm).
- **2027-01-01, the chat (19:38), by day; recorded at 19:39.** *"For now comfyQ has the graphic card for now. but you can test the sparks and the AN-VR-05 with minimal footprint on this machine."* So: nothing of ours on this computer's card until ComfyQ is off it, **one heavier program of ours at a time here**, and the tests go over the network, to the two Sparks and to AN-VR-05.
- **2027-01-01, the chat (19:23), by day; recorded at 19:25.** *"I have a farm running on a 4080 AN-VR-05 it runs strata a qwen4, right now its doing a movie, but after it's finished you can do tests, it is reachable in parsec and available on the network."* So: **Strata is measured on that real card, as its farm is set, once the film is finished**, by ordinary requests from the network; its settings, its panel and its desktop are the owner's. What they say of its feel and its speed still comes first ([STRATA_ENGINE_PLAN](../plans/STRATA_ENGINE_PLAN.md)).
- **2027-01-01, the chat (19:03), by day; recorded at 19:04.** *"in strata we should be also able to serve mistral nano and muse glimmer"*. So steps 2 and 3 of [STARTING_PRESETS_PLAN](../plans/STARTING_PRESETS_PLAN.md) come up: **the operator chooses Qwen4, Nano or Glimmer in Strata, from the panel**, in farm v0.0.75. Strata runs both on Windows with an NVIDIA card, pictures included (its own page, v0.2.48, read the same hour). Each is measured here before its button is offered, and each licence is shown before the download, as the plan says.
- **2027-01-01, the chat (18:53), by day; recorded at 18:54.** Two rows of [WeKnora's page](../reports/2027-01-01-1831-weknora-tencent-what-it-is-and-what-we-take.html), answered:
  - (1) *Search, then read what is around the passage found; a folder of documents in LOL Vibe or LOL Computer:* *"yes for the plan and the implementation, it should be able to explore notes or workspace in owui"*. So: the plan is written, then built, with no second yes for the folder part. **Open WebUI's notes and workspace:** in LOL Chat, Open WebUI 0.14.3 ships its own tools for both (`search_notes`, `list_knowledge`, `grep_knowledge_files`, `view_file`…, `open_webui/tools/builtin.py`), to be tested as they are. LOL Vibe or LOL Computer reading them needs a new call into Open WebUI, which the decision of 2026-11-05 rules out (*"not even by a new REST call"*): **asked in the chat, not built before the answer**.
  - (2) *A second small model that sorts the passages found:* *"yes for very large collections yes, but we need a switch not for a class but for individuals"*. So: **yes**, for very large collections, **off at first, behind a switch meant for one or a few people, not for a class**. It also says that very large collections are a use they want: the default *only files* of 17:16 no longer holds, and step 3 of [DOCUMENT_SEARCH_PLAN](../plans/DOCUMENT_SEARCH_PLAN.md) (a collection too big for the room is searched) is needed first. The sentence for `privacy.md` is proposed to them before it ships.
- **2027-01-01, the chat (18:21 and 18:26), by day; recorded at 18:31.**
  - (1) *"ok great what s next ? I would like to see some exammples comuter graphs about vision algorithm"*. So: **ready graphs about vision in LOL Computer**, each with its lesson in the Docs. It is the go for the vision part of [COMPUTER_SENSES_PLAN](../plans/COMPUTER_SENSES_PLAN.md)'s step 5; the drawing led by the voice still waits with its step 4 (the microphone).
  - (2) *"still no report on weknora https://github.com/tencent/weknora"*. The page of 31 December was told twice with its path, and not found: it is written again, fuller, with pictures, under a name that starts with WeKnora ([the page](../reports/2027-01-01-1831-weknora-tencent-what-it-is-and-what-we-take.html)). **A page the owner asks for a second time is answered in the chat itself, then written again; its path alone is not an answer.**
- **2027-01-01, the chat (17:16), by day; recorded at 17:21.** The answer to three sum-ups and to several pages, in one message. Each part in the owner's words, then what it means. It overturns *Defaults taken, 2027-01-01* below, but for its (5).
  - (1) *"summary-2026-12-31-2333 => yes to all the questions even the ones tagged as when you have time"*. Its questions were asked again on 1 January in a better form, which is the one that holds: see (7) and (9). Two are only there: **Show and tell, yes to the plan's four questions** ([COMPUTER_USE_PLAN](../plans/COMPUTER_USE_PLAN.md): the ring on our own buttons first; in LOL Chat the tutorial's picture only; a question asked in the Docs, with its sentence A; then the computer's settings with cua and its sentence B, Windows first, **only if its trial passes**), and **Cline: installed here, and tried on a farm** with the six tasks Claude Code had.
  - (2) *"Great work for the context manager I would like to see it live in app in the next release"*. It is in v0.2.39 (tutorial 70).
  - (3) The scene for the Quest 3: *"yes for the same adress, I would like to see and have an example for a more complex scene and with hand tracking."* So *Share on the LAN* keeps its address, and the skill `webxr-quest` gets a second example: a richer scene, used with the hands.
  - (4) Films judged shot by shot: *"this is a good methodology continue that way."* Every change to how a film is made is judged so: shot by shot, by two readers who do not know which is new.
  - (5) Strata's new version: *"I will test with the now available version on a 4080 and get back to you about the feel and speed."* Their words come before our figures.
  - (6) Blender, Twinmotion and Unreal by words: *"How can improve this ? is this a model issue ? a harness one ? do muse or mistral nano give better results ?"* To be **measured**: the nine requests again with Muse Glimmer 1.5, then with Mistral 5 Nano once a farm serves it. And the words to paste in the Unreal Editor's box *Instructions*: *"we should mention that and explain how to use that in the doc."* So they ship, in Preferences and in the tutorial.
  - (7) *"On summary-2027-01-01-0648, yes to all except the spark key we will wait until I have access to the machine on the fourth of january. I don't want the machine to go off if I cannot reach it."* **So nothing stops, restarts or updates the farm of a Spark before 4 January**, whatever the reason.
  - (8) LOL Vibe's agent and its pages: *"yes finish the second run and continue investigating playwright can be a powerfull feature for students we need to make it good or not use it."* So: good by its measure, or not shipped.
  - (9) *"summary-2027-01-01-1139 => yes to all, except 5 the spark key, same reason as before."* So: **client v0.2.39 is published with its last correction once every check passes, GitHub's Mac included**, and if a check fails through a fault of ours nothing is published and the session comes back to the owner; **one sentence on 3D files** replaces the two in `privacy.md`; **the commands of LOL Vibe's agent get their two lines, and are offered**; **the export of a project is built**, the first work after v0.2.39, first for an exhibition on one computer; **the test of the answers from documents**, then the farm's reading of Word, Excel and PDF files; **one real shot with a card** on a ComfyQ machine.
  - (10) *"I do not see anytrace of reasearch about weknora from tencent in the reports."* It is in [its page](../reports/2027-01-01-1831-weknora-tencent-what-it-is-and-what-we-take.html): told in the chat with its path. A page whose subject is a name the owner gave carries that name at its start, and the chat gives its path.
  - (11) *"if you need the graphic card, see with the other session, but it needs to finish up the migration and the regression fixes before."* So this computer's card is ComfyQ's first; a session asks the ComfyQ session before it uses it.
  - Not answered, so its default holds: whether people attach whole knowledge bases to a chat, or only files. *Default taken: only files.*
- **Defaults taken, 2027-01-01** (the sum-up of 31 December, 23:33, and the chat of 00:13; no answer by 02:01). Each question stays open, and the owner can overturn each default:
  - (1) **The commands of LOL Vibe's agent** wait for the longer privacy sentence and the words of the *Run it* card: the switch and its tutorial stay out of client v0.2.39.
  - (2) **Blender files and 3D models:** both sentences stay in `privacy.md`, side by side.
  - (3) **The document test** (about 40 questions), then the reading of Word, Excel and PDF files: not built.
  - (4) **The project export** ([EXPORT_PROJECT_PLAN](../plans/EXPORT_PROJECT_PLAN.md)): not built.
  - (5) **spark-59f9's admin key** is unchanged, and its farm is not restarted for it.
  - (6) **LOL Vibe's agent looking at its own page** ([VIBE_BROWSER_PLAN](../plans/VIBE_BROWSER_PLAN.md)): not in a release before its sentence has a yes.
- **2026-12-31, the chat (22:28), by day; recorded at 22:32.** *"Can you have a look at weknora fro tencent, open source llm knowledge plateform. And see what we can use it for, if we can borrow ideas from them to improve our rag system and if we can use their agent.. You should continue testing and improving the mcp. About the coding agent and its skills, what kind of skills do we have I gave you a list a few weeks back. What about the computer vision and exports ? Btw in lol vibe we should have a way to manage context and compact"* So:
  - (1) **WeKnora (Tencent): a study** of what it is for us, what our document search can borrow, whether its agent serves. Reading only.
  - (2) **The tool servers (MCP): another round** of tests with the farm's model, with the repairs it calls for.
  - (3) **The list of skills is that of 2026-12-05.** Four of its five topics are shipped; the fifth, **XR on the Quest 3**, was answered on 2026-12-08 (*"yes a we will need human testing"*) and never built: the sessions waited for a headset test that nobody had written. Built now.
  - (4) **LOL Vibe shows how full the model's memory is, and compacts when the person asks:** asked for here, so it is built.
  - (5) Vision and exports: a question, answered in the chat. Exporting a project still waits for the owner's yes ([EXPORT_PROJECT_PLAN](../plans/EXPORT_PROJECT_PLAN.md)).
- **2026-12-31, the chat (19:41), by day; recorded at 19:41.** *"yes, publish client v0.2.38, add a way to change context size in strata. The farm operator should always be able to set the context size he wants, we can only warn about gpu and ram usage for many connection. When you have done this release a small update to the farm this is an iportant feature. Then continue with what's planed."* So:
  - (1) **Client v0.2.38 is published.**
  - (2) **The context size is the operator's, on every engine:** the farm never refuses a size for the memory it would take, it warns (graphics memory and ordinary memory, for that many people). Strata gets the setting first. This overturns STRATA_ENGINE_PLAN step 4's *only the sizes that passed*.
  - (3) **A small Farm app release follows as soon as that is built and tested,** farm-v0.0.74: its go is given here.
  - (4) Then the plan goes on as it stands.
- **2026-12-31, the chat (19:30), by day; recorded at 19:41.** *"Can we use one of the farm model with claude code extension in vs code ? can you investigate this with an agent and write me a report in html ?"* An agent is on it; its page comes back in the chat.
- **2026-12-31, the chat (18:34), by day; recorded at 18:37.** The answer to the page of the window trial (18:11): *"Playwright mcp is probably a good fit for lol vibe. We should continue to use cua for settings, and mayb for questions in our own app, it could be a good way to show and tell for the tutorials."* So:
  - (1) **Playwright MCP is for LOL Vibe:** its agent opens, uses and looks at the pages it makes. A plan with its trial comes first ([VIBE_BROWSER_PLAN](../plans/VIBE_BROWSER_PLAN.md)); this is taken as the yes to try the official package in a test folder, not as a yes to ship it.
  - (2) **cua-driver stays, for the system's settings:** it shows where to click. It is not taken as a yes to press anything, nor as a yes to its privacy sentences: they come back, written for this narrower use.
  - (3) **Show and tell in our own app, for the tutorials** (*"mayb"*): a plan first, with (2), in [COMPUTER_USE_PLAN](../plans/COMPUTER_USE_PLAN.md).
- **2026-12-31, the chat (18:48), by day; recorded at 18:53: the owner's second run of the Mac trial.** On their own Mac (macOS 27.2.1, arm64, French): the list of System Settings read whole (30 names, 1 taken out) in about 1 s, no connection to the network, no file left. 6 right of 10, 1 wrong, 3 *"it did not choose"*: mostly a fault of our script, which did not read an answer the model wrote as text. Nothing more is asked of them on this for now.
- **2026-12-31, the chat (17:48), by day; recorded at 17:50.** Three pages and one question answered at once:
  - (1) **[MOTION_IDEAS_PLAN](../plans/MOTION_IDEAS_PLAN.md): *"yes to all"*.** Its order (the words in fields first, then the turntable, the charts, ComfyQ's cards, the smaller ones), the three sentences for the privacy page, and the line for what is already true today.
  - (2) **What the privacy page must say for client v0.2.38 (the page of 17:21): *"yes to all"*.** Its sentences are written as they are there, with the date of the agent's booking corrected. v0.2.38 waits for its last checks and for the owner's go.
  - (3) **The Mac trial:** the owner ran it on their Mac; it stopped (*"0 lists found on the left"*) and sent nothing. The fault is ours to find.
  - (4) **The admin key of spark-59f9's panel, read in a log by a session:** *"if it didn't leave the machine it ok"*. **It did leave it:** a session runs on Anthropic's servers, so what it reads goes there. Told in the answer; the condition of the yes is not met, so the question stays open: a new key, or not.
- **2026-12-31, the chat (15:53), by day; recorded at 15:54.** The two pages of 15:36 and ComfyUI-Code2Video answered at once, *"yes to all"*. So:
  - (1) **The chat uses a window:** *"yes to the download, for the apps you should use chrome mainly, blender, twinmotion and unreal"*. cua-driver is downloaded and started for step 0 of [COMPUTER_USE_PLAN](../plans/COMPUTER_USE_PLAN.md), **on Chrome above all**, then Blender, Twinmotion and Unreal, in place of Word, Photoshop, SketchUp, Figma and the files window; here first, on their Mac later. The plan's rule *no presses in a browser* no longer fits the first app they name: it comes back to them with step 0's figures.
    Added the same hour (recorded at 16:02): *"you could try with windows os and I'll try with mac os to navigate the settings"*. So the trial covers **the system's own settings too: Windows' here, by a session; the Mac's by the owner**, with steps ready to follow.
  - (2) **Our agents look after files and run commands:** *"yes to all"*. [AGENT_COMMANDS_PLAN](../plans/AGENT_COMMANDS_PLAN.md) steps 1 and 2 with their sentences: the files first, in LOL Vibe and LOL Motion; then commands in LOL Vibe, each one after a yes, off by default, no *always allow*.
  - (3) **ComfyUI-Code2Video:** *"I'll ask the other session to implement cards in comfyQ, they will be usable via mcp, lol motion should allow an option to use those. That looks like a fair plan ? I am not to worried about the danger part. But we can borrow ideas from them to actually improve lol motion"*. So the ComfyQ session makes the cards; **LOL Motion gets an option to use them for a shot, and borrows the pack's ideas.** A plan first, for what each takes and sends.
    Added the same hour (recorded at 16:07), on the realistic 3D turntable, which needs Blender: *"you are definitely right about that, this should run client side. We talked about lol motion being able to use blender on the same client machine or any of our mcp apps actually. This road is for lol motion not comfyQ"*. So **no card of ComfyQ needs an outside app; what needs one (Blender, or any app we speak to) is a shot of LOL Motion, on the person's own computer.**
- **2026-12-31, the chat (14:55), by day; recorded at 14:56.** *"You should use more agents for your work."*, then *"I was wondering if we could integrate something like this : https://github.com/walidboulanouar/freefall/tree/main as OWUI tool so that the chat can control the computer. This one or another that could fit better you need to do some research about open local tools to do things similar to computer use."* and *"I would also like the possibility for the agents we have to actually execute bash commands, list files etc."* So:
  - (1) **More agents than the three explorers, for all the work,** and not only for the ten features of 2026-12-30.
  - (2) **The chat controls the computer:** research first on open tools that run here, freefall and the others, then a plan. What the chat would send (pictures of the screen) is new, so its sentence comes back to the owner.
  - (3) **Our agents run real commands and list files.** This overturns VIBE_RUN_PLAN's *"Not proposed: a general shell"*. A plan first: how a person stays in charge of a command, on Windows and on a Mac, and what a command can reach.
- **2026-12-31, the chat (14:45), by day.** *"When do you plan on releasing and update farm 0.73 on this machine, on the sparks and one github"*. Told: this evening once its two real runs pass, GitHub first, then the two Sparks; this computer is updated while its farm is closed, and opens after ComfyQ's second sweep.
- **2026-12-31, the chat (14:40), by day; recorded at 14:43.** Four pages answered at once, then *"Tell me if there are questions that need answers, but I think this html way of doing reports works well. Continue the good work"*. So:
  - (1) The sum-up of 12:22, *"yes to all"*. Its one question still open is settled: **the sentence on what Strata keeps on the farm computer is approved**, so farm v0.0.73 is published as soon as its two real runs pass (Strata, the three starting presets), then the Sparks are updated. spark-59f9's document-reader key stays as it is.
  - (2) The people and the letters of the films (12:52): *"People A, we probably need more openfonts - 3 choices for each family of fonts is good."* **The figure with legs is the one. Three open typefaces for each kind of letters**, in place of three in all.
  - (3) The simple people (13:17): the seven other styles get them too: *"yes"*.
  - (4) The apps and Blender in LOL Motion (13:39): *"yes to all your recomendation"*. **[MOTION_APPS_PLAN](../plans/MOTION_APPS_PLAN.md) steps 1 and 2 with their sentence, and Blender by way A** (the person's file, a copy of it drawn) **with its sentence**. Step 0, the measure, still comes first.
  - (5) **The HTML reports stay as they are.**
- **2026-12-31, the chat (about 12:28), by day; recorded at 12:47.** *"I gave the green light for the sweep of comfyQ cards in another session and I closed the farm."* So the card is the ComfyQ session's until its sweep ends; LlmOnLan's own work on the card (the closed-farm tests, the long client run) starts after it, with the farm still closed until a session says it is done.
- **2026-12-31, the chat (about 12:28), by day; recorded at 12:47.** *"Tell me when we are ready to push new farm to the sparks. I would like to test glimmer instead of nano mistral. Tell me when new client is up."* So: once farm v0.0.73 is out, spark-2cb5 serves **Muse Glimmer 1.5** in place of Mistral 5 Nano, and the owner is told at each of the two moments.
- **2026-12-31, the chat (12:23), by day; recorded at 12:24.** The owner quoted the questions of three pages (the sum-ups of 2026-12-30 19:10 and 2026-12-31 07:28, the five films of 05:44) and answered *"yes to all"* to each, then: *"Yes this is the direction but we can still go further, the characters are bad though they should be simpler. No sound. Yes to typeface"*, *"we should be able to use tools from appcraft or even blender from this lol motion tab"*, *"Very good work ! Continue onto the targets and objectives we fixed."* So:
  - (1) **Client v0.2.37 is published,** with the sentence on *Let the agent run its code* in privacy.md.
  - (2) **The films' new look goes into LOL Motion as a style** beside today's, once it is light enough for a MacBook, and goes further. **The characters are to be simpler.**
  - (3) **No sound in the films.** The same message says yes to all of the 07:28 page, where *the computed sound is kept* was one of three; *"No sound"* is the owner's own words on the films' page, so it is what counts.
  - (4) **Two or three open typefaces come with LlmOnLan** (a free licence, shown to the owner first).
  - (5) **The notes on a film's shots go out,** with their sentence in privacy.md, and LOL Vibe's line on a marked page is corrected with the same words (the agent's copy stays 30 days on this computer).
  - (6) **Farm v0.0.73: yes to the sentence on what the set-up downloads, and to the release after one real run of Strata,** an evening with this computer's farm closed. The second sentence, on what Strata keeps on the farm's disk, was not on the page they answered (it said that it would come back): **it still needs their yes.**
  - (7) **The nine files of LOL Computer's camera may be published on our GitHub** (MediaPipe's, onnxruntime-web's, the hands', bodies' and faces' models, LibreYOLO26n; 72 MB; their licences beside them), with the two sentences: the Watch box's camera, and its download at the first *Start*. The microphone comes later, with its own question.
  - (8) **LOL Motion can use the tools of the ArtCraft apps and of Blender:** a new ask, with its plan first (what the agent may call, and what it sends).
  - (9) Confirmed again: the agent's own programs (off by default), the look at the film, the chat's suggestions, the farm's first setup that chooses the model.
  - (10) **Another session wants the graphics card for a few hours.** Told: LlmOnLan's sessions use neither the card nor the farm until the night session of 02:00.
- **2026-12-31, the chat (01:53), by day; recorded at 01:53.** *"Lets continue the work and keep the features and releases coming !"* So the features go on and the releases stay small and frequent. It names no release: each one's go is still asked in one sentence.
- **2026-12-31, the chat (01:50), by day; recorded at 01:53.** *"ok in lol motion we should be able to anotate each shot. But we are far from what projects like ffframes showcase. We need a better harness, a better thinking and a better visual outcoume (probably with shaders) something more polished and we need to be aware of the 12 principles of ani"* (cut there; read as *animation*). So:
  - (1) **LOL Motion: a person annotates each shot,** on its picture.
  - (2) **The films must come nearer to fframes' showcase:** the way the agent works, how it thinks a film out before it writes, the light and the matter (shaders), and the twelve principles of animation. The plan: [FILM_CRAFT_PLAN](../plans/FILM_CRAFT_PLAN.md).
- **2026-12-31, the chat (01:21), by day; recorded at 01:39.** *"update the farm here and on the sparks. when I try to use lol motion coding agent it says the agent is not available on this machine. I also notice that the length of the prompt is too limited in lol motion. We need to be able to enter way longer prompts. / continue building the other features while the checks run"*. So:
  - (1) **The three farms go to the released farm-v0.0.72,** closed and started by the session (their settings kept, nobody's reply cut).
  - (2) **LOL Motion takes long prompts:** a whole script, not two sentences.
  - (3) **LOL Motion leads a person to the agent's install** where they need it (the field note of the same day).
  - (4) **The ten features go on while a release's checks run.**
- **2026-12-31, the chat (01:00), by day; recorded at 01:03.** To *"Do you want me to publish LlmOnLan v0.2.36, with only these two repairs, as soon as all its checks pass?"*: **"yes, publish v0.2.36 once all checks pass"**. So v0.2.36 holds the two repairs of v0.2.35's freeze and
  nothing else; the session publishes it itself. The releases after it still each need a go.
- **2026-12-30, said by the owner in the ComfyQ session's chat, relayed by that session (23:14 to 23:24); recorded the same hour.**
  - **The graphics card's order:** LlmOnLan's work is priority number one, ComfyQ's number two.
  - **The farm stays open:** no to closing it on Saturday 2 January for ComfyQ's tests; the owner wants to see first how this work advances. So no session counts on a free card that day.
- **2026-12-30, the chat (22:33), by day; recorded at 22:34.** To the list of the next ten features, the release dates and two questions: *"Yes to all but don't wait continue to build all 10 features until the end and test document commit and push. You can spawn a few more agents if you need to."* So:
  - (1) **All ten are built now, one after the other or side by side, without waiting for an answer:** ComfyQ from the chat, the chat's suggestions, a word to the agent while it works, its own programs, LOL Motion's look at its film, *Open in EffectCraft / AniCraft*, the
    farm's first setup, Strata beside Ollama, ComfyQ and Blender as makers of a film's shots, and LOL Computer that finds and follows. Each one tested, documented, committed and backed up.
  - (2) **LOL Computer finds and follows objects, bodies and hands** in a picture or a camera: yes (COMPUTER_SENSES_PLAN steps 1 to 3), with that plan's sentence for privacy.md.
  - (3) **Client v0.2.35 may be published by the session itself once every check passes.** The releases after it were not named: each still needs a go.
  - (4) **A few more agents than the three explorers, for this work.**
- **2026-12-30, the chat (19:40), by day; recorded at 19:40.** The two last open questions: *"ok yes to those two. You'll need to commit push and continue to document meticulously"*. So:
  - (1) **A word to the agent while it works** ([SPEAK_WHILE_IT_WORKS_PLAN](../plans/SPEAK_WHILE_IT_WORKS_PLAN.md)): built after v0.2.33, words only at first, typed.
  - (2) **Sophon-Realtime v2, 4-bit, may be downloaded (22 GB) and tried for one evening** ([LOCAL_LIVE_PLAN](../plans/LOCAL_LIVE_PLAN.md)), once ComfyQ no longer needs the graphics card.
- **2026-12-30, the chat (19:37), by day; recorded at 19:38.** Three answers while v0.2.33 was being checked:
  - (1) **Strata is an engine of the farm, beside Ollama:** *"we should have it as an alternative to ollama"*. For the farm release after v0.0.72, with its plan first (what it needs: 33 to 42 GB of ordinary memory; eight requests at once at most).
  - (2) **sculta runs in the client, not on the farm:** *"I think it should be bundled in the client"*. It is: `shell/assets/sculta-0.6.0`, run in the Preview on the person's computer; the farm's model only writes the program's text.
  - (3) **ComfyQ from the chat, for everything ComfyQ can make:** *"yes I also want to generate audio and basically anything comfyQ can generate"*. With this sentence in privacy.md, in the commit that builds it: *"When you ask Open WebUI's ComfyQ tool for a card that works from a file (3D from a picture, a video from a picture), a window of LlmOnLan asks
    you to pick that file; the file you pick goes from this computer straight to the ComfyQ machine that has the card, which keeps it with the result until its operator clears it."*
- **2026-12-30, the chat (19:21), by day; recorded the same hour.** The answers to the five questions of 19:13: *"Yes to all your recommendations except the first 1"*, and new asks. So:
  - (1) **The ComfyQ chat repair goes out now,** not after v0.2.33: *"I want the chat repair now"*.
  - (2) **The farm's first setup looks at the computer and chooses the model:** yes, in the farm release after v0.0.72 (FIRST_SETUP_PLAN).
  - (3) **LOL Motion's agent may look at its own film without being asked:** yes, in LOL Motion only, with this sentence in privacy.md: *"While a film is made in LOL Motion, small pictures of the film go to the farm's model, which looks for faults in them. The farm keeps nothing of them."*
  - (4) **The chat may tell the farm's model which features this computer has:** yes, with this sentence in privacy.md: *"While "Let the chat suggest what this computer can do" is on (it is, by default), the names of this computer's creative apps and of LlmOnLan's own features, and whether each is switched on, go to the farm's model with each new chat."*
  - (5) **LOL Vibe's agent may run its own programs,** in a closed window with no network, off until a person turns it on: yes, said here, after v0.2.33 (VIBE_RUN_PLAN step 2).
  - (6) **Publish first, test after:** *"For T17, I'll need you to publish a release, I don't have physicall access to the drive of this machine. I test on a mac from my home with a vpn connection for the farm. You'll need to publish and I'll test after and tell you what need fixing."* So v0.2.33 no longer waits for T17, and a human test
    can't ask for a file of this computer: it starts from a published release, on a Mac, with the farm's address typed in.
  - (7) **The ArtCraft apps as soon as possible** (*"I would like you to build the appcraft integration asap"*), **the LOL Motion tab now** (*"the lol motion tab now aswell"*). **SketchUp waits:** no account yet.
  - (8) **The tutorials:** *"Work and give me a release to test with new features. Remember I want tutorials for every features in a docs tab in app that is detachable, it needs screen shots and concise and clear explanations. I will validate them one by one as working."* So: a **Docs tab** in the app (it replaces the plans' *Learn* panel and
    *Help* in the browser), which can leave the window; one tutorial a feature, with pictures of the real app; each one validated by the owner.
- **2026-12-30, the chat (18:27), by day; recorded the same hour.** The laptop test, run by the owner on a *"typical m1 16go macbook"*: the figures are in [RESULTS](../spike/RESULTS.md) ▸ *Seeing in our own window*. So **a MacBook M1 with 16 GB is
  the student's laptop to build for**. By COMPUTER_SENSES_PLAN step 0's own rule (15 pictures a second), a body, a face, hands and objects (the small model) are live on it; the bigger models are for one picture at a time.
- **2026-12-30, the chat (17:40), by day; recorded the same hour.** The report on Pi quoted, its five ideas and its question: *"Yes to all"*. So:
  - (1) **The safety review of VIBE_RUN_PLAN step 1 is a go:** how to close the network (and the links) for a program the agent runs, on Windows and on the Mac. It builds nothing in the app. The `run` tool itself (step 2) comes
    back to the owner with what the review finds.
  - (2) **The model told its real name in the agent's prompt:** measured first (started 17:20), applied if it is not worse.
  - (3) **A long answer cut in the middle of a file:** say it to the agent, so that the work goes on.
  - (4) **A word to the agent while it works:** a field that stays open. Its plan first, since it is a new thing on the screen.
  - The fifth idea was listed as not worth it, and stays undone. Items 2 to 4 touch `shell/`, so they wait for v0.2.33 to be out.
- **2026-12-30, the chat (17:39), by day; recorded the same hour.** On the report about 3D shots without Blender: *"Yes to all, we should bundle sculta"*, *"I will do the zip test and get back to you"*. So:
  - (1) **LOL Motion makes its 3D shots in our own window first;** Blender draws the better picture where it is installed.
  - (2) **sculta comes with LlmOnLan,** against my recommendation to wait. Its browser engine only (one WebAssembly file, MIT), pinned to a version, never its Windows or Mac programs.
  - (3) **The two tests of the school laptop** (`LlmOnLan-vision-test.zip`) are the owner's, who comes back with the figures.
- **2026-12-30, the chat (16:57), by day; recorded the same hour.** With the log of a chat where a picture never reached ComfyQ (3D asked, then a watercolour, eight turns): *"Make an agent analyse it and make the changes
  needed for the frictions we encountered"*. So the changes to the chat's ComfyQ tool are approved, within the prime directive and privacy.md as they stand. Built on the local branch `comfyq-chat-pictures`, because `shell/` on `main`
  waits for T17.
- **2026-12-30, the chat (16:34), by day; recorded the same hour.** *"At the end of each task you achieve I'll need a report summary in html format, it will help me keep up with the rythm"*. So **each finished task gets its own short
  page**, the minute it ends, beside the session's sum-up: `node docs/reports/task.mjs <name> <body.html>` stamps it with the clock and puts it on the list the owner keeps open, [docs/reports/index.html](../reports/index.html).
- **2026-12-30, the chat (16:28).** *"We should check owui 0.14.3 latest one soon enough"*. Answered the same minute: 0.14.3 (2026-12-18) is still Open WebUI's newest release and our pin since v0.2.31; its check on a laptop and on the
  Mac is the owner's. Each session goes on looking for a newer one.
- **2026-12-30, the chat (16:19), by day; recorded the same hour.** On the two questions of 15:35, quoted whole by the owner: *"yes for both"*. So:
  - (1) **Blender may run in the background, without a window, to make a film's shots:** a program written by the model, on the person's computer, only while the Blender switch is on in Preferences.
    This is for LOL Motion's maker. The chat's Blender tools stay as they are: their own background tools (`_for_cli`) remain off (2026-11-27).
  - (2) **A film's shot may be sent to ComfyQ,** and privacy.md gets this sentence, word for word, in the commit that builds it (LOL_MOTION_PLAN step 6): *"When a shot of a film is made by ComfyQ, its sentence, its choices, the
    pictures of the film it starts from and the name LlmOnLan go to a ComfyQ machine of this network, once you or the agent you asked books it."*
  - (3) **A question of the owner's, on [sculta](https://github.com/wrong-nebula/sculta):** *"Is there a way be bundle it with our install so if someone does not have blender or does not want to install it we can run this directly"*.
    To look into and answer; nothing is bundled before a yes.
- **2026-12-30, the chat (15:27), by day; recorded the same hour.** On the sum-up page's drawing of LOL Motion:
  - (1) **The tabs' order and names:** *"In the order of the tabs we should have : lol Chat - lol Motion - lol Vibe - lol Computer"*. Today they read *Open WebUI*, *LOL Vibe*, *Computer*. Only our own
    top bar changes: Open WebUI keeps its name and its logo inside its page, and the tab's tooltip says that the chat is Open WebUI (prime directive 2 stands as written).
  - (2) **ComfyQ and Blender are makers of LOL Motion:** *"We need to plan comfyQ and blender in lol motion"*. Written: [LOL_MOTION_PLAN](../plans/LOL_MOTION_PLAN.md) ▸ *ComfyQ and Blender as makers*.
  - (3) **The list of shots, not a timeline, on one condition:** *"we would need to be able to edit each element of the list with effect craft and anicraft"*. Same plan ▸ *Changing a shot by hand*.
- **2026-12-30, the chat (13:56), by day; recorded the same hour.** The owner's answers to the 13:42 sum-up, and new asks:
  - (1) **A sum-up like that one is a page, each session:** *"Record this sum up as a timestamped html file : docs/reports/summarry-xxx.html we will need this kind of
    reporting for each session."* Read as: `docs/reports/summary-<date>-<hhmm>.html`, beside the session's report, saying where each thing the owner asked for stands.
  - (2) **Basalt 0.12:** *"You need to investigate"* why a class starting together waits 11 s.
  - (3) **Neutrino-2: *"yes for a test"***, its closed engine run with the network cut.
  - (4) **Strata: *"Lets test strata further as an inference engine"*.** Its engine and its Qwen4 files may be downloaded.
  - (5) **autobahn: *"write the plan"*** (the first setup scans the machine and picks its model), and show it to the owner.
  - (6) **Pi: *"we don't want to replace but we can always dive in the code and see if ideas would be interesting for us"*, and the runs *"tonight"*,** the farm closed.
  - (7) **Following an object in space: *"lets go I have zed2 cams from stereolab, and I have a few objects printed with their 3D model at work, no here though"*.** So: a depth camera
    and known 3D models; the test with the camera waits for the owner to be at work.
  - (8) **LibreYOLO: *"lets go"*. Vision measured in our own window: *"Yes"***, with its model downloads; then ten minutes on a school laptop (the owner's).
  - (9) **In place of Gemini Live:** *"we need to research a live open weight models"*.
  - (10) **SketchUp's extension: *"yes you can do it"*. physika's add-on in Blender: *"you can install it"*. Rhino: *"we need to wait"*.**
  - (11) *"You didn't tell me about the architecture between the main tabs of the app and about creating a lol motion tab."* To explain, with a drawing of the tab.
  - (12) *"I also want tutorials in app, examples and I want a model to be proactive about telling its users what tools it can activate to create content (with blender, twin appcrafts,
    generating video with code etc.) I want an example for each feature we have."* This **adds lessons and examples inside the app** to the approved documentation, which had
    set in-app lessons aside. `shell/` on `main` stays frozen until T17, so: the list of features, the plan, and the wording of what is sent, first.
  - The farm was closed at 13:32, not by a session; it stays closed for these tests until a session says they are done. **For the night of 2026-12-31 (n° 51): Pi's runs first**
    ([PI_TRIAL_PLAN](../plans/PI_TRIAL_PLAN.md) step 2), then what is left of this list; T17 has not been reported yet, so no release.
- **2026-12-30, the chat (13:40), by day; recorded the same hour.** On night n° 50's five questions: *"Yes to all your recomendation."* So:
  - (1) **privacy.md's five sentences: yes, written in now.** **Client v0.2.33 and farm-v0.0.72 are released once T17 passes for the owner**, and
    the owner says so: no word on T17 yet, so no release yet.
  - (2) **After that release, the thirteen creative apps, the new order of Preferences and their sentence of privacy.md go on `main`** (`held-n50`).
  - (3) **The films: not shown to anybody yet.** First how people sit, walk and differ from one another; then the *Motion* window.
  - (4) **Three more sentences of privacy.md** (the Home box, blender-mcp, Open WebUI's *Share*): yes, written in now.
  - (5) **The full documentation: inside the client and on the web, English first and French after**, starting once v0.2.33 is out.
- **2026-12-30, the same message:** *"You need to update me about the specific questions and investigation I asked you. What about hyperflare test, what
  about strata etc. ?"* Read as: a report says where **each thing the owner asked for** stands (done with its answer, not started, or waiting and on
  whom), not only what the session did. HyperFlare had been measured the day before and its result was only in RESULTS and the plans.
- **2026-12-30, defaults taken for the night n° 50 (02:00)**, the five questions asked in the chat at 01:50 having no answer yet: the films' later steps wait for the owner's eye;
  the agent does not get a picture of its own film by itself; the farm stays open (no evening of capacity measurements); LibreYOLO26 is not downloaded; privacy.md stays as it is.
  Two readings stated there, to correct if wrong: nothing of Google's is built (a local conversation instead), and nobody is named by their face.
- **2026-12-30, the chat (01:16), at night; recorded 01:30.** On the farm's *Plan capacity* page: *"I see that the plan capacity is not really helpufull or thourough, there is a
  lot of outdated info, and it lacks some measurements you should take notes to fix that"*. The notes are [CAPACITY_PAGE_PLAN](../plans/CAPACITY_PAGE_PLAN.md). Read as: notes and a plan now;
  the figures that were simply wrong are corrected; the measurements and the new page wait for the owner's yes.
- **2026-12-30, the chat (01:02), at night; recorded 01:30.** *"You should look up libreYolo2026 for vision and detection in lol computer"*. Read (LibreYOLO26, nothing downloaded):
  a candidate beside RF-DETR and MediaPipe in [COMPUTER_SENSES_PLAN](../plans/COMPUTER_SENSES_PLAN.md) step 0 and in [TEACH_A_MODEL_PLAN](../plans/TEACH_A_MODEL_PLAN.md) step 4.
- **2026-12-30, the chat (00:57), at night; recorded 00:58** (said in the ComfyQ session's chat; about LlmOnLan's client).
  *"You should also restructure and reorder the settings pannel. And for now I only see photocraf, we need all the apps. At some
  point we also should have a full documentation with examples and tutorial for all the features we have"*. Read as:
  - (1) **Preferences: restructured and reordered.** Asked for, no layout given: the session that does it shows the new order
    with screenshots in its report.
  - (2) **All the creative apps behind the door, not only PhotoCraft:** [APPS_DOOR_PLAN](../plans/APPS_DOOR_PLAN.md) **step 2 is
    approved** (the rest of the ArtCraft suite; FilmCraft with its folder check). SketchUp, Rhino and physika (steps 4 to 6) are
    wanted too, and still need what the plan asks of the owner: the extension installed in SketchUp, a computer with Rhino 8.19,
    the add-on in Blender.
  - (3) **A full documentation, with examples and tutorials, for every feature:** wanted *"at some point"*. A plan to write, in
    the queue after (1) and (2).
- **2026-12-30, the chat (00:53), at night; recorded 00:55.** *"One thing I would like the daily reports to be html they could
  include images, videos and other type of assets , they should tell what as been done, what needs to be answered and what is
  next. It better for readability and semantic retrieval of information on your side."* So: from n° 50 a session's report is
  an HTML page (Done, To answer, Next, then the details), made from [template.html](template.html); what it holds and the
  limits for pictures and films: [README.md](README.md). The Markdown reports stay as they are.
- **2026-12-30, the chat (00:22), at night; recorded 00:26.** On the three films of LOL_MOTION_PLAN step 1: *"the films are pretty basic, can we go further and
  have subjects and styles , we need to have professional motion design films"*. So: **step 1 is not good enough yet, and goes on.** Read as: each film shows
  its real subject, in a named style that a word of the message chooses. The window, the shot list and the sound (steps 2 to 5) are not approved by this.
- **2026-12-29, the chat (22:24, 22:37 and 22:38), by day; recorded 23:05.** For this run only: agents allowed (*"You can spaw agents
  if needed"*), *"Do all the automated test you can do using the app through their actual interfaces"*; then *"continue until all
  the tasks are down and write a clean sum up. After that you'll need to review all the docs and be sure it synch up nicely with the
  code. Readmes, plans all that you can use agents with sonnet to do that"*, and *"You can work all the time you need"*.
- **2026-12-29, the chat (20:22), by day; recorded 20:23.** The owner's answers to the five questions of 20:07 on
  [the seven plans](../plans/NEXT_CHAPTER_OVERVIEW.md): *"yes to all, except 3 I want a way to teach, or autolabel with a
  condidence , start with the apps and the computer"*. So:
  - (1) **APPS_DOOR_PLAN steps 0 and 1, and COMPUTER_BACKEND_PLAN steps 1 to 3: approved, and first.**
  - (2) **The chat may know which creative apps are installed, switched on or off:** yes, with the plan's sentence for
    privacy.md, the door selected in new chats, and one switch to turn it off.
  - (3) **Identification: not only numbers. A way to teach a model, or to label by itself with a confidence.** Things,
    poses, sounds with names a person gives them. *Naming a known person by their face* was not said in so many words: it
    stays out until the owner says it, because of the law noted in COMPUTER_SENSES_PLAN.
  - (4) **LOL_MOTION_PLAN step 1 (the skill, its small library, three films): approved, after the apps' measurement.** No brief
    given: the default holds, a 30 s presentation of LlmOnLan for the school's teachers.
  - (5) **Neutrino-2 and Superintelligence-1: approved to download** into the scratch folder, tested offline.
  - **Gemini Live:** *"ok but we need a local alternative do some research in parallel to update and come with a plan on
    this"*. Read as: ok with the advice (not built), and a plan for a local live conversation instead. The wording that would
    change *Local only* was not approved, so *Local only* stands.
  - **The Computer's aim:** *"the global target of the lol computer would be to build backends process via mcp and chat and
    then be able to run this piece of backend connected to a piece of frontend built with lol vibe. In the end we will need a
    way to export a standalone portable project to reproduce outside the environment it is a factory of apps."*
  - **Teaching belongs in the Computer:** *"we need to think of a way of teaching a model, and a way to run the taught models, I
    think this belongs in lol computer."* A plan to write.
- **2026-12-29, the chat (19:46), by day; recorded 19:56.** The owner's answers to the 19:30 opinions and questions.
  They settle directions, **not code**: each plan still waits for its own yes.
  - **Strata, as "LlmOnLan at home": recorded for later.** *"yes record that, it could replace ollama at some point"*.
  - **autobahn's setup idea: kept.** *"yes keep this idea of scanning up and seeing what's best"* (scan the machine, pick
    the model, download it). Not its engine.
  - **Side models: a blind or small model may be a helper for one named task.** On Neutrino-2 and Superintelligence-1:
    *"don't be so sure, superintelligence and neutrino could be specialized side models that could run as agents for
    specific tasks (for instance superintelligence could only run on computer or as a specialized agent in lol vibe)"*.
    This narrows the rule of 2026-12-18 and 12-21 (*a model that takes no pictures is not a candidate*): it holds for the
    **class's main model**, no longer for a helper with a job of its own.
  - **The chat knows its tools.** *"We should still think that the chat needs to be aware of all the available tools and
    should be able to suggest those to the user when it is pertinent."* A requirement of the tools plan.
  - **Tracking means an unknown object followed in 6 degrees of freedom**, as
    [BundleSDF](https://github.com/NVlabs/BundleSDF) does, not printed markers. *"But again some online research about
    sota computer vision ml and object recognition is mandatory here."*
  - **LOL Motion: the skill and the test films first, then the window.** *"1, yes"*.
  - **Identification: experiments only, and wider than faces.** *"2, yes just for experiments but not only faces objects,
    poses"*. The question had recommended anonymous numbers, so it is read as: *person 1*, *object 2*, a pose, followed
    from picture to picture, **with no name attached**. Recognising a named person is not covered by this yes.
  - **Blender for students:** *"we assume they can run blender or they will borrow one of our machines"*.
  - **The Craft launcher's *AI agents* page:** *"I don't see the option ai agents in settings."* It is hidden behind the
    maker's own flag in 0.21.3; nothing for the owner to do, each app's own MCP server works without it.
  - **Pi:** *"Yes you can download pi."* Done (1.12.0, in the scratch folder).
- **2026-12-29, the chat (18:29), by day; recorded 18:31.** The owner is back (away since the 23rd): *"I close the farm and
  the client so you can do whatever testing you need. 1, go, 2, go, 3, you can do it right now, 4, yes after the
  hyperflare test, 5, yes except gitignore. Build the comfyQ plans."* The numbers are those of the 17:28 answer's list:
  - (1) **Client v0.2.32: go.** `main` = the test build `0.2.31+n46`.
  - (2) **Farm app farm-v0.0.71: go.** `main` = the test build `0.0.70+n45`; the five held patches right after its tag.
  - (3) **HyperFlare's 32-person measure and the farm-stop reproduction: now**, the Farm app and the client closed by the
    owner.
  - (4) **Basalt v0.12.0 measured on the PRO 6000: yes, after the HyperFlare test** (v0.10.0, v0.12.0, v0.10.0; the pin
    moves only if v0.12.0 holds the class rule, as decided for v0.11.0 on 2026-12-23).
  - (5) **privacy.md on the LAN share: reworded**, *"except `.gitignore`"* (the recommended (a)); the code stays.
  - **[COMFYQ_HANDOVER_PLAN](../plans/COMFYQ_HANDOVER_PLAN.md) and [COMFYQ_FOLLOW_PLAN](../plans/COMFYQ_FOLLOW_PLAN.md):
    approved, to build.** The hand-over's first question had no answer of its own, so its default holds: Open WebUI
    books as *LlmOnLan*, no person's name on the network's beacon.
  - The go for v0.2.32 and farm-v0.0.71 came **with no word on T16 or T14 part F**: both stay open in HUMAN_TESTS, not
    passed.
- **2026-12-29, the same message: the next directions**, to be organised *"in plans so we can follow along together, give
  me options, feedback and plans steps by step"*. Plans and research, **no code before each plan is approved**:
  - *"First, I woul like to continue develop mcps : I want one for sketchup, one for rhino, one for the ArtCraft suite.
    They should all work the same way we established for unreal, twin motion, blender and comfyq."*
  - *"Second a bit of vision, I would like the computer to also have and mcp and it should be accessible through owui. The
    computer should be able to programm agentic workflows and be the backend of a local ml app, while lol vibe (still
    being a general purpose coding tool for web, xr, micro controllers) should help us write frontends that connects to
    it and write custom nodes. This should all be agent native."*
  - *"Third I want a review of what we could do in the computer to enable vision algorithms (object detections with
    bounding boxes, 6DOF spatial tracking, media pipe, pose tracking and identification) we should also be able to
    connect to gemini live models with an api key (with a warning about privacy), and also audio algorithms. You will need
    to do research about all that, and schedule regular sota checks about what exists and what could be usefull for us."*
    Gemini Live is a cloud model: it meets the *local only* rule and the privacy boundary, which change only with the
    owner's yes to a wording, in its plan.
  - *"I want you to look into the PI harness for agents and for lol vibe maybe"* (github.com/earendil-works/pi).
  - *"I am thinking about building a lol motion tab to build videos from code aswell"*: Leonxlnx/cinetic,
    dmtrkovalenko/fframes, NVlabs/nanolize.
  - *"We should also add this for blender and blender mcp"*: voyager-so/physika.
  - An opinion asked, *"in our context, if it could be usefull and what we could borrow"*: FermionResearch/Neutrino-2
    (ModelScope), plasmova/Superintelligence-1 (Hugging Face), Niko1221/Strata, tebjan/autobahn.
- **Defaults taken, 2026-12-29** (night n° 48's five questions; no answer in the chat by 02:00; the daily check of
  12-28 at 13:03 asked none):
  - (1) Client v0.2.32: **no release**; `main` waits, with the test build `0.2.31+n46` and HUMAN_TESTS T16.
  - (2) Farm app farm-v0.0.71: **no tag**; it waits, with the test build `0.0.70+n45` and T14 part F. The three held
    patches (`2026-12-27-n47.lol-init-preinstall`, `2026-12-28-n48.farm-l10-test`, `2026-12-28-n48.farm-gate-500-test`)
    wait for that tag.
  - (3) HyperFlare's 32-person measure and the farm-stop reproduction: **neither runs**; no night was named with the
    Farm app closed.
  - (4) `--trust-remote-code` for Qwen4 on a trial vLLM: **the default of 2026-12-07 stands**; a trial waits for
    #71879.
  - (5) privacy.md on the LAN share and `.gitignore`: **privacy.md unchanged**; the gap stays in plans ▸ 4.
- **Defaults taken, 2026-12-28** (night n° 47's five questions; no answer in the chat by 02:00; the daily check of
  12-27 at 13:03 asked none):
  - (1) Client v0.2.32: **no release**; `main` waits, with the test build `0.2.31+n46` and HUMAN_TESTS T16.
  - (2) Farm app farm-v0.0.71: **no tag**; it waits, with the test build `0.0.70+n45` and T14 part F. The held patch
    `docs/reviews/2026-12-27-n47.lol-init-preinstall.patch` waits for that tag.
  - (3) HyperFlare's 32-person measure and the farm-stop reproduction: **neither runs**; they stay in the plans until
    the owner names a night with the Farm app closed.
  - (4) privacy.md on the LAN share and `.gitignore`: **privacy.md unchanged**; the gap is noted in plans ▸ 4.
  - (5) `--trust-remote-code` for Qwen4 on vLLM v0.36.0: **the default of 2026-12-07 stands**; a trial waits for
    #71879.
- **Defaults taken, 2026-12-27** (night n° 46's three questions; no answer in the chat by 02:00; the daily checks of
  12-25 and 12-26 at 13:03 asked none):
  - (1) Client v0.2.32: **no release**; `main` waits, with the test build `0.2.31+n46` and HUMAN_TESTS T16.
  - (2) Farm app farm-v0.0.71: **no tag**; it waits for the next farm release, with T14 part F.
  - (3) A sha256 pinned for each of the Farm app's Ollama and Python downloads: **filed in plans ▸ 4, not built**.
  - *Nothing said in the chat about closing the Farm app before 2026-12-27 02:00* (DECISIONS 2026-12-22 (2)): night
    n° 47 runs neither HyperFlare's many-people measure nor the farm-stop reproduction; they wait for that word.
- **Defaults taken, 2026-12-25** (night n° 45's five questions; no answer in the chat by 02:00, and the daily check of
  12-24 13:03 asked none):
  - (1) Client v0.2.32: **no release**; `main` waits, with the test build `0.2.31+n45` and HUMAN_TESTS T16 (made
    again the same night as `0.2.31+n46`, with the review of 2026-12-21's L8).
  - (2) Farm app farm-v0.0.71: **no tag**; it waits for the next farm release, with T14 part F.
  - (3) [COMFYQ_HANDOVER_PLAN](../plans/COMFYQ_HANDOVER_PLAN.md): **not built**; Open WebUI's ComfyQ tool stays ours
    (`comfyqTools.ts` through the farm).
  - (4) The one-job rule: **unchanged**; a computer whose cancel the farm cannot pass on is refused for up to an hour.
  - (5) [COMFYQ_FOLLOW_PLAN](../plans/COMFYQ_FOLLOW_PLAN.md): **not built**.
- **2026-12-23, the chat (16:57), by day: *"yes, I closed twinmotion and unreal, test Basalt now"*.** Basalt v0.11.0
  is measured again on the PRO 6000's live farm, the editors closed. The pin moves only if v0.11.0 holds the class
  rule as v0.10.0 does.
  - **Measured 16:58–17:03: it does not** (32 cold texts at once, 95th percentile of the first word: 5.06–5.29 s on
    v0.11.0 against 4.66–4.81 s on v0.10.0; RESULTS). So the 14:21 and 15:20 words to move the pin are void for
    v0.11.0: **the farm's Basalt pin stays v0.10.0**, and a later Basalt release is measured the same way first.
- *No question was asked in the chat after the 16:57 answer*: nothing to copy for night n° 45 (2026-12-24).
- **2026-12-23, the chat (15:20), by day: *"Cut a release of the client with the new mcp servers with OWUI 0.14.3 and
  all the new features I will test on other machines / yes to all, test Basalt on the PRO 6000 now"*.** This overrides
  the 2026-12-22 word that the client release waits until after the 23–27 consolidation.
  - **A client release now:** Open WebUI 0.14.3, the Twinmotion and Unreal switches, the ComfyQ picture edits through
    Open WebUI's Image switch, and the rest on `main`.
  - (1) **Basalt v0.11.0 tested on the PRO 6000 now** (the live farm); then the pin moves to v0.11.0, as decided at
    14:21.
  - (2) Unreal's screenshot shown only inside the collapsed *Explored* group: **left as it is**.
  - (3) The Twinmotion and Unreal switches **stay on** in the owner's Preferences.
  - (4) privacy.md keeps *"A picture made from text through the same switch sends only your request."*
  - (5) **Picture jobs follow ComfyQ's queue once the client ships 0.14.3** (no 280 s cancel), in this release.
- **2026-12-23, the chat (14:21), by day: *"yes to all, build the image edit plan and then act on it"*** (the four
  questions after the Basalt v0.11.0 test):
  - (1) **The farm's Basalt pin moves to v0.11.0**, after the same test on the PRO 6000 (Windows: it has not run
    there).
  - (2) **[OWUI_IMAGE_EDIT_PLAN](../plans/OWUI_IMAGE_EDIT_PLAN.md) approved, with its privacy.md line.**
  - (3) **Generation too:** Open WebUI's *Image* switch both edits a picture and makes one from text, through ComfyQ.
  - (4) **On whenever the farm offers ComfyQ**, with no Preferences switch; each chat's *Image* switch stays the
    person's.
- **2026-12-23, the chat (13:11), by day: *"yes, test Basalt v0.11.0 on spark-59f9"*** (the answer to the daily check's
  line: Basalt v0.11.0 is out, the farm pins v0.10.0, a bump is the owner's call). The test is on spark-59f9 only,
  installed by hand beside v0.10.0 (the farm's own *Update Basalt* fetches only the pinned release), measured with the
  same class bench as the morning's v0.10.0 run, then put back on v0.10.0 unless the owner says keep. **The pin bump in
  the farm's code is not part of this yes**: it is asked after the test.
- **2026-12-23, the chat (12:33), by day: *"yes to both, keep both pictures, build the unreal switch"*.**
  - (1) **A ComfyQ picture in Open WebUI may show twice** (the tool's own copy in a *View Result* block, and the line the
    model puts in its answer): both are kept.
  - (2) **[UNREAL_MCP_PLAN](../plans/UNREAL_MCP_PLAN.md) is approved, with its privacy.md line**; the Unreal Editor switch
    is built (the real test waits for UE 5.9 on the PRO 6000).
  - In the same message, a field note: generating in Open WebUI with the ComfyQ tool off ended in Qwen4 asking for an
    access token (FIELD_NOTES).

- **2026-12-23, the chat (12:04), by day: *"yes to both, build the twinmotion tool, build a plan for unreal mcp aswell"*.**
  - (1) **[TWINMOTION_MCP_PLAN](../plans/TWINMOTION_MCP_PLAN.md) is approved, with its privacy.md line** (what
    Twinmotion's tools answer goes to the farm's model, which keeps nothing); a session builds it and tests it on the
    PRO 6000's Twinmotion 2026.1 at a quiet hour.
  - (2) **When the owner's ComfyQ MCP runs on every ComfyQ machine, a plan hands LlmOnLan's ComfyQ tool over to it**
    (Open WebUI to the machines directly, a privacy path to change then); until then our tool stays.
  - (3) **A plan for Unreal Engine's MCP server in the editor** (Epic's *Unreal MCP in Unreal Editor*), as a tool like
    Blender's.
- **2026-12-23, the chat (11:02), by day: *"yes to all, tag farm-v0.0.70 and fix the picture now. I want the picture to
  come back in OWUI, check comfyQ state the mcp should be here"*.** The four questions of 10:43:
  - (1) **farm-v0.0.70 is tagged** from `main` (the test build `0.0.69+d1223a`, installed on the PRO 6000), and a
    session installs it on both Sparks.
  - (2) **A picture made through Open WebUI comes back in the chat, now** (not only inside the collapsed tool block);
    the owner's ComfyQ MCP should be there: read ComfyQ's state first (read-only: ComfyQ stays the owner's).
  - (3) **A *Restart Basalt* button** after *Update Basalt*: yes, a plan first.
  - (4) **A client waits before moving back** to a farm that restarted: yes, a plan first.
- **2026-12-23, the chat (09:07), by day: *"tag it, install the new versions on this machine and the two spark, run all
  the tests as a user using the software. You can close and open farm and clients to make all the tests you need. We
  need to polish the latest farm version and client version and fixes with small incremental builds"*.**
  - **farm-v0.0.69 tagged** (09:08, `a49dec4b`), without T14 part E's step 1 on this computer.
  - **Installed by the session:** farm-v0.0.69 on the PRO 6000 and on both Sparks (this overturns the 08:59 entry's
    farm-v0.0.68 for spark-59f9), and the client test build on this computer.
  - **For this run, the session may close and open the Farm app and the clients** (the PRO 6000's included), to run the
    open HUMAN_TESTS as a person would, the ComfyQ ones with their real jobs (one short job a path, nobody's job
    cancelled or passed).
  - **Small incremental builds:** client and Farm app test builds, installed here, for the fixes found. A tag or a
    release after farm-v0.0.69 still needs the owner's word.
- **2026-12-23, the chat (08:59), n° 44's four questions: *"yes to all, T14 part E is a pass; I am working on an mcp for
  comfyQ, it will arrive soon"*.**
  - (1) **farm-v0.0.69: the go**, after T14 part E. `main`'s farm is the test build `0.0.68+n44b`'s (farm-v0.0.68 and
    the gate that fetches nothing, with its 1 GiB ceiling). T14 part E: a pass, in the owner's words. Read by the
    session at 09:00: the Farm app running on the PRO 6000 is still `0.0.67+n42` (started 2026-12-22 09:24, before the
    test build existed; its `seats.js` has no `lol_remote_media`), so part E's step 1 did not run on this computer, and
    its steps 2 and 3 pass on the old farm too. **Not tagged yet:** asked in the chat at once whether to install the
    test build first or to tag without it.
  - (2) **The live farm is stopped by the owner, not by a session** (the recommended (A)): the owner closes the Farm app
    before the night session of 2026-12-27 (02:00) and says so in the chat; that session runs HyperFlare's many-people
    measure and the reproduction of the farm's stop of 2026-12-21, then tries to start the Farm app again at its end
    and, if that is refused, says so (the farm stays closed until the owner opens it).
  - (3) **A plan first:** hiding the Computer tool's two ComfyQ prompt tools (`comfyq_models`, `comfyq_prompt_guide`)
    in Open WebUI while the farm's ComfyQ plugin is on. No code before the plan is approved; until then T13 part C's
    "switch on only ComfyQ" stays.
  - (4) **spark-59f9 may be updated by a session over SSH:** its Farm app to farm-v0.0.68 (as asked; farm-v0.0.69
    only with the owner's word), its config and log copied first, never sudo; then *Update Basalt* in its panel
    and its 16 seats measured again.
  - In the same message: **the owner is building an MCP server on ComfyQ's side** ("it will arrive soon"). ComfyQ stays
    the owner's (2026-12-21: do not touch it); our ComfyQ tool and the plan of (3) wait to see it before any change.
- **2026-12-23, the two questions of the 17:25 answer (the evening of 2026-12-22): no answer, defaults taken, 2026-12-23.**
  - (1) A picture made by an earlier ComfyQ job as the next job's input, in Open WebUI's ComfyQ tool (COMFYQ_PLAN
    item 5, way (a)): *default taken*, **written in the plan, not built**.
  - (2) Our ComfyQ tool reading a picture attached in Open WebUI with the person's own session (way (b), an exception
    to the 2026-11-05 rule: no new call into Open WebUI): *default taken*, **not built**.
- **2026-12-22, the chat (17:25), the ComfyQ privacy line: *"yes change the privacy line"*.** `privacy.md`'s ComfyQ line
  covers LOL Vibe's *Generate* and Open WebUI's *ComfyQ* tool (the model writes the prompt and books when the person asks),
  in the wording proposed at 17:10. In the same message: *"why when I attach and image to the caht it cannot be sent to
  comfyQ card as an ingredient ? I want to build an mcp comfyQ side for each machine serving. Would it help ? What should we
  do to enable this ?"* (answered in the chat; COMFYQ_PLAN).
- **2026-12-22, the chat (16:48), where ComfyQ generates:** *"I do not want to generate in lol vibe, but in OWUI with a
  tool call : that is what I asked you"*: COMFYQ_PLAN step 4 (question 5's default, LOL Vibe, overturned).
- **2026-12-22, the chat (09:33), n° 43's four questions: *"yes to all, T14 part D is a pass."***
  - (1) **farm-v0.0.68 is tagged** (the go): `main` with the H1 fix, so it also carries the ComfyQ address field of
    night n° 43. HUMAN_TESTS T14 part D passed on the test build `0.0.67+n42`.
  - (2) **Open WebUI 0.14.3 reaches the Mac with the client release after the consolidation** (the recommended (A)):
    then *Check for chat-engine update* on the Mac and a one-minute test. No laptop gets the folder by hand now.
  - (3) **The farm refuses a picture or a file named by a web address, for every engine** (the gate, the fix of M5's
    llama.cpp item): a session may build it, with its test. It goes in the farm release after farm-v0.0.68, not in it.
  - (4) **HyperFlare and NVIDIA's Qwen4 FP4-Local core may be downloaded on the PRO 6000** beside the live farm (about
    30 to 34 GB), after the release, its many-people mode measured first.
  - In the same message: *"But I do not have generation possibilities with comfyQ, I have the service enabled in the
    farm, but it does not work in the client."* (a field note, answered there).
- **2026-12-22, the four questions of n° 42's final message (the evening of 2026-12-21): no answer, defaults taken, 2026-12-22.**
  - (1) One more test job on a ComfyQ machine, to watch the picture come back into LOL Vibe: *default taken*, **no
    job**.
  - (2) spark-59f9's Basalt v0.10.0: *default taken*, **it waits for farm-v0.0.68** and its panel's *Update Basalt*
    (no hand update over SSH).
  - (3) A client test build with Open WebUI 0.14.3 for a laptop and the Mac: *default taken*, **on the 23rd**.
  - (4) The session installing the test build `0.0.67+n42` on this computer's farm, running T14 part D itself and
    tagging farm-v0.0.68: *default taken*, **the tag waits for the owner's own test and go**.
- **2026-12-21, the chat (16:29), n° 42's five questions: all yes.**
  - (1) **Muse Glimmer 1.5 is shown in the panel's Basalt switch** (*"=> yes"* to *"show it if everyone who would
    use it is an adult"*). Meta's line (*"not intended for individuals under the age of 18"*) stays on screen beside it,
    as Nano's licence note does: other schools install this farm.
  - (2) **The H1 fix ships in a farm-only release** (*"yes farm only release"*), not after the 27th. The release
    script tags from `main`, so the tag carries every farm and Farm app change since farm-v0.0.67: the session lists
    them in the RELEASE READY line, gives the owner the test build first, and tags on the owner's go. The fix itself stays off
    `main` and `night` until that push.
  - (3) **One real test job on a ComfyQ machine:** *"yes"*. On AN-A6000, its 39-second picture model, a prompt that
    says it is a test; ComfyQ's queue respected (no priority), nothing of anyone else's cancelled.
  - (4) **spark-59f9's Basalt moves to v0.10.0 and its 16 seats are measured again:** *"yes"* (loading and
    installing on that Spark for this run; never sudo; its config and log copied first).
  - (5) **[OWUI_COOKIE_PLAN](../plans/OWUI_COOKIE_PLAN.md): built, the pin moved, and a port chosen at random per
    install** (finding M4): *"yes plan and move and apply the plan"*. The plan's two questions are both answered by
    it. The code lands first on 0.14.0 with its release check; the pin moves after, alone (invariant 5).
- **2026-12-21, the chat (12:22), the four questions of 12:05, the holidays, and three asks.** *"1, yes; 2, no do not
  touch comfyQ (I have an agent building it) - if you want something change you need to explain it to me I will
  weight, but basically we cannot take a priority to other comfyQ jobs - that means we will have to inform the user
  about it's place in the queue. 3, yes you can even do it right now. 4, yes."*
  - (1) **`privacy.md` gets the ComfyQ line** proposed in [COMFYQ_PLAN](../plans/COMFYQ_PLAN.md): the prompt, the
    attached files and the name *LlmOnLan* go to the chosen ComfyQ machine, which keeps them until its operator clears
    them and shows the start of the prompt to the network while the job runs.
  - (2) **ComfyQ is not touched** (the owner has an agent building it). A change we would need is explained to the
    owner, who weighs it. **A job from LlmOnLan takes no priority over other ComfyQ jobs: the person is told its place
    in the queue.** So booking goes through what ComfyQ offers today (its Socket.IO events), from our side only.
  - (3) **The Spark measurement, now:** 16 seats through a Spark's own farm at 524,288 tokens, over SSH, loading that
    Spark; new setups get 16 if it passes.
  - (4) **[BASALT_SETTINGS_PLAN](../plans/BASALT_SETTINGS_PLAN.md) approved:** Basalt's window, seats and pictures
    from the panel.
  - **Defaults taken** (said at 12:05 with no objection): one name for everyone (`LlmOnLan`) on ComfyQ, **the farm
    relays** what goes to ComfyQ (it passes it on and keeps nothing), the toggle in LOL Vibe.
  - **Taken without asking (12:30):** the held-back patch of review H1 stays off `main` and off `night` until a release
    is about to carry it (the 23rd–27th consolidation moves the release past the 22nd); night n° 42's objective is
    replaced so that it does not apply it (n° 41's summary). Asked in the chat the same hour.
  - **The holidays:** *"it's holliday time so no students or user are here we are basically free to run whatever we
    want. I wan to use today and tomorrow to developp new features. And from the 23, 24, 25, 26, to 27 we need to
    test, consolidate, document etc. to have something clean and robust."* So 21–22 December: new features; 23–27:
    tests, consolidation, docs. The farms may be stopped, restarted and reconfigured for the work in that time (the
    owner's *"free to run whatever we want"*; the session's reading: the farm people use included, each change said
    in the summary and put back by the 27th).
  - **Asks:** *"I find the plan capacity to detailed I need more macro informations first then details to explain the
    macro. In basalt we need to be able to have button to switch models. I would also like you to create better
    recommandation per models. You can start workin right now, keep me in the loop."*
- **2026-12-21, the chat (11:19), the five questions of 05:18 (n° 41's).** *"1, yes; 2, yes but I dont really want a
  signin, we don't really need one the way we work, 3, yes; 4, yes;"*
  - (1) **The tags wait one night.** Night n° 42 puts the high finding's fix and the three other patches on `main`,
    makes both builds again with every check, and the owner tests once. No tag without the owner's go.
  - (2) **The plan may be written, and it holds no sign-in:** *"I dont really want a signin, we don't really need one
    the way we work"*. Open WebUI stays without a login. The plan says what replaces the client's wait for the
    token on Open WebUI 0.14.2 and later, the three settings writes and the release check's sign-in. The session's
    reading, the owner's to overturn: the review's first direction for finding M4 (Open WebUI's login turned on,
    the client signing its own window in) is **out**; what the plan may still propose for M4 is the lesser one (a
    port chosen per install) or nothing. Nothing is built before the owner reads the plan.
  - (3) **[SIDECAR_ENV_PLAN](../plans/SIDECAR_ENV_PLAN.md): approved.** Open WebUI gets only the variables a program
    needs, by name; the contract's line changes with it.
  - (4) **The farm starts Basalt again when it stops by itself**, as it does vLLM, with its test (this replaces
    BASALT_ENGINE_PLAN's *a crash marks the engine down*).
  - (5) The farm's leftover Ollama: **no answer**; the default is night n° 42's to take at 02:00 (it stays as it is).
- **2026-12-21, the chat (11:19), a report and the farm's capacity plan.** *"I want you to do a html reports of the
  tests you cover and update the plan capacity we have in the farm with the new data and new recommendation. Aswell
  as new recommandation fo the use case / presets we have (balanced, documents, vibe and computer)."*
- **2026-12-21, the chat (11:19), ComfyQ.** *"I would also like you to start working on discovering comfyQ machines
  on the network. https://github.com/b2renger/ComfyQ It should be a toggle activable in the ui and in the farm
  backend to allow us to generate with comfyQ. When the user activates the tool and ask to generate, the model should
  list the models served by comfyQ. When the user chooses a model, we should answer with a small text explaining the
  basics and the prompt guides; and tell the user what it needs to provide and in which order. Then the user can
  attach files and write the prompt to start the generation."* A feature the owner asks for; its plan comes first
  ([COMFYQ_PLAN](../plans/COMFYQ_PLAN.md)), with the line of `privacy.md` it needs (a prompt and attached files go to
  a ComfyQ machine on the network) put to the owner before anything sends.
- **2026-12-21, the chat (11:06), Cascade 3 and Nemotron 4.** On the line that the watch had found NVIDIA's
  Nemotron-Labs Cascade 3 (a coder of Glimmer's size) and had not measured it: *"for me it has no vision module, and
  nvidia will release nemotron4 soon I think"*. The session's reading, the owner's to overturn: **Cascade 3 is set
  aside**, for the lab's coder seat as for a farm's list: not downloaded, not run on the lab's tiers, with or without
  a GGUF. **A model that takes no pictures is not queued for a measurement** (the rule of 2026-12-18, applied to the
  watch: one line that it exists and is blind, nothing planned). **At NVIDIA the watch looks for Nemotron 4**
  (announced 2026-12-01, Super first in early 2027, no weights on the Hub this day). Checked the same hour: Cascade
  3's own files have no vision part ([TOOL_UPDATES](../research/TOOL_UPDATES_2026-12-21.md)).
- **2026-12-21, default taken (02:00), the five questions of 2026-12-20 13:16 (n° 40's), no answer:**
  - (1) The release: **no tag**. Client v0.2.31 (the test build 0.2.30+n39.2) and farm-v0.0.68 (0.0.67+n40) wait on
    `main` for HUMAN_TESTS T13 part C, T14 part D and the owner's go.
  - (2) Open WebUI's security releases (0.14.1 to 0.14.3): **the pin stays 0.14.0**; no plan is written and nothing
    is built for the client without its token.
  - (3) Muse Glimmer 1.5: **nothing more is done with it**; its pack is kept; spark-2cb5 stays on Mistral 5 Nano,
    1 seat.
  - (4) [VIBE_RUN_PLAN](../plans/VIBE_RUN_PLAN.md) (LOL Vibe's agent running its code): **the plan waits**, its
    step 1 included.
  - (5) [CODING_LAB_PLAN](../plans/CODING_LAB_PLAN.md) step 8 (a tier of larger tasks): **not built**; DeepSeek's
    260 GB pack stays on `F:\lol-coding-lab` until the owner answers.
  - Taken in night n° 41 (2026-12-21, 02:00 on), without asking, no message from the owner: the review that n° 40
    owed, then, its file written, **the review's small findings fixed as work approved in advance** (a blind model by
    its Hub name, a sketch's wrong line, Open WebUI's inherited environment, one in-app sentence, two test
    scripts), each with its test; **both test builds made again as 0.2.30+n41 and 0.0.67+n41** with every release
    check run again, and HUMAN_TESTS T13 part C and T14 part D pointed at them (the n39.2 and n40 installers stay in
    `dist`); scratch farms started and stopped beside the live farm on a Monday night with 0 clients (a vLLM 0.33.0
    on Qwen3.6 at a third of the card, 81 GB at the most; the live farm never touched); four profiles the release
    check kept in the temp folder removed, each junction unlinked first. Not done without the owner: `privacy.md`
    (one stale line, proposed), anything about Open WebUI's login (a plan is asked for).
  - **The same night, 04:38:06: the PRO 6000's Farm app reopened through Explorer** (the night rule of 2026-12-02:
    start and stop only), after I found the farm people use down at 04:35:59. It had gone down at about 04:28,
    during a load test of mine (28 busy processes for a flaky test); 0 clients; healthy again at 04:39:05 and equal
    to the start's read at 04:41:50 (DEVLOG). **Left alone, for the owner:** an Ollama of the farm's own runtime,
    left running by the instance that died (started 04:28:30), which the reopened farm uses and says it did not
    start; I did not start it, so I did not stop it.
  - **The same night, 05:15: a high finding's patch held out of this public repository** (the review's H1: one
    request with no password ends a farm's process; every released farm). The default of 2026-12-01 applied: the
    review names the finding and its fix, not the way in; the tested patch is on the development computer with the
    session's notes until it goes on `main` with the release work. **And question 1's default turned round:** with
    no answer, night n° 42 puts that patch and the three others on `main` and makes both test builds again, in
    place of leaving the n41 builds untouched (no tag either way without the owner's go).
- **2026-12-19, the chat (17:55–20:39), the coding lab.** In the owner's words:
  - 17:55: *"Try Unsloth's Nano GGUF on the A6000PRO with llama.cpp"*. 19:44: *"we could also benchmark and consider
    muse glimmer 1.5 especially for coding"*. 19:48: *"we want to bench glimmer against nano mistral, if nano mistral
    runs on basalt and muse aswell we can compare."*
  - 20:04, **the aim**: *"I am looking to run a near frontier model for local coding … I have a lab and I would like
    to test local coding to the better level we can to compare to claude. But I also need to keep the possibility to
    serve smaller models to people for basic research and coding."*
  - 20:15, **the mandate for this run** (until 2026-12-20 14:00): *"yes write the near-frontier coding lab plan; You
    can run continuously to work on all this, you need to commit, document, and test … You can extend the coding
    bench. We need to test nano, qwen4, glimmer1.5 on the A6000 pro and on the sparks. We need to test deepseek on the
    A6000. I would like a report on all those tasks which should have a tl;dr."*
  - 20:15, **what the school needs, standing**: *"Remember we are a design school, we want to server small groups of
    users or a class of 30 at least, through LRM and AI assisted coding in specifics domain. We also like tool calling
    and blender mcp."* A model or an engine is judged on a class of 30 at least, on coding in the school's own
    domains, on tool calling and on Blender through MCP.
  - 20:25: *"you can access the sparks via ssh to make the tests"* (the yes for stopping, loading and installing on
    both Sparks for this run; no sudo). 20:39: *"blender is running on this machine, you can use it"*.
  - 20:48, on LOL Vibe's agent never running its code: *"maybe we should add this possibility"*. A direction, not a
    go: it is measured in this run (the same model with and without a tool that runs code) and written as a plan for
    the owner's yes, because it runs model-written code on a person's computer (IDE_PLAN §5 C: *after a measured
    sandbox review and the owner's decision on a shell*).
  - 21:27: *"Compare the results of our local models with claude sonnet but also with claude opus"*. The yes for
    Claude Code runs on the account this computer is signed in to, for the comparison: Sonnet and Opus on the lab
    tier (three runs each) and once on the five tasks and the 21 design tasks; their cost is in the report.
  - What the session took from it without asking: the PRO 6000's farm stays closed for the tests (a Saturday night and
    a Sunday morning: the weekend rule), the night's review session (n° 40) moves to the next night, DeepSeek's 260 GB
    pack goes to `F:\lol-coding-lab\` (not the farm's own folder). The five questions of 2026-12-19 04:51 have no
    answer yet: their defaults hold meanwhile (no tag, Nano stays the Sparks' playground, EXTERNAL_PICTURES_PLAN
    waits, spark-2cb5 keeps 1 seat, the Nano pack is kept).
  - Taken on 2026-12-20 between 02:00 and 05:51, without asking (the mandate running, no message from the owner):
    the 02:00 cron's session **is** this run (its summary is `2026-12-19-n40.md`, and the review that n° 40 owed is
    the next session's objective); three more Claude runs on three new tasks, under the 21:27 yes for the comparison
    (10.71 $; Claude's runs for the lab: 83.70 $); the PRO 6000's queue reordered so DeepSeek loads first; spark-2cb5's
    own Nano engine stopped from 03:31 for its repo tiers and started again as it was by the job's last line;
    spark-59f9 loaded with a second model beside its farm's own (Glimmer, then Qwen4 on Basalt v0.10.0), the farm
    never touched; two bugs fixed as work approved in advance, each with its check (the panel's speed for Basalt, read
    from the wrong counter; the bench harness ending the task after one it had cut).
  - Taken on 2026-12-20 between 05:51 and 11:10, without asking (the same mandate, no message from the owner): the PRO
    6000's queue reordered three times as the runs came in (DeepSeek's repo tier ahead of the class models' second
    passes; Nano's second pass on this card dropped); **two measures the plan did not name**, both on the school's
    yardstick of a class of 30: a class of 28 chatting while four people code on the same engine, and two engines
    loaded together on the one card (Qwen4 for the class, Glimmer for the coders), each from the session's scratch
    folder with the farm closed; spark-2cb5's own engine stopped once more (08:30–08:47) to run two voided runs again,
    and started again as it was; the day's watch of releases done at 07:47 in place of the night's; no new Claude run
    (the total stays 83.70 $). The card is the farm's again at 12:45 at the latest, whatever is still running.
  - Taken on 2026-12-20 between 11:10 and 13:15, without asking (the same mandate, no message from the owner): the
    card given back at 12:14, when the last run ended; **the PRO 6000's Farm app opened again at 12:15**, as it was
    closed, by its window; **the Farm app's test build made again as 0.0.67+n40** so that it holds the panel fix of
    02:41, and HUMAN_TESTS T14 part D pointed at it (0.0.67+n39 stays in `farm-app\dist`); the release check run
    with its files (12:48–12:53: two scratch farms and a vLLM on Qwen3.6 beside the live farm, 82 GB of the card at
    the most, all stopped after); a fault of the
    rehearsal and release-check scripts fixed (a sidecar path written `C:/…`); a 1.1 GB folder that the failed
    rehearsal run had made in the temp folder removed; **an Open WebUI 0.14.3 sidecar built in the scratch folder**
    (from PyPI, by a copy of the build script; the repository's pin stays 0.14.0) and the release check run on it,
    to measure what the security releases change for the client (the next session's side task, taken early).
- **2026-12-19, default taken (02:00), the four questions of 2026-12-18 19:28, no answer:**
  - (1) The release: the next session prepares farm-v0.0.68 (the blind models out, refused at Add and take-over) and
    client v0.2.31 (the pill panel, with night n° 38's five client patches applied and tested) as builds to test, and
    asks for the owner's go before anything is tagged.
  - (2) The pill: the panel it opens is what was cut (fixed 2026-12-18); a screenshot from the Mac if it is the line.
  - (3) The panel's rename fields stay (they change only the id chats use) while the menu shows the real names.
  - (4) spark-2cb5 keeps the hand-started Basalt Nano (1 seat) until the owner says otherwise.
- **2026-12-18, the chat (18:45), the two questions of 18:36 and the pill.** *"1, yes remove the blind models"*: the
  vLLM library loses Nemotron 3.5 Lightning and Flint (the two `vision: false` entries), and nothing a farm lists or
  recommends is blind. (A server set by hand, `external.vision` false by default: the question was asked with it, but
  turning it on without checking the server would show people LiteLLM's raw error; it goes to the plan.) *"2, for the
  names I just want the real names of th models and checkpoint versions"*: what people see is the model's real name and
  its checkpoint version (this replaces MODEL_NAMES_PLAN's rule that a typed name shows as typed). *"The pill
  information is often truncated we should improve that"*: the panel the pill opens shows its lines whole (built the
  same evening, for the next client release).
- **2026-12-18, the chat (18:29), pictures for every model.** *"We should definitely have vision whatever the model,
  the farm etc. People expect it. I noticed when using qwen4 that the model name was nemtron in the interface"*: a
  farm's model takes pictures, whatever the model and the farm (how, for a blind model: a plan, in the plans' *2.
  Next*). The name: both Sparks back to the default `assistant`, so Open WebUI shows the model's own name; the panel's
  missing name field on Basalt filed beside it.
- **2026-12-18, the chat (16:08), the Sparks as Mistral 5's playground.** *"It is me being connected at several place
  so it does not matter. Can you serve mistral nano and qwen4 on each spark with basalt so I can use them to feel the
  difference"*: the yes for that run on both Sparks. spark-59f9's farm switched to Qwen4 on Basalt; spark-2cb5's farm
  pointed at a Basalt built from PR #3023 serving Nano (started by hand: 1 seat, no pictures, seat hold 60 s), its
  config before kept in `~/lol-session-mistral5/lol.config.before-nano.json`. The first sentence answers the question
  of 16:02 about the PRO 6000's one client at 16:00: it was the owner. Not read as a yes to stop the live farm by day
  (Nano has no engine there yet anyway: MISTRAL5_PLAN step 4).
- **2026-12-18, the chat (12:12), MISTRAL5_PLAN approved.** *"Ok we need to be active about this to be able to test as
  soon as possible, basalt is fast and promising we won't put everything into it, but it may be a good playground."*
- **2026-12-18, the chat (11:44, 11:45), client v0.2.30.** *"I still have the pill issue on mac os, the pill is orange
  and says "no server""* (the Mac on v0.2.29: the fix was on `main` only), then *"yes tag the 2.30 please"*: client
  v0.2.30 tagged at 11:46 (the pill fix alone; the five client patches go to the next client release).
- **2026-12-18, the chat (11:26).** *"Ok the second spark (59f9) should be good. Yes you can do T14 B over ssh on both
  spark actually, I can already give you the yes for the switching to basalt"*: T14 part B run by a session on
  spark-2cb5 and spark-59f9 over SSH, its switch to Basalt and back included (the yes for that run).
- **2026-12-18, the chat (10:22, 10:28).** *"tag now and test via ssh"*: farm-v0.0.67 tagged before T14 part C, and
  tested on spark-2cb5 over SSH (the yes for that run: the Spark's Farm app updated and restarted, 0 clients). *"ok
  spark-59f9 should be configured aswell"*: its config entry written; its key refused (its side to check).
- **2026-12-18, the chat (09:34), night n° 38's two questions.** *"1, yes. 2, yes. Tell me when the builds are ready
  so I can test them. I will set the ssh connection"*:
  - (1) **Yes:** a session runs the Spark's llama.cpp build from `night` (`gh workflow run build-llamacpp-arm64.yml
    --ref night`), which publishes the prerelease `llamacpp-b13368`.
  - (2) **Yes:** farm-v0.0.67 (llama.cpp b13368, vLLM's flag gate, proof for the model only) is tagged after T14 part C
    on the test build 0.0.66+n38.2 and the Spark's build.
  - The owner sets up the SSH connection to the Spark ([SPARK_SSH](../SPARK_SSH.md)); what a session may do over it
    still waits for the owner's word on that file's proposal.
  - 09:59, the owner: step 5 asked for a password. The session found step 4's `config` missing (the key was never
    offered), wrote it with `AddressFamily inet` (the name also resolves to IPv6, which `from=` would refuse), and
    step 5 passed at 10:00: **`ssh spark-2cb5` works** (aarch64, GB10 12.1, driver 580.196.07). The proposal's rules
    hold until the owner says otherwise: read without asking; stop, load or install only with a yes for that run.
- **2026-12-18, default taken (02:00), the questions of 2026-12-17 by day, no answer:**
  - *"May I tag client v0.2.30?"* (17:18, the pill fix): **no tag**; the fix waits on `main` for the owner's go.
  - SPARK_SSH's proposal of what a session may do over SSH: **nothing yet** (no SSH is set up); the proposal stands
    until the owner says *"ssh spark-2cb5 works"* and answers it.
- **2026-12-17, the chat (16:45, 16:51), the Mac's pill.** *"What about a new client to fix the pill ?"* then *"The mac is
  connected, and the pill says "No server" orange, but I can talk with qwen4"*: the cause found (the farm in use never
  polled) and fixed on `main`, tested end to end (FIELD_NOTES, DEVLOG).
- **2026-12-17, the chat (16:42), the Spark's Farm app.** *"Yes you can tag and publish a new farm version for the
  spark"*: farm-v0.0.66 with Basalt's setup from the panel (BASALT_SPARK_PLAN), tagged on that go.
- **2026-12-17, the chat (16:27), SSH to a Spark.** *"On your question 3 yes, we should be able to reach a spark via
  ssh, can you write a documentation on how to set this up"*: [SPARK_SSH](../SPARK_SSH.md) written; what a session may
  do over it waits for the owner's word on its proposal.
- **2026-12-17, the chat (16:05), Basalt on the DGX Spark.** *"I want you to build the spark version so I can test"*:
  [BASALT_SPARK_PLAN](../plans/BASALT_SPARK_PLAN.md) approved. Its questions 2 and 3 unanswered, so the session takes
  the plan's recommendations: the 4-bit pack on the Spark, and the Spark step is the owner's test.
- **2026-12-17, the chat (13:35).** *"Why basalt is not available on the dgx spark when I run 0.65. I would like for it
  to be available"*: BASALT_SPARK_PLAN written.
- **2026-12-17, the chat (09:36).** *"I want you to publish the farm 65 and the client 29"*: both released that morning.
- **2026-12-17, default taken (02:00), n° 36's three questions, no answer:** Basalt's window in class stays 524,288;
  BASALT_SETTINGS_PLAN is not built (the config file stays the only way); LOL Vibe and the coding agent stay at 256k.
- **2026-12-16, the chat (21:27), session n° 36 starts by evening.** *"Check all this and fix up things with the new
  basalt inference engine, run tests etc and fix. Yes you can close the farm, restart it, open a client click and run
  test on it. I think we could have very interesting new things for a release tomorrow morning. You can start now and
  run through"*: the Farm app may be closed, restarted and tested with a client tonight; a release is the owner's
  intent for the morning (a test build and RELEASE READY, the tag on the owner's go).
- **2026-12-16, the chat (16:58), the Farm app release.** *"ok I want you to commit tag release a new version so that I
  can test basalt"*: farm-v0.0.64 tagged at 17:00, before T14 (the owner tests on the release); the "ok" answered the
  setup question, and Basalt's block was written at 17:50 on the owner's permission.
- **2026-12-16, the chat (21:17), Basalt's context.** *"Qwen4 on basalt works well. I cannot seem to be able to analyse
  images in OWUI with the model. PDF works. But I think we need more context, 64k is short when working with almost
  anything, how far can we go ? i'd say we would need at least 512k (default) and we should be able to push to the full
  to 1M even if it means reducing the number of seats."* The direction: 512k by default on Basalt with Qwen4, 1M
  reachable, seats may drop for it.
- **2026-12-16, the chat (13:56–14:00), Basalt as a farm engine.** *"No need to comment, I think the cached behind the
  farm is fair enough from our standpoint. Lets try to run basalt as an alternative new engine now and its tests, before
  tonight (it should be mentionned in plain text in the farm that it runs only on blackwell)"*.
  - **No comment** on Basalt's PR #1622; nothing is posted.
  - **Privacy:** Basalt's in-memory request monitor, behind the farm, is acceptable to the owner (*"cached behind the
    farm"*). [privacy.md](../context/privacy.md) says so, with its conditions.
  - **Basalt becomes a farm engine,** with *"runs only on NVIDIA Blackwell"* in plain words in the farm.
  - Then, asked in the chat at 13:59 (two choices): **"Today, stop the farm"**: Basalt is measured on the whole card
    this afternoon, with the Farm app stopped for about 2 hours. **"In farm-v0.0.64"**: the Basalt engine is built on
    `main` now; T14's test build is remade with it and T14 gains a Basalt step.
- **2026-12-16, the chat (13:13), on the Basalt study.** **"1, yes. 2, yes, show me the text first, 3, yes whenever"**:
  - (1) **Yes:** a session downloads Basalt (the Windows release, 91 MB) and its 8-bit Qwen4 pack (61.9 GB) and
    measures it as the farm's `external` engine on a scratch farm with the usual benches.
  - (2) **Yes, the text first:** an issue on Basalt asking for a switch that turns its request monitor off; the
    session shows the owner the text, and posts nothing before the owner's word on it.
  - (3) **Yes, whenever:** a vLLM **trial root** may run a preview (a release candidate, a nightly wheel, a model's
    own image) **for measurement only**, never for the farm people use. This replaces the default taken
    2026-12-05 (*no nightly*) for trials. The GPU rules stay: by day nothing that does not fit beside the live farm.
  - **On Basalt's request monitor:** *"the model keeps it, not the farm, when the model is rebooted or put down
    nothing stays right ? for me it look more like cache than data retention. We could try it beside vllm, ollama
    and llama cpp"*. Basalt is to be tried beside the three engines.
  - **llama.cpp:** *"The farm's own llama.cpp is too old for Qwen4. => we should update llamacpp then"*: the farm's
    llama.cpp pin moves to a build that serves Qwen4, with its tests.
- **2026-12-16, the chat (10:59), answering n° 35's four questions.** **"1, after the tag. 2, yes. 3, yes. 4, yes."**
  - (1) The page check's WebRTC fix (review M1) lands **right after v0.2.29's tag**, with L2 and L4, then a client
    test build.
  - (2) **Yes:** a night session downloads `nvidia/Qwen4-35B-A3B-NVFP4` (46.9 GB) into WSL's scratch models folder,
    checked file by file against the Hub, so vLLM's Qwen4 trial can try it beside Qwen's FP8.
  - (3) **Yes:** a session deletes the `lol-rehearsal-*` folders past rehearsals left in `%TEMP%`, each junction
    unlinked first.
  - (4) **Yes:** [PROVEN_NAMES_PLAN](../plans/PROVEN_NAMES_PLAN.md) is built as written, after farm-v0.0.64's tag.
  - Then: study [Basalt](https://github.com/jesdga95/basalt) and Unsloth's Qwen4 page (MTP, GGUF and NVFP4 builds)
    for the stack: speed, seats, quality. The owner: *"I find that vllm is lagging behind in terms of adopting new
    models but it is our go to way to serve a lot of user … I would like to be able to follow more closely the
    latest open weights results"*.
- **2026-12-16, the chat (08:55).** **"Internet was down, start the session now, begin by checking vllm and qwen4"**:
  the night of 16 December did not run (its cron prompt fired at 02:00 with no internet). Session n° 35, the
  fifth-session review, runs by day from 08:55 to 13:55, and opens with the Qwen4 watch
  ([TOOL_UPDATES_2026-12-16](../research/TOOL_UPDATES_2026-12-16.md)). By day the farm people use keeps serving.
- **2026-12-15, the chat (08:38), answering n° 34's question.** **"1 yes"**: the next Farm app, **farm-v0.0.64**, is
  released after night n° 35's review (16 December), as recommended. It brings MODEL_NAMES, the Ollama load signals
  with the meter fix, and Qwen4 in the capacity catalog and `AGENT_PROVEN`. The review checks that work first; then a
  session makes a Farm app test build and writes its 5-minute human test. The owner tests it and says go before
  `main` is pushed and the farm is tagged (the release rule stands). Client v0.2.29 still waits for T13.
- **2026-12-14, the chat (11:48), answering n° 33's five questions.** **"1 yes 2 no 3 yes 5 yes"**, then: **"For now
  the arduino and esp32, should be marked as untested. We will not test them right away. We need to focus on the chat
  and the purely digital part (owui, lol vibe and computer) our priority will be to test qwen4 and adapt our recipes to
  it."**
  - (1) **Yes:** client v0.2.29 is tagged once T13 passes on the test build 0.2.28+n33; a session tags it on the
    owner's word that T13 passed. T13's board step is no longer part of it (boards untested, below).
  - (2) **No:** the `devices` skill never teaches a page to read an ESP32 over `ws://`; boards go through the
    Computer's boxes. Not asked again.
  - (3) **Yes:** a session may install `arduino-cli` and its AVR and ESP32 cores into its scratch folder, but not now:
    hardware comes after the digital work and Qwen4.
  - (4) **No answer:** *default taken, 2026-12-14*: the Sparks stay as they are; no tokens.
  - (5) **Yes:** [MODEL_NAMES_PLAN](../plans/MODEL_NAMES_PLAN.md) is approved: the gate names only its own default
    `assistant`, a name the operator gave shows as given in Open WebUI's menu. Farm, the next Farm app.
  - **Boards untested:** every Arduino and ESP32 part (the `devices` skill, `docs/examples/arduino`, the Computer's
    Send and Receive by USB and over the bus) is marked *untested on a board* in the docs and the tests; no session
    asks for a board test until the owner says.
  - **The focus:** the chat and the purely digital part, Open WebUI, LOL Vibe and the Computer. **The priority: test
    Qwen4 and adapt the recipes to it** (the farm's model lists, presets and the skills' and benches' settings).
- **2026-12-14, the chat (08:32–08:33).** **"failed to authenticate is resolved start the session now"**:
  - The nights of 12, 13 and 14 December did not run. Their cron prompts fired, and so did the daily checks of 12 and
    13 December, but Claude Code could not authenticate; the computer did not restart.
  - Session n° 33 runs by day, from 08:33 to 13:33.
  - Then **"check for qwen4 vllm support online for the latest news"**: done at 08:34
    ([TOOL_UPDATES_2026-12-14](../research/TOOL_UPDATES_2026-12-14.md)). No vLLM release serves Qwen4 yet; `main` and
    the nightly image do.
- **Default taken, 2026-12-12** (n° 32's question 1, no answer by 02:00): **client v0.2.29 is not tagged**; it waits
  for T13 and the owner's go. A go now needs a new test build that holds `main`'s `HEAD`, if new client code lands
  after n° 32's build.
- **Default taken, 2026-12-12** (n° 32's question 2, no answer by 02:00): the Farm app's **Launch at login stays off**
  on the PRO 6000; a session never changes it.
- **No answer yet** (asked in the chat on 2026-12-11 after 12:20): **the two Sparks' panel tokens**. Qwen4 on the
  Sparks waits for them, and a session never fetches them another way.
- **2026-12-11, the chat (12:20).** After the session wrongly reported that Ollama had no Qwen4 (corrected 11:45):
  **"put qwen4 on the sparks with ollama, and be sure to check for vllm support everyday"**. (1) Both DGX Sparks serve
  `qwen4:35b-a3b` on their Ollama engine (Ollama v0.40.21, the Farm app's pin, serves it): `spark-2cb5` already runs
  Ollama; `spark-59f9` moves from vLLM (Qwen3.6) to Ollama. Done through each farm's panel API with its admin token.
  (2) **vLLM's support for Qwen4 is checked every day:** by every session (the watch), and by a daily check of its own
  at 12:30 (a cron in the open session), written in that day's TOOL_UPDATES; a release that serves it becomes the next
  session's objective (plans ▸ 1. Now).
- **2026-12-11, the chat (09:19).** After the session found that Windows Update had restarted the computer at
  2026-12-10 22:14 (KB5143579: the night session lost, the live farm down until morning): **"yes start it, and set
  the windows policy we need to do the work that was planned for the missed night session"**. (1) The session starts
  the Farm app (done 09:19, serving at 09:21). (2) It sets Windows Update's *no auto-restart while someone is signed in*
  (the legacy policy pair `AUOptions` 4 and `NoAutoRebootWithLoggedOnUsers` 1, install hour 07:00; Microsoft calls it
  legacy on Windows 11, so the Farm app's **Launch at login** stays the farm's backstop, the owner's switch). (3) The
  missed night's session runs by day (n° 32): Qwen4 if a vLLM release serves it, else `threejs`.
- **2026-12-10, the chat (09:33).** Night n° 31's four questions, then **"Ok record the answer, let build all these and
  then cut the new releases"**:
  1. Client v0.2.28 and Farm app farm-v0.0.63: **"yes release"**. The session builds 2–4 below first, then tags both;
     the owner installs the Farm app on the PRO 6000, as before.
  2. Open WebUI 0.14.0: **"the upcomming release we agreed on just before"**: the pin moves to **0.14.0 in v0.2.28**
     (one-way: 0.13.3 cannot open a folder 0.14.0 migrated; installed clients keep 0.13.3 until About's click).
  3. Electron 45.6.1 → **45.7.0** in both apps, and the coding agent's Node 24.23.0 → **24.24.0**: **"Yes before the
     next release"**, in v0.2.28 and farm-v0.0.63, each with its usual tests and `safe-storage.js`.
  4. About ▸ *Check for chat-engine update* offers **only a newer Open WebUI, or the same one rebuilt** (never an older
     one): **"Yes"**, in the same release, before 0.14.0 ships.
- **2026-12-09, the chat (21:20).** n° 30's by-day question (the seat gate's model `name` for Open WebUI's picker):
  **"yes, release farm-v0.0.63 with the next client, if there is news of qwen4 in vllm, after qwen4 and vllm bump."**
  Farm app **farm-v0.0.63** is cut with the next client release, not before. If vLLM serves Qwen4 by then, the vLLM
  bump and Qwen4 go in first ([QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md)), and the two releases follow. Each
  release still waits for the owner's go after the tests.
- **2026-12-08, the chat (09:46).** Night n° 30's three questions: **"1 yes cut it, 2 yes cut it I install, 3 yes"**.
  1. **Client v0.2.27: go.** The session tags it (`npm run release:patch` in `shell/`).
  2. **Farm app farm-v0.0.62: go.** The session tags it; **the owner installs it** (on the PRO 6000, as farm-v0.0.61
     was), the session checking after.
  3. **Review n° 30's M2: a sketch that never returns counts as the sketch's own error** under
     [SKETCH_RETRY_PLAN](../plans/SKETCH_RETRY_PLAN.md): the sandbox's own sentence (*"did not answer in time — the
     code may be looping"*) is sent back once, as for an error with a line, measured first as the plan's rule asks.
- **2026-12-07, by day, no answer by 02:00** to the session's last line (13:26, *RELEASE READY: client v0.2.27*, "Shall
  I cut it?"): **client v0.2.27 is not tagged**; it waits for the owner's go, as every release does.
- **2026-12-07, the chat (12:20).** **"go ahead with the sketch retry, I will update the farm on the sparks"**:
  [SKETCH_RETRY_PLAN](../plans/SKETCH_RETRY_PLAN.md) built by day; **the owner updates the Sparks** to farm-v0.0.61
  (a session does not).
- **2026-12-07, the chat (11:21).** **"cut the releases so I can install them"**: the session tags Farm app
  farm-v0.0.61 (the SearXNG fixes); the owner installs it on the PRO 6000 (done 11:35, the session checking after).
- **2026-12-07, the chat (10:48).** SearXNG's cache kept people's search words on the farm's disk (found 10:42):
  1. **Web search stays on** on the PRO 6000 until the Farm app with the fix is installed ("Leave it on").
  2. **SearXNG's cache files in `%TEMP%`** (`sxng_cache_ENGINES_CACHE.db`, `sxng_cache_DATA_CACHE.db`, each with its
     `-wal` and `-shm`) **are deleted at that install**, the farm stopped ("Yes, at the install").
- **2026-12-07, the chat (09:25).** Night n° 29's three questions: **"1 it is free we cand do it now, 2 error once
  3 yes"**, and **"We can install and test new versions now."**
  1. **Client v0.2.26 and Farm app farm-v0.0.60: go.** The farm on the PRO 6000 is free this morning: the session
     tags both, then installs farm-v0.0.60 there now (a Monday, by the owner's leave), and checks a chat, a scanned
     page and the panel.
  2. **[SKETCH_RETRY_PLAN](../plans/SKETCH_RETRY_PLAN.md): the error sent back once** (one more generation, only when
     the first run fails), measured 30 against 30 with its rule written first.
  3. **SearXNG may be installed in this checkout** (`farm/.searxng`, as `lol install` does it), for K12's web-search
     half and web search's own tests; their searches use made-up words.
- **Default taken, 2026-12-07** (night n° 28's four questions, asked 2026-12-06; no answer by 02:00):
  1. **The coding agent's "fields" sentence** ([JUSTIFICATION_PLAN](../plans/JUSTIFICATION_PLAN.md) step 1): **none**;
     it stays out of the code (its text, place and tests stay in the plan for a later yes).
  2. **The Farm app's last automated paths** (the Python runtime swap, LiteLLM's pip J18, llama.cpp's J23): **no
     download**; they stay checks a person makes at a Farm app release.
  3. **Qwen4 and `--trust-remote-code`:** the trial tries **without** the flag, and stops there if vLLM refuses it.
  4. **The old `%TEMP%\lol-rehearsal-*` folders:** **left as they are**, no cleanup built; each summary names that
     night's folder.
- **Default taken, 2026-12-06** (the day's five questions on LOL Vibe's skills, asked 2026-12-05 at 15:17 with
  [LOLVIBE_SKILLS_PLAN](../plans/LOLVIBE_SKILLS_PLAN.md); no answer by 02:00). The plan stays *proposed*: nothing of it
  is built.
  1. **Where a page gets three.js:** not chosen; the `threejs` and `webxr-quest` skills wait.
  2. **Devices:** a page reads and shows; every output goes through the Computer's Send box, armed by a person.
  3. **"Export to Computer node"** means (a): the agent rebuilds a page as Computer boxes through *Use the Computer*.
  4. **The Quest 3's secure context:** not chosen; `webxr-quest` waits for the owner's headset test.
  5. **The pilot `shader-art`:** not built.
- **2026-12-05, the chat (15:02).** Night n° 27's five questions: **"1 a 2 yes 3 yes 4 yes 5 yes"**.
  1. **A session tests the client's update in Windows Sandbox on the PRO 6000**
     ([UPDATE_FEED_PLAN](../plans/UPDATE_FEED_PLAN.md), approved). The feature is still off (no
     `System32\WindowsSandbox.exe` at 15:04). Turning it on is the owner's: it needs an administrator, and its restart
     stops the farm people use. Until it is on, T5 stays at each release.
  2. **[JUSTIFICATION_PLAN](../plans/JUSTIFICATION_PLAN.md) step 1 is built:** one sentence in the coding agent's
     first message, measured on gemma4:26b's five tasks × 3 with and without it, and kept only if the refusals fall and
     no task is lost. Step 3 (an issue on another project) still needs the owner's yes.
  3. **The dev checkout's LiteLLM goes to the pinned 1.108.19** (`farm/.venv`, pip from PyPI), so the scratch farms
     test what production runs.
  4. **A night session may download `Qwen/Qwen4-35B-A3B-FP8`** (about 60 GB, from the Hub) into a trial folder before
     vLLM's release, so release day starts with the measurements. Never into production's `~/lol-vllm`.
  5. **A farm with a password refuses every route sent without it** but the liveness check and a browser's preflight
     (a 401 where LiteLLM answered 500). It ships with the next Farm app release.
- **Default taken, 2026-12-05** (the day session's question 1 of 2026-12-04, after the releases; no answer by 02:00):
  **T1 stays the owner's.** No session turns the SVG tracer on in the live farm's panel to run T1 itself.
- **Default taken, 2026-12-05** (the day session's question 2 of 2026-12-04; no answer by 02:00): **no vLLM nightly
  build.** Qwen4 on the farm's vLLM waits for a vLLM *release* that serves it, as the owner said on 2026-12-04 at 11:16.
- **2026-12-04, the chat (17:42).** "I launch the new farm and the new client but I have to go. I noticed you didn't
  clean up the human test document, there are a lot of outdated tests in this. We should focus on a short document,
  you should automate tests (unit test, test where you actually use the apps, etc) and keep a very short number of
  human tests for me to do. Right now it is too much and the doc is too verbose. Replan the work for the next sessions
  you should focus on testing vllm and qwen4 as soon as it is available."
  1. **HUMAN_TESTS is a short document:** only the few tests that need the owner's hands, each in a few lines. The old
     list is archived; what it checked is automated by the sessions or dropped.
  2. **The sessions automate the tests:** unit tests, and runs that drive the real apps (the client, the Farm app, a
     farm), in place of a person's steps ([TEST_AUTOMATION_PLAN](../plans/TEST_AUTOMATION_PLAN.md)).
  3. **The next sessions focus on vLLM and Qwen4:** test Qwen4 on the farm's vLLM as soon as a vLLM release serves it
     (plans ▸ *1. Now*, first).
- **2026-12-04, the chat (16:57).** The four questions after the stack's updates: **"1 yes 2 yes 3 yes 4 yes"**, then:
  "push new releases for farm and client, update the human_tests.md there is a lot of outdated information in it."
  1. **The Farm app moves a broken `manifests-v2` entry aside by itself** during the Ollama swap, when the model's
     `manifests/` entry is whole: logged in `farm.log`, moved into a folder beside the store, never deleted
     ([OLLAMA_UPDATE_PLAN](../plans/OLLAMA_UPDATE_PLAN.md)).
  2. A night session may **trial llama.cpp b12973** against the pin b12774 (document search's vectors and the stop
     button checked, as for b12774).
  3. A night session may **read the coding agent's 0.2.x releases** (dsh; the pin is 0.1.7-rc.2) **and write a plan**,
     no code.
  4. A session may **write a plan for the coding agent's refused lone `justification` calls** on Gemma 4, the plan only.
  5. **The go for a release of both apps**, from `main` (client v0.2.25, Farm app farm-v0.0.59), the same day.
  6. HUMAN_TESTS is brought up to date: what is outdated in it goes.
- **2026-12-04, the chat (14:10).** The Ollama trial's two questions: **"1 yes 2 yes"**, then: "We can work now. I will
  probably have time to test, we should build everything that has to do with updating the stack and tools. And let
  me know the details steps I need to test."
  1. The Farm app's Ollama pin moves **v0.40.16 → v0.40.21** (new installs).
  2. **[OLLAMA_UPDATE_PLAN](../plans/OLLAMA_UPDATE_PLAN.md) is approved to build**: an installed farm gets the pinned
     Ollama after an app update.
  3. By day, the same day: build the approved updates of the stack and its tools, and write the owner's tests step by
     step (HUMAN_TESTS).
- **2026-12-04, the chat (11:40).** "yes write the plan": the plan for an Ollama update path in the Farm app (an
  installed farm keeps its first Ollama; the PRO 6000's serves 0.33.0) is written,
  [OLLAMA_UPDATE_PLAN](../plans/OLLAMA_UPDATE_PLAN.md); building it waits on the owner's yes to the plan.
- **2026-12-04, the chat (11:16).** The Qwen4 test's two questions: **"1 yes 2 no, we wait for vllm support"**.
  1. The approved Ollama trial (08:45, item 2) targets **Ollama v0.40.21**, so a few people can use Qwen4-35B-A3B on
     the farm's Ollama engine; a trial in its own session, no release without the owner's go.
  2. **No Docker in WSL** for vLLM's or SGLang's Qwen4 images: Qwen4 on the farm's vLLM waits for vLLM's support (PR
     #71659 merged and in a release). The class capacity test waits with it.
- **2026-12-04, the chat (08:45).** n° 26's four questions: **"1 yes 2 yes 3 yes 4 yes"**.
  1. Electron 45.6.0 → **45.6.1** in both apps for the coming release, tried with the suites and `safe-storage.js` first.
  2. A night (or day) session may trial **Ollama v0.40.20** (or newer) against v0.40.16: the new Ollama downloaded into
     the session's scratch folder, the Farm app stopped and started again for it.
  3. A session may trial the two lighter page readers for document reading (Granite Docling V2 and
     granite-vision-5.0-4b) against gemma4:12b, French pages first.
  4. The Farm app's error-screen **Restart the farm** asks first (a confirm, as the top bar's Stop has).
- **2026-12-04, the chat (08:45).** "I saw that a new qwen moe is out: https://huggingface.co/Qwen/Qwen4-35B-A3B. I want
  to test it as soon as possible. We have no class or no charge right now, so lets do it now!" A day session tests
  Qwen4-35B-A3B at once; the farm may be stopped for it (no class, no load).
- **2026-12-04, the chat (08:56).** "ok go ahead, we will need to probe regularly for support and optimisations of the
  qwen4 class of models. It is just out, so the community will kick in and support will improve, quantized and optimize
  versions will also be out. So we need to be on edge, this model will probably replace 3.6 in a very near future."
  Every session watches Qwen4's support and checkpoints (the `lol-session` skill's *Qwen4 watch*); Qwen4 is the likely
  successor of Qwen3.6 as the farm's model, once vLLM serves it on the PRO 6000.
- **Default taken, 2026-12-04** (the day session's release question of 2026-12-03, no answer by 02:00): **nothing is
  released**. Client `0.2.24+day1203b` and Farm app `0.0.58+day1203b` wait on the owner's A36 and A37 runs.
- **2026-12-03, the chat (11:08).** The coding agent's own Node, 24.14.0 → 24.23.0 in the next client release:
  **"yes bump it"**. The apps' Node, after "why not the latest lts?" (Node 26 is LTS; only Electron 46, an alpha,
  carries it): **"ok for the node version inside electron"**. Both apps stay on Electron 45's Node 24 until a stable
  Electron carries Node 26.
- **2026-12-03, the chat (10:08).** A day session: "You can work now, no use of the farm is scheduled for today." Its
  first task is the owner's: [fal-ai/flashpack](https://github.com/fal-ai/flashpack), "can we use this ? it looks like
  a win. Be thorough in this investigation, read the whole readme and the code do not just skim through summaries."
- **2026-12-03, the chat (10:08).** n° 25's question 3, the bumps: **"3 yes"**. Electron 45.5.0 → 45.6.0 (both apps)
  and python-build-standalone 20261124 → 20261201 (the Farm app) at their next releases, each tried with the suites
  first, and Electron with `safe-storage.js`.
- **2026-12-03, the chat (10:08).** n° 25's question 4, the `%TEMP%` sweep: **"4 done"**. The owner ran it.
- **2026-12-02, the chat (09:47).** n° 24's question 1, the client release: **"1 yes"**, "I will probably not have
  time to test today". The go for **client v0.2.24** from `main` (D-C7, mcpo 0.0.21, the L3 removals, one door to
  main, D-C3's first half); HUMAN_TESTS row 10 (A35, A31) runs on the release when the owner has time.
- **2026-12-02, the chat (09:47).** n° 24's question 5, the test suites' leftover folders in `%TEMP%` (25,781
  `lol-*` and `dsh-*` on 2026-12-02): **"5 yes"**. A session may delete the `lol-*` and `dsh-*` folders of `%TEMP%`
  older than a day, by those two patterns only.
- **2026-12-02, the chat (09:47).** n° 24's question 3, [ELECTRON_NODE_TESTS_PLAN](../plans/ELECTRON_NODE_TESTS_PLAN.md):
  **"3 yes"**. The main-process tests run on the Node the apps run; the plan is approved.
- **2026-12-02, the chat (09:47).** n° 24's question 2, the Spark's unexplained failures: "2 will update to latest
  nodejs first to see what happens". The owner updates the Spark's Node first; no Node is downloaded here.
- **2026-12-01, the chat (13:25).** "pushed the fix, pull and adjust to cut a new release for testing": the go for
  **Farm app farm-v0.0.58**, the owner's fix for vLLM on the Spark (`ec4027b`, made with a Claude on spark-59f9), the
  docs and HUMAN_TESTS L5 adjusted by the session first. The client is not released again (nothing of it changed).
  Before it: "ok push everything to main, I'll pull on the spark", and `main` was pushed with no tag (11:37, the
  push's time in the reflog).
- **2026-12-01, the chat (10:13).** "go, cut the release": the go for **client v0.2.23 and Farm app farm-v0.0.57**,
  RELEASE READY in summary n° 23, the client with the pasted pictures (question 1's yes). The client is tagged first;
  its push of `main` starts the Spark's llama.cpp b12774 build, and the Farm app is tagged once that build is green.
- **2026-11-30, the chat (12:32).** "I think you can run most of the tests by yourself, because I do not really have
  time right now for it. If everything is ok we shall cut a release": the session runs what it can of the four morning
  tests (A32, A31, J22, J21 step 2) itself. If they hold, it cuts **client v0.2.22 and farm-v0.0.56** from `main`.
- **Default taken, 2026-11-30** (n° 20's question 2, no answer by 02:00): if a morning test fails on something other
  than Open WebUI, **the release waits for all four tests**, as before; H1 does not ship alone from a branch of the
  v0.2.21 tag.
- **Default taken, 2026-11-29** (n° 19's question 3, no answer by 02:00): a second reading of a night's code before
  its build goes to the owner is **done when time allows**, as n° 19 did; the `lol-session` skill is unchanged.
- **2026-11-25, the chat (08:51).** "Do the commiting, pushing an cut a release for testing": the go for **Farm app
  farm-v0.0.55 and client v0.2.21**, both RELEASE READY in summary n° 16, tagged before the owner's tests of n° 16's
  builds; the owner tests on the released installers.
- **Default taken, 2026-11-24** (n° 14's question 2, asked again by day 2026-11-23 18:21; no answer by 02:00): **no
  second nightly job** at 04:17 to wake a night that stopped; the memory and the summary guard it instead.
- **2026-11-18, the chat.** Sessions are approved **in advance** for: fixing a bug a test or a run reproduces, review
  findings, test flakes, tests for existing behaviour, docs and help corrected to the code, the class rehearsal. They use
  their whole time and stop only when their time is up or everything left needs the owner, listing those items.
  "The thing is we need better communication."
- **2026-11-18, the chat.** Questions are asked **in the chat**, at most five a session; the owner answers there and asks
  for clarification there. Each question carries the default the next session takes.
- **2026-11-18, the chat.** Summaries are short and open with `RELEASE READY` when there is one.
- **2026-11-18, the chat.** A hook gives the real time; no time is ever guessed.
- **2026-11-18, the chat.** CLAUDE.md may be changed to carry these; changes to the process itself come as suggestions.
- **2026-11-12.** Sessions commit on `main` and back up with `git push origin main:night` only; a release (push of
  `main`, a tag) only after the owner tests and says go. One objective per session; every fifth is a review.

## The farms and the room

- **2026-12-31, the chat (00:48), by day; recorded within minutes.** *"In the farm we should offer better preset to get started. For a few users on any card : strata, for a class or a blackwell card : basalt - general purpose and good tool calling and french, should be mistral nano - code muse
  glimmer - fast qwen4. I think this is about right from the experience I have and from the tests you did."* So: three presets to start with, **General** (Mistral 5 Nano), **Code** (Muse Glimmer 1.5 30B), **Fast** (Qwen4 35B-A3B); the engine follows the computer: Basalt on a Blackwell card and for a class,
  Strata for a few people on another card. The plan: [STARTING_PRESETS_PLAN](../plans/STARTING_PRESETS_PLAN.md).
- **2026-12-03, the chat (10:08).** n° 25's question 1, end ComfyUI's server: **"1 comfy closed and it was closed,
  the farm was up (i just closed it) you didn't check ... when you should have"**. At night the card held the live
  farm's vLLM as well as ComfyUI, and the rule below let the session stop the Farm app for the tracer's run. A session
  that needs the card finds out what holds it (the farm's `/lol/self`, WSL's processes, `Win32_Process`), and uses
  that rule, before it waits. Seen at 10:09: pid 7132 (ComfyUI's `main.py`, started 2026-12-02 15:59) still listens on
  `0.0.0.0:8188` and holds 48 GB of RAM; with the farm closed the card has 18.5 of 97.9 GB in use.
- **2026-12-02, the chat (09:47).** n° 24's question 4: **"4 yes"**. The 2026-12-01 permission below holds **every
  night**: a night session may start and stop the Farm app and the clients on this computer for its tests, start and
  stop only (settings and data unchanged), the Farm app left running by morning, and the summary says what it started
  and stopped.
- **2026-12-01, the chat (18:44).** "you can start and stop the farm and or clients to do the tests you need on this
  machine", answering the session's note that this computer's Farm app was off at 18:39 (installed again at 14:03,
  likely farm-v0.0.58, and not reopened). For night n° 24: the session may start and stop the Farm app and the
  clients on this computer for its tests. Read as start and stop only: the farm's settings and the owner's data stay as
  they are. The session leaves the Farm app running at its end, as on any weekday morning, and writes what it started
  and stopped in the summary.
- **2026-12-01, the chat (09:05).** n° 23's question 2, this computer's Windows firewall (off on every profile):
  **"2 default"**. It stays as it is; sessions keep their test servers on 127.0.0.1 and check a started server's real
  sockets within seconds.
- **Default taken, 2026-12-01** (n° 22's question 2, no answer by 02:00): **no plan** to make the laptops wait for a
  quiet moment before Open WebUI restarts for a new farm service. Operators turn web search, voice, OCR, document
  search and speech to text on outside a lesson (HUMAN_TESTS J22 step 3 says so).
- **Default taken, 2026-11-30** (n° 20's question 3, no answer by 02:00): the approved LiteLLM bump stays at
  **1.108.19**, as approved 2026-11-27 (1.108.21 passed the same three checks in scratch on 2026-11-29, but is not taken).
- **2026-11-27, the chat (16:04).** Day question 3 ("3 yes"): **"all that" is the three fixes**. The Computer's dots,
  Blender Lab's MCP and the panel's plugin download progress hold farm-v0.0.56 and client v0.2.22. LOL Vibe's
  annotate mode does not: it comes after the release (*LOL Vibe and the Computer*, below).
- **2026-11-27, the chat (14:23).** After the morning tests of the n18 builds, the day questions 1 and 2 (release
  farm-v0.0.56 and client v0.2.22): **"1, no, 2, no … We should do all that before releasing new farm and new
  client."** Nothing is released until these are built and tested:
  - the Computer's dots;
  - Blender Lab's MCP;
  - the panel's plugin download progress (the owner, 14:06: "we probably need some feedback about what is happening in
    the download and give the farm operator proper information (including the download progress)").

  The session read "all that" as these three findings of the tests, not LOL Vibe's annotate ideas (below); the
  owner confirmed it at 16:04 (above).
- **2026-11-27, the chat (09:20).** n° 18's questions 2 and 3 ("1 yes, 2 yes, 3 yes"; 1 is under *Open WebUI*):
  **yes**. llama.cpp goes to **b12774** (the official v1.1.0) instead of b12751, with the Spark's CI build; LiteLLM goes
  from 1.106.9 to **1.108.19** (the LTS line), `install.js` and the Farm app's `LITELLM_PIN` together. Both in the Farm
  app after farm-v0.0.56, in the same build (the recommendation).
- **2026-11-26, the chat (08:52).** n° 17's questions 1, 3, 4 and 5 ("1 yes, 2 yes, 3 yes, 4 yes, 5 yes"; 2 is
  under *Open WebUI*): **yes**.
  [WSL_PORTS_PLAN](../plans/WSL_PORTS_PLAN.md) is built (the farm holds its panel and beacon ports before any WSL call);
  [BONSAI_DEFAULT_PLAN](../plans/BONSAI_DEFAULT_PLAN.md) is built, the 4070 first (Ternary Bonsai 2.5 27B the llama.cpp
  engine's default for new farms); [CLASSIFY_VLLM_PLAN](../plans/CLASSIFY_VLLM_PLAN.md) is built (the Classify box
  answered by the farm's vLLM serving Qwen3.6 or Qwen3.8, Laya kept for Ollama and llama.cpp farms); llama.cpp moves
  from b12377 to b12751 with the Spark's CI build, in the Farm app after farm-v0.0.56 (the recommendation).
- **2026-11-25, the chat (19:05).** Measuring Classify on vLLM's decision endpoint against Laya: **"yes, after Bonsai in
  tonight's queue"** (plans ▸ Next 22). And: "You can start tonights session at midnight to give you more room to work
  with all the tests needed" (the night of 2026-11-25 → 26 runs 00:00 to 07:00).
- **2026-11-25, the chat (18:51).** Measuring Ternary Bonsai 2.5 27B against the llama.cpp default (`UD-IQ2_S`):
  **"yes after tonight objective"** (plans ▸ Next 21).
- **2026-11-25, the chat (08:51).** n° 16's question 1, Ripple-65B's files: **"yes"**. Deleted the same morning:
  `~/lol-vllm-034/hf/Ripple-65B-Preview-NVFP4` (54 GB) and `Ripple-65B-Preview-DFlash2` (7.6 GB); Gemma-4-26B-A4B-NVFP4
  stays.
- **2026-11-25, the chat (08:51).** n° 16's question 2, [RUNTIME_UPDATE_PLAN](../plans/RUNTIME_UPDATE_PLAN.md): **"yes"**,
  with the python-build-standalone bump to 20261124, built in the Farm app after farm-v0.0.55.
- **2026-11-25, the chat (08:51).** n° 16's question 3, Macs on macOS 12 Monterey: **"no Macs on Monterey"**. The client
  releases on Electron 45 (macOS 13 Ventura and later; Intel Macs already needed macOS 14).
- **Default taken, 2026-11-25** (asked by day 2026-11-24 ~08:55, no answer by 02:00): **J16 steps 2–4 wait for the
  owner**; no session runs them on the Farm app itself.
- **Default taken, 2026-11-25** (asked by day 2026-11-24 ~08:55, no answer by 02:00): a vLLM **release candidate** does
  not count as the official support Inkling 2 waits for; plans ▸ Next 20 runs when **vLLM 0.34.1 is on PyPI**.
- **2026-11-24, the chat (08:45).** n° 15's question 1, Qwen3.6's recurrent state in 16 bits: **"no"**.
  [QWEN36_FP16_STATE_PLAN](../plans/QWEN36_FP16_STATE_PLAN.md) is not built; Qwen3.6 stays at 32 bits (48 people at 64k,
  24 at 128k).
- **2026-11-24, the chat (08:45).** n° 15's question 3, the leftovers: **"yes"**. A session deletes
  `~/lol-vllm-033/.cache/flashinfer.{j19,before,after-q36}-n15`, `~/lol-vllm-034/aside-n15/` and the four old client
  test builds in `shell\dist` (`0.2.19+n12`, `+n13`, `+n14`, `0.2.20-n12`); the FlashInfer wheels in 033 stay.
- **Default taken, 2026-11-24** (n° 14's question 1, no answer by 02:00): `~/lol-vllm-nightly` in WSL (23 GB, vLLM's
  nightly and part of Inkling 2 Mini) is **kept**.
- **Default taken, 2026-11-24** (n° 14's question 3, no answer by 02:00): **J16 waits for the next Farm app**; no
  session runs its steps 2 to 5 from a test farm.
- **Default taken, 2026-11-24** (n° 14's question 4, no answer by 02:00): Inkling 2 **Mini** (26.4B) is the one
  evaluated when a backend supports it (plans ▸ Next 20).
- **2026-11-23, the chat (12:11).** [FARM_START_PLAN](../plans/FARM_START_PLAN.md), its four steps (vLLM alongside the
  other services; the panel's elapsed time and the truth; precompiled kernels, measured first; a faster way to load the
  weights): "yes on all those". Step 3 is measured on a trial root, then installed if the numbers hold.
- **2026-11-23, the chat (12:11).** "May tonight's session quit the Farm app if it's running at 02:00, run J19, and
  restart the Farm app before 06:30?" → "Yes". A Farm app found off at 02:00 stays off.
- **2026-11-23, the chat (12:11).** "J15: on a test farm, or on the Farm app itself at night (Download, Use this, then
  back to Qwen3.6)?" → "after J19 yes": the default offered, **the test farm, after J19** (the Farm app itself only if
  the owner says so).
- **2026-11-23, the chat (11:25).** "it takes ages to start vllm and the farm basically. Can we do some improvements and
  optimisations in this matter ?" And on J19 and J15: "look like things you could do on your own, right ?"
- **2026-11-23, the chat (09:06).** Inkling 2: "No lets wait for official support in either of the backend we have.
  Put that into to the todo list (evaluate inkling 2 small for a replacement of qwen3.6 or qwen3.8)." No trial on a
  vLLM nightly; plans ▸ Next 20 waits for a release of vLLM, Ollama (on NVIDIA) or llama.cpp that supports it. (Small
  is 594B and fits no card here; Mini is the one in range: the plan says so.)
- **Default taken, 2026-11-23** (n° 13's question 4, no answer by 02:00): `~/lol-vllm-034` in WSL (27 GB, vLLM 0.34.0
  and Gemma 4 26B NVFP4) is **kept**.
- **Default taken, 2026-11-22** (n° 12's question 2, no answer by 02:00): the **Documents preset stays at 64k** with
  Qwen3.6 (at 128k its rule would pick Nemotron, which sees no pictures); Balanced is the 128k preset.
- **2026-11-18, the chat.** The Sparks stay live and without a password, classes included: "stop asking me that. There
  is a reason for the spark being live and having no password atm." Two farms in a room is the client's to handle.
- **2026-11-18, the chat.** The class Mac's 137 s first start: "explainable by the download time".
- **2026-11-14.** The development computer serves real users on weekdays; on Saturday and Sunday a session may start and
  stop any client or farm on it.
- **2026-11-12.** A session may load models on the GPU beside the live farm, with clients connected or not.
- **2026-11-05.** Clients run on people's own computers; farms on the owner's machines. No shared-computer case.
- **2026-10-07.** The operator does everything from the Farm app: no config file or script for an operator.
- **2026-10-04.** Scale up on big boxes with vLLM; the small GPUs are not farm capacity; no per-person identity.
- **2026-11-18, the chat (21:14).** "Qwen 3.8 is our best local model for the ratio size quality." The owner asked for an
  evaluation of HyperQwen (a faster vLLM for Qwen3.8) as a backend and of CodeAF as a harness for LOL Vibe and the
  Computer, to be tried soon if it is interesting (n° 9's summary ▸ Next).
- **2026-11-18, the chat (21:23).** "You can start now the evaluation, and if the the verdict is try, build it tonight.
  There is no users I closed tha apps and free the vram": an **extended night session** (n° 10) from 21:23 to 08:00 on 19
  November, to evaluate, plan, build and test, with the whole GPU. A *try* verdict counts as the owner's approval to build
  that piece tonight. The scheduled review moves to the next session.
- **2026-11-19, the chat (09:03).** HyperQwen's batch mode, the one built for many people, was the one to evaluate:
  "considering the context of Lol it is pretty obvious that we want the batch mode". A tool with modes is evaluated in
  its many-people mode first, and an evaluation says which modes it did not run.
- **2026-11-19, the chat (12:30).** "1- Yes": write the plan for Qwen3.8's recurrent state in fp16
  ([QWEN38_FP16_STATE_PLAN](../plans/QWEN38_FP16_STATE_PLAN.md)). That is a plan, not approval to build: its step 1 is
  a measurement, and steps 2–4 wait for the plan's approval. "2- Yes delete": HyperQwen's install `~/lol-hq` (37 GB),
  deleted the same day; `docs/spike/runs/hq_batch.sh` holds the recipe.
- **2026-11-19, the chat (18:15).** A longer context is wanted for **long chats and documents in Open WebUI**. **The
  farm's default context per person becomes 128k** ("default at 128k"): "Lets do the tests now and the implementation
  in tonight session", so it is approved to build in a night session, after the tests. QWEN38_FP16_STATE_PLAN's step 1
  runs at 32k **and 64k**. One long conversation without fewer seats (a longer maximum than the seats are counted at):
  no answer, so no plan. The owner quit the Farm app for the tests (the card free at 2026-11-20 08:42).
  Read with the same message: "the implementation" covers QWEN38_FP16_STATE_PLAN's steps 2–4 too, **if its step 1
  passes** (the session's reading, told to the owner on 2026-11-20 to correct).
- **2026-11-20, the chat (08:44).** The night sessions are expected every night: "since we didn't run last two session
  you will need to tell me why, and you'll need to work harder today". (n° 10's question 4 had *no cron* as its
  default; the cron was started again at 08:46, job `4ef5e27b`, 01:30 each night, expires 2026-11-27.) A question
  whose default stops the work is not a good default.
- **2026-11-20, the chat (08:44).** LOL Vibe builds from a picture: an interface's screenshot or a Figma design → a page
  in HTML, CSS and JS; a scene's picture → three.js (plans ▸ Next 18, a plan first).
- **2026-11-20, the chat (12:46).** n° 11's question 1, seats at 128k: "24, 128k can be the default". **128k is the
  farm's default context per person, and the Automatic seats follow the measured label** (24 people on the PRO 6000),
  not 30 set by hand.
- **2026-11-20, the chat (12:46).** n° 11's question 3: "yes", the night's build includes
  [QWEN38_FP16_STATE_PLAN](../plans/QWEN38_FP16_STATE_PLAN.md) steps 2–4 (step 1 passed at 32k).

## LOL Vibe and the Computer

- **2026-12-31, the chat (01:00), by day; recorded at 01:03.** On the client's Preferences: *"in the new settings client : about and startup and updates option should be on only one tab. We should have the servers at the top."* So: the servers' page is the first of the list, and *About* and *Startup & updates*
  become one page. In the client release after v0.2.36, which holds only its two repairs.
- **2026-12-10, the chat (09:33).** n° 30's three by-day questions of 2026-12-09, answered after the default below was
  taken: (1) a plan for the flash check on LOL Vibe pages: **"No"**, nothing planned or built; (2) a `slides` skill
  after `threejs` in [LOLVIBE_SKILLS_PLAN](../plans/LOLVIBE_SKILLS_PLAN.md): **"Yes"** (one HTML deck at the
  Projector size, at most 10 KB, tested like `shader-art`; this overturns the default's (2)); (3) PowerPoint, Word or
  Excel files out of LOL Vibe or Open WebUI: **"No maybe later"**, not built, parked, not asked again until the owner
  raises it.
- **Default taken, 2026-12-10** (n° 30's three by-day questions of 2026-12-09 21:30, after reading Open Artifacts; no
  answer by 02:00): (1) the flash check on LOL Vibe pages is **not planned**, nothing built; (2) a `slides` skill is
  **not queued** in LOLVIBE_SKILLS_PLAN; (3) PowerPoint, Word or Excel files out of LOL Vibe or Open WebUI **stay a
  question** in plans §4 ([OPEN_ARTIFACTS_2026-12-09](../research/OPEN_ARTIFACTS_2026-12-09.md)).
- **2026-12-09, the chat (15:00).** VIBE_REDESIGN_PLAN's four questions: **"1 yes 2 yes 3 yes 4 yes, build everything now"**.
  A in LOL Vibe (the model chip), A in Open WebUI (the farm adds `name` to its model list), B (the live line), C (the
  calmer look): all approved, built now.
- **2026-12-09, the chat (14:37).** Four points, in the owner's words: "we do not know what model actually runs, when
  we are on OWUI or Lol vibe: we need the name of the model displayed"; the page check's note "I have this message
  often, what does it mean?"; "we need a way better user feedback to know when the model is working and generating";
  "the UI/UX of this lol vibe panel is really not great we should work on something slick, modern and minimalist".
  The note was a false alarm on web fonts and stylesheets, fixed as a reproduced bug (0645546); the other three are
  [VIBE_REDESIGN_PLAN](../plans/VIBE_REDESIGN_PLAN.md), proposed with a mockup, a yes asked per part. And T6: "Ok it
  works as expected".
- **2026-12-09, the chat (11:09).** **"yes build the skill switch"**: [SKILL_SWITCH_PLAN](../plans/SKILL_SWITCH_PLAN.md)
  approved. (11:08: the filliptm Qwen4 repository asked about again; answered from TOOL_UPDATES_2026-12-09.)
- **2026-12-09, the chat (10:50).** **"1 yes 2 the six 3 yes"**: [PREVIEW_SIZES_PLAN](../plans/PREVIEW_SIZES_PLAN.md)
  approved, with the six sizes it lists; a plan for an on/off switch per skill in the Project panel, yes (a plan
  first). And: **"I want you to clean up the human_tests"**; "Did you check vllm for qwen4? I found this:
  https://github.com/filliptm/qwen4-35b-a3b-fast-inference".
- **2026-12-09, the chat (10:07).** **"In the coding env I would also like to be able to change the screen size and
  test on several configurations of screens like the inspector in chrome or firefox."** A direction, not yet a build
  approval: [PREVIEW_SIZES_PLAN](../plans/PREVIEW_SIZES_PLAN.md) waits for the owner's yes. And (09:57) "I have a few
  issue with context token size" (two screenshots: max-tokens stops, the meter's 0 in a project chat); T3 and T1 OK on
  0.2.27+n30, T6 not run yet.
- **2026-12-09, the chat (08:49).** n30's by-day questions: **"1, yes, 2, yes, 3, no plan first is the good option"**.
  (1) A test build of the next client for HUMAN_TESTS T3 and T6: yes (built on this computer, not published, no tag).
  (2) The two buttons as built: **Add to message** and **Add to project's code** beside the message box, each a file
  picker, and a picture chip's *Add to project's code instead*. (3) **"Try to fix the errors" with Plan first on stays
  planned**: Plan first is the person's choice to see a plan before any change.
- **2026-12-08, the chat (16:59).** [DROP_TO_MESSAGE_PLAN](../plans/DROP_TO_MESSAGE_PLAN.md): **"1 yes 2 message only,
  build it"**. The plan is approved with its two `privacy.md` lines; in a project chat a drop without Shift goes with the
  message only. And: **"We should also have two buttons: add to message, and add to project's code."** (read by the
  session as two buttons beside the message box, each opening a file picker: the way without a drag). And: **"I think
  we don't [know] what model is used in lol vibe, we just have the information 'assistant' and not the model type. If
  the model cannot 'see' it should be mentioned to the user."**
- **2026-12-08, the chat (15:03).** After T3's finding (a plain LOL Vibe chat takes no picture and no file): **"We
  should be able to drag and drop to be included in the message to the model. If we hold shift, the media could be
  added to the project."** A direction, not yet a build approval: [DROP_TO_MESSAGE_PLAN](../plans/DROP_TO_MESSAGE_PLAN.md)
  waits for the owner's yes and its two `privacy.md` lines.
- **2026-12-08, the chat (14:41).** "You have `Downloads\sample.pdf`, you can try by yourself in the client that is
  actually running": the owner's go, for T3's diagnosis only, to drive the owner's running client on this computer.
- **2026-12-08, the chat (11:42).** [VIBE_PAGE_ERRORS_PLAN](../plans/VIBE_PAGE_ERRORS_PLAN.md): **"1 yes 2 Try to fix the
  errors, build it"**. The plan is approved, its privacy reading included (nothing new leaves the computer;
  `privacy.md` unchanged); the button reads **Try to fix the errors**.
- **2026-12-08, the chat (11:28).** A LOL Vibe page's errors after a reply (the session's proposal: a hidden run of the
  page, its errors sent back to the agent once): **"This is good … but the user must be in the loop: 'there were
  errors' and a button 'try to fix error(s)' or something like that to let the user rerun."** Nothing goes back to
  the agent by itself: the person sees the errors and clicks to send them.
- **2026-12-08, the chat (11:10).** The direction for LOL Vibe: **"I want the lol vibe to be good in the use cases I
  described. We have small models, they will get better; but we should target specific area for coding and having
  specialities with good result."** The use cases are the five of 2026-12-05 (three.js, shaders, devices, export to a
  Computer box, XR on the Quest 3).
- **2026-12-08, the chat (11:10).** `origin/main` at `63f9562`: **"yes I pushed it, leave it."**
- **2026-12-08, the chat (10:42).** The `shader-art` pilot, not kept by its rule after two rounds: **"a go for the
  third round"**: the four wording fixes (copy only the blocks you need; `map` declared ahead; the runner stays after
  the shader; `6.0` never `6`), measured with the same rule.
- **2026-12-08, the chat (09:58).** [LOLVIBE_SKILLS_PLAN](../plans/LOLVIBE_SKILLS_PLAN.md)'s three open questions
  ("I didn't see the questions on the lolvibe skills"); this overturns the defaults of 2026-12-06 for 1, 4 and 5:
  1. **Where a page gets three.js:** **"served by preview and should be exported with the code"**: r187 from the
     Preview (works on a closed LAN), and three.js goes with the project's code wherever the code goes (the LAN share,
     a GitHub push, a copy). How, in step 2 of the plan before it is built.
  4. **The Quest 3's secure context:** **"yes a we will need human testing"**: Quest Browser's insecure-origin flag for
     the laptop's address, tried on the owner's headset (a human test), `adb reverse` after it if it fails.
  5. **The pilot `shader-art`:** **"yes"**, built and measured as step 1 says.
  Questions 2 and 3 keep their defaults of 2026-12-06 (devices through the Send box; *export to the Computer* = the
  agent rebuilds a page as boxes).
- **Default taken, 2026-12-04** ([FILES_IN_PROJECT_CHAT_PLAN](../plans/FILES_IN_PROJECT_CHAT_PLAN.md)'s three
  questions, asked by day 2026-12-03, no answer by 02:00): **nothing of the plan is built**, and `privacy.md` is
  unchanged. A project chat keeps the day's sentence for a file it does not take. The plan's two other defaults stand
  for when it is built: text only (no original PDF or Office file in `refs/`), and Excel as Markdown.
- **2026-12-03, the chat (11:08).** A37 on the owner's screen: text pasted from Word and from Excel appears, a picture
  pasted from the Google Sheet in Chrome did not. "We need to be able to include files of various types and it should
  be clear to users." The paste was fixed the same day; the other file types are
  [FILES_IN_PROJECT_CHAT_PLAN](../plans/FILES_IN_PROJECT_CHAT_PLAN.md), for the owner's yes.
- **2026-12-02, the chat (12:10).** [SVG_TRACE_PLAN](../plans/SVG_TRACE_PLAN.md)'s question 1, step 0 (a trial of
  Baidu's Unlimited-SVG on the PRO 6000, its 6.7 GB download from Hugging Face): **"1 yes by day if no clients"**, and
  "you can work now for instance no use of the farm scheduled today". Step 0 runs by day while the farm has no
  clients, beside the live farm. Steps 1–4 wait for its results and the owner's yes.
- **2026-12-02, the chat (18:01).** After steps 1–4 were built: ComfyUI closed for the plugin's real run (**"1 comfy
  closed"**); the `privacy.md` line as written ("the farm keeps no picture and no SVG, and its log holds counts and
  seconds only") (**"2 yes"**); the gate's start check keeps the farm's safety margin (`vllm.marginPct`, 8 %) beside its
  10 GiB and document reading's 9 GiB, so a live switch beside an engine sized without the tracer needs a farm restart
  (**"3 yes"**). A trial beside the farm keeps the 14:54 rule (the margin may be used, never reading's 9 GiB).
- **2026-12-02, the chat (15:59).** SVG_TRACE_PLAN's question 3, build steps 1–4 (the farm's `svg` plugin, off by
  default, ~10 GiB kept when on: Qwen3.6's pool 50 → 40 GiB, seats 48; the Computer's Trace box; the `privacy.md` line):
  **"1 yes"**. Question 4, the weights kept for real pictures: **"2 yes I'll send photos you have images here you can
  use : E:\_assets"**.
- **2026-12-02, the chat (14:54).** Step 0 does not fit outside the farm's reserves (it needs about 10–11 GB; 20.2 GB
  free, of which 9 GB for document reading and 7.8 GB the safety margin): **"Now, beside the farm"**. The trial may take
  the safety margin, never document reading's 9 GiB; a guard stops it when a client connects, the farm stops
  answering, or less than 9 GiB stays free.
- **2026-12-02, the chat (12:10).** SVG_TRACE_PLAN's question 2, its home: **"2 computer"**. A Trace box in the
  Computer; Open WebUI only if the owner asks later.
- **2026-12-01, the chat (09:05).** n° 23's question 1, a picture pasted in a project chat: **"1 yes"**. A picture or
  an SVG a person pastes or drops in a chat tied to a project goes to the farm's model when the coding agent reads it;
  `privacy.md` carries the line as it was asked (PICTURE_TO_PAGE steps 2–4). Client v0.2.23 ships it as built.
- **2026-12-01, the chat (09:05).** n° 23's question 4, mcpo 0.0.20 → 0.0.21: **"4 yes"**. After the release, as one
  client change tested with A31 (0.0.21 no longer passes `ssl_certfile` to FastAPI, the reason for the FastAPI pin).
- **2026-11-27, the chat (16:04).** Day question 4 ("4 yes"): **after the release**, LOL Vibe gets:
  - first, reference screenshots: [PICTURE_TO_PAGE_PLAN](../plans/PICTURE_TO_PAGE_PLAN.md) steps 2–4 (a picture dropped
    in a project chat is saved in the project and the coding agent reads it). This answers that plan's question 1;
  - then annotate mode on the project's Preview: [VIBE_ANNOTATE_PLAN](../plans/VIBE_ANNOTATE_PLAN.md) step 2 (marks and
    a comment, one screenshot saved in the project, the agent reads it).

  **With its privacy line:** a marked screenshot of the person's own project page goes to the farm's model with the
  request, and is kept only in the project folder. The plan's steps 3 (plain-chat pages) and 4 (DOM inspection, fonts,
  variations) were not asked; its question 3 stays open.
- **2026-11-27, the chat (14:22–14:23).** The Computer's dots (day question 3: **"yes"**): "the inputs should be in
  the same order of the fields in the box, we should have a clearer connection on how they relate. Maybe we should add
  tooltips when hovering the inputs / outputs." Before the next release.
- **2026-11-27, the chat (14:22).** LOL Vibe, ideas from Google AI Studio "we could consider": an annotate mode (draw
  rectangles, arrows, circles or freehand on the preview, add a short comment, send it; the annotated view goes to the
  model, which changes the code); an edit tool (retouch or replace images, try fonts live, HTML/CSS design variations);
  DOM inspection (spacing, margins, colours on an element); reference screenshots to guide styling. A plan to write,
  not approved yet.
- **Default taken, 2026-11-24** (PLAN_FIRST_NEW_CHAT_PLAN's question, asked by day 2026-11-23 18:21; no answer by
  02:00): *Plan first* is **off by default** in a new chat, as decided 2026-11-20; (a) and (b) make it one press away.
- **2026-11-23, the chat (17:41).** "re-check passed on +n14, release v0.2.20": the go of 12:11 holds; v0.2.20 is
  tagged from a `main` whose `shell/` is `5cf6743`'s.
- **2026-11-23, the chat (12:11).** Client **v0.2.20 with the new plan buttons, after the owner's two-minute re-check on
  `0.2.19+n14`: "yes"**. The go holds once the owner reports that re-check passed; the release ships what was
  re-checked (`git diff 5cf6743 -- shell` empty at the tag), so no `shell/` change lands on `main` before it.
- **2026-11-23, the chat (12:11).** Plan first in a new chat: "(a) A new chat opened from a project's chat stays in that
  project, so Plan first is there before the first message. => yes"; "(b) Every new chat offers Plan first, and
  turning it on asks which project to use, or makes one. => yes it is good practice to elaborate a plan rather than
  start coding right away so yes it is an important to plan first when start a new chat, new project"
  ([PLAN_FIRST_NEW_CHAT_PLAN](../plans/PLAN_FIRST_NEW_CHAT_PLAN.md); after the v0.2.20 tag).
- **2026-11-23, the chat (11:25).** HUMAN_TESTS G14 (Plan first) and A29 (the page beside its code) on `0.2.19+n13`:
  A29 "we are good to go"; G14 "works as expected, but yes the buttons are very small and not really visible, in
  terms of UX they should be more visible and it should be more natural to go through this chain of thoughts using the
  buttons". And: "In a new chat it looks like we cannot start with a plan ... we should be able to start with a plan".
- **Default taken, 2026-11-23** (n° 13's question 1, no answer by 02:00): [AGENT_LOOP_PLAN](../plans/AGENT_LOOP_PLAN.md)
  **not built**; a coding-agent reply that goes round in circles is stopped by the student's Stop only.
- **Default taken, 2026-11-23** (n° 13's question 2, no answer by 02:00):
  [AGENT_FIRST_STEP_PLAN](../plans/AGENT_FIRST_STEP_PLAN.md) **not built**; a reply that only thought says nothing was
  done.
- **Default taken, 2026-11-23** (n° 13's question 3, no answer by 02:00): the Project panel's weak-model sentence
  (`project.modelWeak`, *qwen3.8 or nemotron*) is **unchanged**.
- **Default taken, 2026-11-22** (n° 12's question 3, no answer by 02:00): LOL Vibe from a picture,
  [PICTURE_TO_PAGE_PLAN](../plans/PICTURE_TO_PAGE_PLAN.md) steps 2–4 **not built**; Figma not measured (no frames).
- **Default taken, 2026-11-22** (n° 12's question 5, no answer by 02:00):
  [LOLVIBE_POC_PLAN](../plans/LOLVIBE_POC_PLAN.md) steps 2–4 **not built**.
- **Default taken, 2026-11-21** (n° 11's question 7, no answer by 02:00): *Plan first* moves **beside the message box,
  per thread**, as the approved plan says (it was built in the Project panel's bar, per project).
- **Default taken, 2026-11-21** (n° 11's question 6, no answer by 02:00): Figma through **the export path only** (a
  frame exported as SVG or PNG); no connection to Figma's desktop MCP server.
- **2026-11-20, the chat (12:46).** [STUDENT_PLAN_MODE_PLAN](../plans/STUDENT_PLAN_MODE_PLAN.md): "yes, we can build",
  as written. Its two questions take their recommendations: a *Plan first* switch per thread, off by default (a
  teacher's default later, if classes ask); the Agent box left out.
- **2026-11-20, the chat (12:46).** On LOL Vibe from a picture: "You mentionned images, but not figma". Figma is a
  full part of the ask, not a footnote: the plan (plans ▸ Next 18) gives it its own options.

- **2026-11-18, the chat.** LOL Vibe's page preview: errors shown better, the result and the code side by side, the code
  edited with live reload, detachable ([VIBE_PAGE_PLAN](../plans/VIBE_PAGE_PLAN.md)). Detachable means **the side column
  and a pop-out window**; edits are **kept with the thread** (the answer itself unchanged); the editor is **the
  Computer's** (no new dependency, no syntax colours).

## Open WebUI, privacy, cloud

- **2026-12-03, the chat (10:08).** n° 25's question 2, "Share on the LAN" serves a project's `refs/` (review M2):
  **"2 yes"**. The LAN share refuses `refs/` (the local Preview keeps it), and `privacy.md` says what the share serves.
- **2026-12-03, the chat (10:08).** n° 25's question 5 (review M3): **"5 yes"**. `privacy.md` says three things the
  code already does, worded as the code does: web search, when a person turns it on for a chat, sends that chat's
  search words from the farm's address to seven public engines (DuckDuckGo, Bing, Seznam, Mojeek, Qwant, Swisscows,
  Wikipedia); a Computer Classify box's items go to the farm's Classify; the heartbeat carries a stable random id.
- **2026-12-01, the chat (09:05).** n° 23's question 3, CREATIVE_APPS step 0's parts that need the owner (Unreal 5.8+
  through the Epic launcher, a Figma moment with the owner's account, Godot only on a laptop whose firewall is on):
  **"3 later"**. Step 0 waits for the owner's time, and nothing of
  [CREATIVE_APPS_MCP_PLAN](../plans/CREATIVE_APPS_MCP_PLAN.md) is built until it has run.
- **Default taken, 2026-12-01** (n° 22's question 1, no answer by 02:00): **no picture from Unreal, Godot or Figma
  goes to the farm** yet. [CREATIVE_APPS_MCP_PLAN](../plans/CREATIVE_APPS_MCP_PLAN.md) builds those apps with their
  picture tools filtered, and Unreal stays hidden; `privacy.md` is unchanged.
- **Default taken, 2026-12-01** (n° 22's question 3, no answer by 02:00): H1's step-by-step chain stays out of the
  public repository **until 2026-12-07** at the earliest; the review keeps naming H1 and its fix only.
- **2026-11-30, the chat (12:32).** The question after [UNSLOTH_MCP_ENGINES](../research/UNSLOTH_MCP_ENGINES_2026-11-30.md),
  "which apps do your classes open": **"Blender, Unreal, figma and godot write the plan to be implemented in future
  sessions"**. A plan puts Unreal, Godot and Figma beside Blender in Preferences ▸ Assistant tools. Future sessions
  build it. Each app's `privacy.md` line still needs the owner's yes (CLAUDE.md).
- **Default taken, 2026-11-30** (n° 20's question 1, no answer by 02:00): `privacy.md` is **unchanged**; the
  Computer's Classify box (its items' text, question and options to the farm's Classify service) gets no line of its
  own yet.
- **Default taken, 2026-11-29** (n° 19's question 1, no answer by 02:00): Blender Lab's two **screenshot tools stay
  on**. What the check showed: the picture goes to the farm's model with the request as an attached picture would, the
  farm keeps nothing, and Open WebUI keeps its copy in the person's data folder with the chat.
- **Default taken, 2026-11-29** (n° 19's question 2, no answer by 02:00): `privacy.md`'s PyPI line for the Blender
  tools is **unchanged** (it says pip installs "mcpo and blender-mcp"; Lab's server now ships with the client).
- **2026-11-27, the chat (16:04).** [BLENDER_LAB_MCP_PLAN](../plans/BLENDER_LAB_MCP_PLAN.md)'s two questions
  ("1 wheel, 2 yes"):
  - **The install route: the wheel.** Lab's server reaches a laptop as a wheel built once from Lab's commit `dbbf836`,
    shipped inside the client with its GPL-3.0-or-later licence and a link to its source, and installed from that
    file. Nothing is downloaded from Lab's site at a person's install.
  - **Lab's screenshot tools: allowed**, with a privacy line: pixels of the person's own Blender window (or one of its
    areas) go to the farm's model with the request, and nothing is kept but the chat on the person's computer.
  - Not asked, so unchanged: the background-Blender `_for_cli` tools stay off.
- **2026-11-27, the chat (14:22–14:23).** Blender (day question 4: **"yes"**): "I think we should use the 'official'
  blender lab MCP rather than the community one." The client's Blender tools move from the community `blender-mcp` and
  its BlenderMCP add-on to Blender Lab's MCP server and its **MCP** extension (Blender 5.1+), before the next release.
- **2026-11-27, the chat (09:20).** n° 18's question 1: **"1 yes"**. Open WebUI 0.13.5 does not start on Windows, so
  the client stays on **0.13.3**; the approved bump goes to the first release that starts on Windows (each session
  reads a new release's `utils/machines/managed.py` first).
- **2026-11-26, the chat (08:52).** n° 17's question 2: **"2 yes"**.
  [BLENDER_TOOLS_ENV_PLAN](../plans/BLENDER_TOOLS_ENV_PLAN.md) is built, then Open WebUI moves from 0.13.3 to
  **0.13.5** with its smoke tests; this overturns the default taken 2026-11-22. The plan's own question 2 takes its
  recommendation: Open WebUI restarts when the Blender toggle changes.
- **2026-11-24, the chat (08:45).** n° 15's question 2, the dev environment's Open WebUI (`sidecar/.venv`, 0.10.1,
  three versions behind the pin): **"yes"**. A session deletes the folder and makes it again at the pin
  (`sidecar/README.md` step 3).
- **Default taken, 2026-11-22** (n° 12's question 1, no answer by 02:00): Open WebUI **stays at 0.13.3**;
  [BLENDER_TOOLS_ENV_PLAN](../plans/BLENDER_TOOLS_ENV_PLAN.md) not built.
- **Default taken, 2026-11-22** (n° 12's question 4, no answer by 02:00): **nothing is released**; G14 and A29 wait on
  the local build `0.2.19+n12`, J16 on the next Farm app.
- **2026-11-20, the chat (12:46).** n° 11's question 2, `RAG_SYSTEM_CONTEXT=true`: "yes". An attached document goes
  into the system message and is read once per chat ([CONTEXT_128K_PLAN](../plans/CONTEXT_128K_PLAN.md) step 3).
- **2026-11-20, the chat (12:46).** n° 11's question 5, Open WebUI 0.13.4: "yes we can bump". The pin bump with its
  smoke tests, after the 128k build (invariant 5: a version bump, no LOL code change).
- **2026-11-18, the chat.** The repair button (OWUI_REPAIR_PLAN): yes. v0.2.19: go, after the repair button (released
  the same day).
- **2026-11-06.** Microsoft 365 waits for the school's and IT's go; no Google Workspace; the focus is consolidation,
  docs, better and faster models.
- **2026-11-05.** Open WebUI is not touched beyond what exists today, not even by a new REST call; what it does not do
  from its own buttons and env is built in our Electron app.
- **2026-11-05.** Inference, document reading, document search and speech never go to a cloud API.
