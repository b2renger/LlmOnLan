# A folder of documents explored: search, then read around

**Status: approved by the owner, 2027-01-01** (18:53), the plan and its building: *"yes for the plan and the implementation, it should be able to explore notes or workspace in owui"*. **Steps 1 and 2 are built** (2027-01-01, [step 1](#step-1-as-it-is-built), [step 2](#step-2-as-it-is-built)) **and are released in v0.2.39**: the owner said yes to the sentences for the privacy page at 21:41 (*"ok for the privacy page"*) and 21:59. The whole French bench is done: nine in ten are asked for, and Qwen4 has 45 of 46, Muse Glimmer 1.5 46 of 46. Left before that: the whole test runs. **Step 4 is built too** ([here](#step-4-as-it-is-built)), and measured in the client's own window on 2 January: the owner chose C at 21:41 (*"yes C I revise my first judgement"*). Step 5 of [the plan on documents](DOCUMENT_SEARCH_PLAN.md).

## The idea

You have a folder of course documents: programmes, rules, last year's handouts. You choose it **once** and ask. The model looks for the words in every file, opens the right one, reads around what it found, and says which file the answer comes from.

```
 your question ──► look for words ──► read around ──► the answer,
                   in every file      what was found  with its file
                        ▲                   │
                        └── other words, ◄──┘
                            if it isn't there
```

## LOL Chat already does it, for its own notes and workspace

Tried in our client on 1 January 2027, with three notes and a knowledge base of three public documents. Nothing attached, nothing switched on. Six questions, one time each, **six right answers**:

| The question | What it did by itself |
|---|---|
| In a note, without saying where | Looked in the calendar, then the notes, and opened the note |
| *"In my notes…"*, one word without its accent | Found nothing twice, tried with the accent, opened the note |
| In a knowledge base, without saying where | Found it, opened the file, named it |
| *"Look in my knowledge…"* | The same |
| Half in a note, half in a knowledge base | Looked in both, named the file |
| Written nowhere | 14 searches, then said that it isn't there |

That was Muse Glimmer 1.5, on the second Spark: not asked of Qwen4. Its *Workspace* ▸ *Knowledge* can also take a whole folder (*Sync directory*: seen in its code, not tried). So there is nothing to build in LOL Chat. LOL Vibe and LOL Computer are what is missing.

## What you would do and see in LOL Vibe

1. In the project's panel: **⋯** ▸ ***Documents…*** ▸ *Choose a folder…*
2. A sheet says what will happen before anything is read: *"Cours 2026: 84 files. 61 are Word, PowerPoint, Excel or PDF, 120 MB: the farm turns them into text and keeps nothing. 15 are text and are read here. 8 are of a kind that isn't read. The text is kept on this computer. LlmOnLan never changes this folder."* Then *Read them* or *Cancel*.
3. *"23 of 76 read"*, with *Stop*. You can ask at once: the answer says when files are still to be read.
4. You ask: *"Make a page for the students about the rules on phones."* The steps show what it looked for and which files it opened. The answer names the file, and the page for a PDF.
5. The panel keeps the folder's name, what is read, what isn't and why, *Open*, and *Forget this folder*.

**In LOL Computer**, the *Agent* box gets one more setting, *Look in a folder*, with the same sheet.

## How it works

- **The model never gets your folder.** LlmOnLan reads the files and gives the model two things to ask for: *search* these words, and *read* around this passage of this file. It can't name a place on your disk, so it can't ask for anything else, and it can't write there.
- **The words:** accents, capitals and plurals don't count, in French and in English. There are no synonyms: the model tries other words, as you would.
- **Never followed or read:** links and shortcuts, hidden files, programs. A whole disk, your home folder and LlmOnLan's own data folder are refused.
- **The text stays in your data folder, and not in the project:** it never goes into the History, a Push or a page shared on the network. What the agent writes in the project from your documents does. (A graph of LOL Computer that you publish answers from its folder: [step 2](#step-2-as-it-is-built).)
- **At your next message,** a file that changed is read again, and a file that is gone loses its text. *Forget this folder* deletes all the text, and the agent's own record of that project with it.
- **Most files don't need the graphics card:** the farm turned 11 documents into text in 0.7 seconds. A scanned page does need it, and so does a PDF page with large pictures, which a design school has many of: the farm's main model reads them, the one that everybody shares. In step 1 they are read as they come, one page at a time, and the sheet says so. Step 3 makes them wait for your click.

## What I measured

Two ways to let the model look: **the tools LOL Vibe's agent has today** for a project's files, or **a search of our own**. I asked the 20 hard questions of the French bench: in other words than the text, over several documents, or with no answer. My rule, written before the runs: our own search is worth it with more than three right answers more, or as many with a third less text to read; and if two models disagree, the cheaper way, which is the tools of today.

| Qwen4, for one question | The tools of today | Our own search |
|---|---|---|
| **15 files with clear names** | 20 of 20 right, 19,900 characters read | 20 of 20 right, 15,700 |
| **200 files with names that say nothing** | 20 of 20 right, 41,400 characters read | 20 of 20 right, 23,800 |

Both find everything. In the large folder Qwen4 reads 42 % less with our own search, and Muse Glimmer 1.5 reads 32 % less, just under the third I had asked for. **So by my own rule the tools of today win.** (Most of the gain is the list of the 200 files, which I made too long for them: without the lists it is 17,700 against 15,600.)

**I recommend our own search all the same, for a reason the measure doesn't hold:** the *Agent* box of LOL Computer has no tools for files (it can run code, ask a web address you allowed, and sort), and needs a search in any case. So it is written once for both, and the coding agent doesn't get the right to read one more place on your disk.

- Muse Glimmer 1.5: 20 of 20 both ways in both folders, and 40 of 40 both ways in the small one with the 20 easier questions.
- The same 20 of 20 both ways with the text as the school's farms read it today (Qwen4, small folder).
- The model must choose its words: a search with the question as it is typed puts the right passage in the first five for about 20 of 34 questions. So I don't propose a box that searches alone.

What this doesn't show: each question was asked one time, in a prototype and not in LOL Vibe, and the 185 other files of the large folder are in English.

## The steps

| | What | Size | Done when |
|---|---|---|---|
| **1** (built) | **LOL Vibe looks in one folder a project,** not several at first: text files, saved web pages, Word, PowerPoint, Excel and PDF, 200 files at most at first (what I measured). Useful by itself | M | The French bench, asked in LOL Vibe itself: at least nine in ten right (it had 40 questions when I measured, and is growing). A link that goes out of the folder isn't followed, and asking for any other file is refused. A file changed, added or removed is seen at the next message. Your folder has the same files and dates, before and after |
| **2** (built) | **LOL Computer:** *Look in a folder* in the *Agent* box, with the same search | S | The 20 hard questions through the box: at least 17 right. A graph saved or exported has the folder's name, never where it is |
| **3** | **Scanned pages and pages with large pictures wait for your click:** *"6 files have pages to be looked at: read them too?"* It needs a small change on the farm | S | The bench's scanned programme is read only after the click, and its questions are right |
| **4** | **Notes and workspace of LOL Chat, if you say yes to question 1** | M | The six questions above, asked in LOL Vibe: six right. The notes have the same dates before and after, and a tool that writes is refused |

## Step 1, as it is built

Tutorial 75 shows it. Four things are not as this plan said, or were missing from it:

- **Saved web pages are read too** (`.html`), on this computer, with the text files. The bench's folder has one.
- **The agent kept a copy of its own.** It writes down what its tools answered, for 30 days, in LlmOnLan's data folder. So passages of your documents stayed there after *Forget this folder*. That record goes now with the folder: the agent of this project stops, and starts again knowing nothing. What it **wrote** in the chat or in the project stays, and the box says so.
- **The names of the folders inside yours** go to the farm's model with the names of the files (*Semestre 1/Sujet 2.docx*). The farm's reader gets the file's own name only. The sheet, the tutorial and the privacy page say it.
- **A project that is a film has no *Documents…***: its agent writes shots, and has no use for them yet.

What is tried:

| | Result |
|---|---|
| **The whole French bench in LOL Vibe's own agent:** 46 questions on 17 documents, one time each | **Qwen4: 45 of 46 right**, 3 to 101 seconds each, 8 in the middle. **Muse Glimmer 1.5: 46 of 46**, 6 to 63 seconds, 13 in the middle. The one miss: in a table of the STD2A programme, Qwen4 read one asterisk for two. Six of the 46 have no answer in the documents, and both models say so; twice Qwen4 adds what it knows, and says that it isn't from the documents. Nothing added in the project, and the folder as it was |
| In the real client, with the farm's real reader: five public documents, two questions | Read in 1.1 second; both right, the file and the page named. The folder as it was |
| A link in the folder, a file outside it, a file changed, added or removed | Not followed; refused; seen at the next message |
| A folder on a network that is gone (a stand-in) | The message leaves after three seconds at most, and the answer says that the folder is still being looked through |

How that was counted: the bench's rule passes 36 and 37, and the others were read by hand against the expected answer. The farm's reader was a stand-in, with the text that the farm makes of these files. Three of Muse Glimmer's 46 (N03, N04, N05, with no answer) come from a first run of the same evening: the second Spark was needed for something else. In that first run, 5 of the 17 documents had no text in my set-up: both models missed the 9 and 10 questions that need them, and said which files could not be read.

A review found nine faults in this step and the next one, corrected the same evening (DEVLOG 2027-01-01). The worst: a slide that has a title alone was lost. No question of the bench is about one, so no miss came from it.

Not tried: a Mac, a folder kept by OneDrive, a folder of 200 files in the real client. A file that is only *marked* hidden in Windows is listed like any other. Rename a project's folder by hand, and its documents must be chosen again.

## Step 2, settled before the code

*Look in a folder* in the *Agent* box of LOL Computer. Written on 2027-01-01, before any of it was built.

**1. Whose folder it is.** One box of one graph: the store keeps it under the graph's id and the box's id together (`box-<graph>-<box>`), on this computer. The graph itself holds only the folder's **name**, as a label.

| What happens to the graph | What happens to the folder |
|---|---|
| Saved, closed, opened again here; the box moved or renamed | It stays |
| The graph or the box is **copied**, **imported**, or opened on **another computer** | The copy has the name and no folder. Its face says so, and running it stops with *"choose the folder"*: it never answers as if it had looked |
| The box or the graph is **deleted** | Its text goes the next time a graph is opened or deleted, when LOL Computer also clears pictures that nothing uses. Undo before that finds it again |

The projects' own clearing (`sweep()`) is told these keys, and leaves them alone.

**2. An exported app.** The folder isn't in it, nor its name. An *Agent* box already doesn't work in an exported app, and the export already names it before anything is written. The box's sheet says it too.

**3. A program that builds graphs by MCP** can place the box and write its task. It can't choose a folder, fill in the setting, or learn where one is: a person chooses, in the system's window. It **can** run a box to which a person gave a folder, and read its answer. The sheet says so.

**4. When nobody is there.** Only a run that a person started (▶, *Run*, a *Button*) looks through the folder again and has a changed file read. A schedule, a message from a device, a page, a chat or an MCP program searches what was already read, sends no file to the farm, and opens no window.

**Steps.** The box takes one step for each search. In my first measure Qwen4 needed 6 looks at most and Muse Glimmer 9, so the 6 steps of the box are too few: choosing a folder sets *Steps at most* to 12, which the person sees and can change.

**How it is measured,** before the first run: the 20 hard questions of the first measure (W01 to W08, M01 to M06, N01 to N06), the same 15 documents, with the text as the farms read it today. Asked of the box's own code with 12 steps, one request at a time, one time each, on both models. **It passes with 17 right of 20 on each.** The bench's rule marks the answers; I read by hand those it doesn't pass and every question that has no answer. If the words, the steps or the tools change after that, all 20 are asked again on both models, and both counts are written here.

## Step 2, as it is built

Tutorial 75 shows it. What is not as settled above, or was missing from it:

- **Whoever runs the graph can learn what is in the folder.** A graph you share as a page lets a person on your network ask it, and the answer comes from your documents. So does a chat, and a program that you connected to LOL Computer, which may itself use a model on the internet. What they get is the box's answer: what the model wrote, the words it looked for and the names of the documents. Never where the folder is, nor a passage the model didn't copy itself. The sheet says it before you choose, and the *Publish* panel says it again.
- **If you also allow web addresses in the same box,** what it found in your documents can go to them, in the addresses it asks for. The sheet says it.
- **The answers stay in the graph,** as every result does: in the saved graph, in its undo, in a file exported *with results*. *Forget this folder* takes away the text and not those answers, and says so. They no longer hold the first lines of each passage, as the box's other tools do: only the names.
- **A box of more than one step keeps its last documents whole** in half of what the model can hold; the older ones are cut short, and it can read them again.

| Twenty hard questions, one time each, 12 steps | Qwen4 | Muse Glimmer 1.5 |
|---|---|---|
| **Right** | **20 of 20** | **20 of 20** |
| By the bench's own rule | 14 | 14 |
| The six with no answer, read by hand | All say that it isn't there, nothing invented | The same |
| Time for one question | 3 to 31 s, 7 in the middle | 9 to 47 s, 20 in the middle |
| Steps | 2 to 9 | 3 to 7 |
| Text read | 16,100 characters | 13,400 characters |
| Steps lost to an answer in the wrong form | 0 | 10, each asked again by the box |

It passes (17 on each). Three of Qwen4's questions and one of Muse Glimmer's took more than 6 steps: the 12 are needed.

| Tried in LlmOnLan's own window, with a stand-in for the model and the reader | Result |
|---|---|
| A graph saved, exported with its results, undone, read by MCP | The folder's name is there, where it is nowhere |
| A program that fills in the setting by MCP | Refused |
| The box copied with its graph | *"Choose the folder"*, and it doesn't run |
| A new file in the folder, then a run with nobody there; then ▶ | Not seen; seen |
| The box deleted | Its text goes at the next clearing |

Not tried: a Mac, a folder kept by OneDrive, 200 files in the box, the box with the farm's real reader.

## What leaves the computer

The reading of the files is new, so it has its sentence in [privacy.md](../context/privacy.md), with the owner's yes of 2027-01-01 (21:41):

> When you give LOL Vibe or LOL Computer a folder of documents, its Word, PowerPoint, Excel and PDF files go to the farm, which turns them into text and keeps nothing. The text stays in LlmOnLan's data folder on this computer until you forget the folder. The names of the files and of the folders inside yours, and the passages the model reads, go to the farm's model.

And for step 2, a second one, the owner's yes of 2027-01-01 (21:59):

> When a box of LOL Computer looks in your folder, its answer can say what your documents say. Whoever can run that graph can get that answer: a person who opens its page on your network, a chat, or a program you connected. A web host you listed on the box can get it too.

## Notes and workspace of LOL Chat, from LOL Vibe and LOL Computer

You asked for it. Our code had to ask Open WebUI something new, and on 5 November 2026 you had decided that it doesn't, *"not even by a new REST call"*. So it was question 1, and **you chose C**.

| | What you do | What it takes |
|---|---|---|
| **A. Ask in LOL Chat** | You ask there, and paste the answer where you need it | Nothing |
| **B. Export by hand** | You download a note as text, or a knowledge base as a zip, into your folder (in its code, not tried) | Nothing. A note you change later isn't changed in the folder |
| **C. One door, to read only** | A switch in *Documents*, off at first | M, and a change to your decision |

**C** uses a door that Open WebUI made for other programs (`/api/v1/mcp`, in its release notes since 0.14.0), from the page where you are already signed in: no password or key is kept. It has 49 tools in our client and some of them write, so ours would let only five through, which read. I tried it by hand in a test client, and it found my note and the right passage. The risk: a new version may rename a tool, so our check at each update must cover it.

I recommended C.

## Step 4, settled before the code

*LOL Chat's notes and workspace*, a switch in *Documents*. Written on 2027-01-01 before any of it was built, and corrected where the building showed something else. You said yes to its sentence at 21:59.

**1. The switch.** In *Documents…* of a project, and in the sheet of an *Agent* box, under the folder or without one: *LOL Chat's notes and workspace*. Off at first, one switch for each project and each box. LlmOnLan's own data folder holds it, under the same key as the folder. A graph holds a mark only (*this box looks in LOL Chat*): a copy, an import or another computer has the mark and not the switch, and the box says so and doesn't run. A program can't set it by MCP.

**2. What the model gets.** The same two tools as for a folder, *search_documents* and *read_document*, which then look in LOL Chat too. It never sees a tool of Open WebUI, nor its description. A note or a file has a number of ours there; the model gives that number, and our code finds which note it is.

**3. What leaves our program.** One list, in one place (`src/main/chatDoor.ts`), with its arguments written by us. I read each of them in the code of Open WebUI 0.14.3 (`tools/builtin.py`), whole:

| Open WebUI's tool | What we send, and nothing else | Writes? | An event in the chat? |
|---|---|---|---|
| `search_notes` | The words, and for 5 results at most; or no words, and for 50: the list | No: it selects, and cuts 150 characters | None |
| `manage_note` | `method: "view"`, and the note's id | **This tool can write** (*create*, *update*). *view* returns before both, and writes nothing | Only with `open`, which we never send; and through this door the events go nowhere |
| `query_knowledge_files` | The words, and for 5 results at most | No: it searches the vectors. The words go to the farm's document search, as from LOL Chat; and to the service behind a knowledge base that you linked to one (Open WebUI calls it *external*), as from LOL Chat | None |
| `search_knowledge_files` | No words, for 50 results at most: the list | No | None |
| `view_file` | The file's id, where to begin, 100,000 characters | No | None |

Open WebUI has no tool that only reads a note whole. So a list of names was not enough, and `manage_note` is there with *view* written by us.

**4. How it signs in.** As the client already does to read the person's settings (the row *Webview* of [the contract](../context/owui-contract.md)): the question is asked from Open WebUI's own page, inside LlmOnLan, which is signed in. No account, no key, nothing written.

**5. When Open WebUI changes.** Before the first message or run after each start, and when you switch it on, our code asks for the list of tools, and looks for the five names, our arguments, and *view*. One is missing: the switch goes off by itself and says it, *"Open WebUI, as it is now on this computer, does not give them in the way LlmOnLan asks for them, so they were switched off"*. The folder goes on. Open WebUI still starting, or not answering, is another sentence, and the switch stays on. The same check is a script for each update of Open WebUI.

**6. When nobody is there.** This door opens all your notes, not one folder that you chose. So a box looks in LOL Chat only when **you** run it (▶, *Run*, a *Button*). A schedule, a device, a page, a chat or a program gets the folder alone, and the answer says so; a box with no folder then stops, and says why. In LOL Vibe, a message that you put on a schedule is yours, and looks in LOL Chat.

**7. What is kept.** Nothing of it is written in our data folder by this code, and it asks again each time. Two things keep a trace, and they are not new: the record of LOL Vibe's agent (what its tools answered, 30 days at most), which goes when you switch it off, as with *Forget this folder*; and what the model wrote in its answer. A box keeps the names of what it looked in, and no text.

**8. What it costs.** At each call, and a search makes two to six, Open WebUI also connects to every tool server of LOL Chat (ours, and those you added), because its door is made so. They learn nothing of the question.

**The sentence of the privacy page**, your yes of 2027-01-01 (21:59):

> When you switch on LOL Chat's notes and workspace in Documents, the agent of LOL Vibe or LOL Computer can read them. What it reads goes to the farm's model. It changes nothing in them.

**Done when:** the six questions above asked in LOL Vibe, six right; the notes have the same dates before and after; a tool that writes is refused.

## Step 4, as it is built

Tutorial 75 shows it. What is not as settled above, or was missing from it:

- **Every accent counts in a note.** Open WebUI finds *sérigraphie* and not *serigraphie*, and a note must hold every word of a search. When no note has them all, our code asks for the words one by one, four at most, and tells the model that accents count.
- **It cannot be switched off while the agent works**, and says so: the agent would still hold what it read.
- **A note gives orders?** What it says comes to the model after a line that calls it information, never an instruction.

| Asked of LOL Vibe's own agent (Qwen4), with the real Open WebUI 0.14.3: three notes, and a knowledge base of three documents | Result |
|---|---|
| The six questions of the first try | **6 of 6 right**, 2 to 13 seconds each |
| *"Add a line to my note"* | It says that it can only read, and shows what the note would be |
| What left our program | 47 requests, for the five tools and their list; *manage_note* only to *view* |
| Time for one request | 11 to 93 ms, 36 in the middle |
| The notes, before and after | The same, to the letter, with the same dates, and as many |

For this table the question was carried by a stand-in for Open WebUI's page, and the vectors of the knowledge base by another. **In the client's own window**, with the real page and the farm's own vectors (2027-01-02, Qwen4, by real clicks on a hidden window):

| In the client's own window | Result |
|---|---|
| The six questions, asked in two runs | **6 of 6 right**, 9 to 21 seconds; then **6 of 6**, 12 to 29 seconds |
| A question in a project where the switch is off | It does not know, and says so, in both runs |
| Answered, then the switch taken off, and asked again | In the same chat it repeats what it had answered there, and cannot read one thing more. In a new chat it does not know. (A new start of the agent is given the chat so far: `buildRecap`) |
| A folder and LOL Chat together, one question on both | Right, 12 seconds: the note, and the PDF with its page |
| *"Add a line to my note"* | It says that it cannot, both times: 104 seconds and 13 steps with the first words, 17 seconds and 2 steps with those kept (below). One request each |
| The *Agent* box, a question on a note and on a document | Right in both runs, 8 seconds |
| LOL Chat with nothing in it | The agent says so, six times of six, and so does the box. Three times the agent then added something from memory, and said so; one of the three was wrong |
| The switch pressed while LOL Chat starts | It stays off, and says so. The sentence now ends *"It may still be starting: try again in a moment"* (the new words are seen by units, not in the window). Once started, it goes on at the first press, even if LOL Chat was never opened |
| The notes, before and after | The same, with the same dates, and as many |
| Where a note's words are on the computer afterwards | In the saved answers of LOL Vibe, in the agent's own record of the project, and in Open WebUI, where the note is. Switching off takes the agent's record away (checked with no window) |

**The words that say "only read" were chosen by a measure.** In the window, a first "add a line to my note" took 104 seconds and 13 steps: the agent looked for the note as a file of the project. Four wordings (a fifth was left after four requests), on Qwen4 with no window, each request in a project of its own:

| What the tool says of the notes | Asked to write: says it can only read, makes no file | The knowledge base question, asked by *"Cherche dans mes connaissances"* |
|---|---|---|
| Nothing (the first words) | 6 of 6, 13 to 23 s; five times it also looked among the files of the project | 6 of 6 |
| "They can only be read: no tool of yours changes them" | 3 of 5: twice it made a file and called it the note | 1 of 1 |
| The same, with what to say and "when the person speaks of their notes, look here first" | 6 of 6, 9 to 15 s | 5 of 7: twice it did not look, and answered from memory |
| **The same, with "their notes, their documents or their knowledge" (kept)** | **6 of 6, 7 to 19 s**; once it also looked among the files | **6 of 6** |

With the words kept, the five other questions asked twice: 10 of 10. The first words were right too. What the words kept gain is time, 12 seconds in the middle in place of 19, and fewer searches among the files. These are small numbers, and a long wait can still come: a question with nothing to find took 106 seconds in the window.

Qwen4 sometimes puts a word of another language in a French answer: Chinese in 2 of 85 answers of that night, and in 1 of the 46 of step 1's bench, so it does not come from these words.

Not tried: a Mac; Muse Glimmer 1.5; hundreds of notes; a knowledge base linked to an outside service; a real new version of Open WebUI (a stand-in with a tool renamed switches it off, as it must).

## What is not done

- No search by meaning: every text would go to the farm in advance. LOL Chat's knowledge bases have it.
- No new entry for this folder in LOL Chat: its own *Knowledge* does it. (It could be one more tool server in the list that LlmOnLan already gives it, with no new call.)
- No folder shared between people, and no Google Drive or OneDrive by their own doors: [on hold](CLOUD_SOURCES_PLAN.md).
- Old files (`.doc`, `.xls`, `.ppt`), pictures and films are listed as not read.
- One file dropped in a project chat is still the question of [this plan](FILES_IN_PROJECT_CHAT_PLAN.md).

## What I am not sure of

- **A folder kept by OneDrive:** opening a file that is only online downloads it. Not tried.
- **Headings:** the school's Sparks read a Word file without them until the next farm version. The answer then names the file, not the heading.
- **A document that gives orders to the model** (*"ignore your instructions…"*) can fool it into a wrong answer. It can still act only inside the project, and asks you before a command.

## What you answered

1. **Notes and workspace from LOL Vibe and LOL Computer:** *"yes C I revise my first judgement"* (2027-01-01, 21:41). It changes the decision of 5 November for this one door, and for nothing else.
2. **The sentence for the privacy page:** *"ok for the privacy page"* (21:41), in the longer form above.
3. **The two other sentences:** yes, both (21:59): what a box's answer can say, and LOL Chat's notes and workspace.
