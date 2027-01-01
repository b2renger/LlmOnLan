# A folder of documents explored: search, then read around

**Status: approved by the owner, 2027-01-01** (18:53), the plan and its building: *"yes for the plan and the implementation, it should be able to explore notes or workspace in owui"*. Nothing is built yet: the building waits for the answers at the end. Step 5 of [the plan on documents](DOCUMENT_SEARCH_PLAN.md).

## The idea

You have a folder of course documents: programmes, rules, last year's handouts. Today you attach files one by one. With this you choose the folder **once** and ask. The model looks for the words in every file, opens the right one, reads around what it found, and says which file the answer comes from.

```
 your question ──► look for words ──► read around ──► the answer,
                   in every file      what was found  with its file
                        ▲                   │
                        └── other words, ◄──┘
                            if it isn't there
```

## LOL Chat already does it, for its own notes and workspace

I tried it on 1 January 2027 in our client: three notes, and a knowledge base of three public documents. Nothing was attached and nothing was switched on. Six questions, one time each: **six right answers**.

| The question | What it did by itself | Right? |
|---|---|---|
| In a note, without saying where | Looked in the calendar, then in the notes, opened the note | yes |
| *"In my notes…"*, a word typed without its accent | Found nothing twice, tried with the accent, opened the note | yes |
| In a knowledge base, without saying where | Found the knowledge base, opened the file, named it | yes |
| *"Look in my knowledge…"* | The same | yes |
| One half in a note, one half in a knowledge base | Looked in both, named the file | yes |
| Written nowhere | 14 searches, then said that it isn't there | yes |

That was Muse Glimmer 1.5, on the second Spark. Not yet asked of Qwen4, whose Spark was busy.

- **Your folder can go there too:** *Workspace* ▸ *Knowledge* has *Sync directory* in its menu (seen in its code, not tried).
- **Two limits.** In the notes, every word must be there, with its accents. And LOL Chat can also change a note without asking you first (read in its code, not tried).
- So we have nothing to build in LOL Chat. What is missing is in LOL Vibe and LOL Computer.

## What you would do and see in LOL Vibe

1. In the project's panel: ***Documents*** ▸ *Choose a folder…*
2. A sheet says what will happen, before anything is read: *"Cours 2026: 140 files. 96 are Word, PowerPoint, Excel or PDF, 210 MB: the farm turns them into text and keeps nothing. 30 are text and are read here. 14 are of a kind that isn't read. The text is kept on this computer. LlmOnLan never changes this folder."* Then *Read them* or *Cancel*.
3. *"23 of 126 read"*, with *Stop*. You can ask at once: the answer says when files are still to be read.
4. You ask: *"Make a page for the students about the rules on phones."* The steps show what it looked for and the files it opened. The answer names the file, and the page for a PDF.
5. The panel keeps the folder's name, how many files are read, which aren't and why, and two buttons: *Open* and *Forget this folder*.

**In LOL Computer**, the *Agent* box gets one more setting, *Look in a folder*, with the same sheet.

## How it works

- **The model never gets your folder, only the text of it.** LlmOnLan reads the files and writes their text in a folder of its own. The agent can list, search and read there, and nowhere else outside the project. It can't write there.
- **Never followed or read:** links and shortcuts, hidden files, programs. A whole disk, your home folder and LlmOnLan's own data folder are refused.
- **The text stays in your data folder, beside the projects and not in them.** So it never goes into a project's History, a Push or a page shared on the network. What the agent writes in the project from your documents does.
- **A file that changed is read again**, and a file that is gone loses its text, at your next message: LlmOnLan compares sizes and dates. *Forget this folder* deletes all the text.
- **By words only.** There are no synonyms: the model tries other words, as you would. Nothing waits for the graphics card, except a scanned page.

## What I measured

**Two ways to give the folder to the model**, on the French bench (15 public documents), with the text read as the next farm will read it. First the 20 hard questions: asked in other words than the text, or over several documents, or with no answer.

| | The search and reading tools that LOL Vibe's agent has today | A search of our own, passages with their headings |
|---|---|---|
| Right, of the 20 | **20** | **20** |
| Calls for one question | 4.2 | 5.3 |
| Text given to the model | 23,700 characters | 18,700 characters |
| Time | 47 s | 59 s |

I had written the rule before: our own search only if it gives more than three right answers more, or as many with a third less text. It gives a fifth less. **So I recommend the agent's own tools:** less to build, and as good.

- **All 40 questions with the agent's own tools:** 40 right (34 by the bench's rule, 6 read by me). Our own search is still being asked the 20 others.
- **With the text as the school's farms read it today:** still running.
- **This was Muse Glimmer 1.5.** Not yet asked of Qwen4, whose Spark was busy.
- **Without a model,** the words of the question as it is typed put the right passage in the first five for about 20 of 34 questions. So the model must choose its words, and I don't propose a box that searches alone.
- **The farm reads a folder fast when nothing is scanned:** 11 documents in 0.7 seconds.

What this doesn't show: these are 15 files with clear names, asked one time each, in a prototype and not in LOL Vibe itself. Step 1 is judged in LOL Vibe.

## The steps

| | What | Size | Done when |
|---|---|---|---|
| **1** | **LOL Vibe looks in one folder a project:** text files, Word, PowerPoint, Excel and PDF. The sheet, the panel, the changes followed, *Forget*. Useful by itself | M | The bench's 40 questions, asked in LOL Vibe itself: at least 36 right. A link, a `..` and a full path out of the folder are all refused. A file changed, added or removed is seen at the next message. The folder has the same files and the same dates, before and after |
| **2** | **LOL Computer:** *Look in a folder* in the *Agent* box | M | The 20 hard questions through the box: at least 17 right. A graph saved or exported has the folder's name, never where it is |
| **3** | **Scanned pages wait for your click:** *"6 files are scanned: read them too?"* They are read by the farm's main model, which everybody shares. In step 1 they are read as they come, one page at a time, and the sheet says so. It needs a small change on the farm | S | The bench's scanned programme is read only after the click, and its questions are right |
| **4** | **Notes and workspace of LOL Chat, if you say yes to question 1** | M | The six questions above, asked in LOL Vibe: six right. The notes have the same dates before and after, and a tool that writes is refused |

## What leaves the computer

Two things are new, so the privacy page needs a sentence, and your yes before it ships. I propose:

> When you give LOL Vibe or LOL Computer a folder of documents, its Word, PowerPoint, Excel and PDF files go to the farm, which turns them into text and keeps nothing. The text stays in LlmOnLan's data folder on this computer until you forget the folder. The names of the files, and the passages the model reads, go to the farm's model.

[The plan on documents](DOCUMENT_SEARCH_PLAN.md) said of this step *"by words only, which sends nothing new"*. That is true of the search and not of the reading, and I corrected it there.

## Notes and workspace of LOL Chat, from LOL Vibe and LOL Computer

You wrote *"it should be able to explore notes or workspace in owui"*. LOL Chat does it. For LOL Vibe and LOL Computer, our code would have to ask Open WebUI something new, and on 5 November 2026 you decided that it doesn't, *"not even by a new REST call"*. So I built nothing, and it is question 1. Three ways:

| | What you do | What it takes |
|---|---|---|
| **A. Ask in LOL Chat** | You ask there, and paste the answer where you need it | Nothing |
| **B. Export by hand** | You download a note as text, or a knowledge base as a zip, into your folder (both are in its code, not tried) | Nothing. It is a copy: a note you change later isn't changed in the folder |
| **C. One door, to read only** | A switch in *Documents*: *Notes and workspace of LOL Chat*. Off at first | M. It changes your decision of 5 November |

**C in detail.** Since version 0.14.0 Open WebUI has a door made for other programs, `/api/v1/mcp`, described in its release notes. LlmOnLan would ask from the page where you are already signed in, so no password or key is kept. The door has 49 tools in our client and some of them write: ours would let five through (find a note, read a note, search the knowledge by meaning or by exact word, read a file) and nothing else. I tried it by hand in a test client: it found my note and the right passage. Open WebUI's other addresses (`/api/v1/notes/`, `/api/v1/knowledge/`) would do it too, but they are made for its own pages, and we would need four or five. **The risk:** a new version may rename a tool, so the check we run at each update must cover it.

**I recommend C, after step 1 works.** It is what you asked for, by a documented door that our code only reads. Until you say yes, it is A.

## What is not done

- No search by meaning in the folder: every text would go to the farm in advance. LOL Chat's own knowledge bases have it.
- Nothing is written, moved or renamed in your folder.
- No folder shared between people, and no Google Drive or OneDrive by their own doors: [on hold](CLOUD_SOURCES_PLAN.md).
- Old files (`.doc`, `.xls`, `.ppt`), pictures and films are listed as not read.
- One file dropped in a project chat is still the question of [this plan](FILES_IN_PROJECT_CHAT_PLAN.md).

## What I am not sure of

- **Large folders.** I measured 15 files. The agent's tools show 100 file names and 250 lines found at most, so a folder of a thousand may need the other way after all. I propose 500 files and 500 MB at first.
- **A folder kept by OneDrive**, with files that are only online: opening one downloads it. Not tried.
- **Headings.** The school's Sparks read a Word file without its headings until the next farm version. The answer then names the file, not the heading.
- **A document that gives orders to the model** (*"ignore your instructions…"*). The agent can only act inside the project, and asks you before a command. It can still be fooled into a wrong answer.

## Questions for you

1. **Notes and workspace of LOL Chat from LOL Vibe and LOL Computer: A, B or C?** Recommended: **C**, as step 4, to read only. It changes your decision of 5 November for this one door. *If you don't answer:* A, and nothing is built.
2. **The sentence for the privacy page, above: yes as it is?** *If you don't answer:* step 1 is built and not released.
3. **One folder a project, or several?** Recommended: one at first. *If you don't answer:* one.
