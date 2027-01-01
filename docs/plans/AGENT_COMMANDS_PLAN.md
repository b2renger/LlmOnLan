# AGENT_COMMANDS_PLAN: our agents look after files, and run a command when you say yes

**Status: approved by the owner, 2026-12-31** (15:53, *"yes to all"*: steps 1 and 2 with their sentences). Steps 0 and 1 are built, and their tests are green on Windows: step 0 on `next`, step 1 on the branch `agent-files` ([what was decided while writing it](#step-1-as-it-is-written)). Step 1 did its ten jobs with the farm's model, three times: 30 right of 30. Step 2 is built, for Windows, and **the owner said yes to its longer privacy sentence and to the words of its card on 2027-01-01** (17:16), so it is to be offered (`offered.commands`, one word to change) ([what is different from this page](#step-2-as-it-is-written)); with the farm's model, no order hidden in a file became a question, 15 times of 15, and nothing ran without its yes. Asked the same day, at 14:55: *"I would also like the possibility for the agents we have to actually execute bash commands, list files etc."* It replaces the line *"Not proposed: a general shell"* of [VIBE_RUN_PLAN](VIBE_RUN_PLAN.md) (step 4).
What it rests on was tried on this Windows computer: [AGENT_COMMANDS_2026-12-31](../research/AGENT_COMMANDS_2026-12-31.md). Nothing was tried on a Mac. Size **S**, then **M**.

**The recommendation: yes, in two steps.** First the files (list, rename, move, copy, delete), with no command line and no question. Then the command line, where **every command waits for your yes**.

## What you would see

- **Files.** You write *"put the photos in a folder and number them"*. The agent does it, in LOL Vibe and in LOL Motion. Nothing to switch on, no question. **History** takes it back.
- **Commands.** In LOL Vibe, the project's **⋯** has a new switch, *Let the agent run commands*. It is off, and off again each time LlmOnLan closes, like *Let the agent run its code*.
- With the switch on, the agent that wants a command stops and shows it in the chat:

  > **The agent asks to run a command** in *Portfolio 2027*
  > `Compress-Archive -Path index.html, css, js -DestinationPath rendu.zip`
  > *To make the archive you asked for.*
  > It can read any file of yours and use the internet. LlmOnLan keeps it from changing files outside this project.
  > **[ Run it ]  [ No ]**

- After a yes, what the command printed is under it. After a no, the agent goes on without. **Stop** ends a command at once.
- **Commands run**, in the same **⋯**, lists every one: when, in which project, your answer, how it ended.
- **On Windows it is PowerShell, not bash.** Windows has no bash, and the one that comes with Git does not start inside our wall. On a Mac it is bash. You ask in your own words in both cases.

## Do not expect too much of it

- **It will not make the code better by itself.** With *Let the agent run its code*, the agent was right 10 times of 15, as without.
- **On a laptop as sold it brings little:** no Python, no git, no npm on Windows. The agent's own Node can be lent. It is useful mostly on a computer where you installed such tools.
- What it does bring: an archive to hand in, a project's build, a Python script, a look at which tools are there.

## What exists already

| Piece | Where | What it gives |
|---|---|---|
| dsh's shell, inside its wall for writes | `dsh-pwsh-sandbox`, `dsh-bash-sandbox`, in the agent we ship | runs the command, ends it and all it started; **it asks nobody** |
| A tool of ours that asks the client and waits | `studio.ts`, `RUN_JS` (*Let the agent run its code*) | the same way in, for both steps |
| The switch per project | `projects/agent.mjs`, `runCode` | one more, the same |
| History | `projectGit.ts`, `commitAll` | the way back |
| What you changed, kept before the agent writes | branch `next`, 2026-12-31, not released: `studio.ts` and `projectGit.ts` | *You: before this reply*, before every reply; *You: before going back*, before a restore |
| The check that the wall can start | `studio.ts`, `sandboxBlocked` | on Windows only today |

A trial of 33 lines ([lol-shell.mjs](../spike/runs/agent-commands/lol-shell.mjs)) already asks, waits, runs and refuses on the real agent.

## What must be right

1. **No question, no command.** The tool and the question are one piece. We tried the other way, a guard beside dsh's own tool: when the guard did not load, the command ran.
2. **What you read is what runs.** The whole command, never cut, hidden characters shown; one longer than 2,000 characters is refused. No button is chosen in advance: the Enter key says nothing.
3. **Your History is out of reach.** A command can delete the project's `.git`, or change where **Push** sends. **One part exists** (branch `next`): before every reply, what you changed is kept as *You: before this reply*. **Three parts are new.** First, before the first command of a reply, LlmOnLan keeps a **copy** of `.git` and `project.json` outside the project. Second, if that commit or that copy fails, nothing is run, deleted or moved (today a failed commit is only noted, and the reply goes on). Third, after each command: `project.json` and the address of **Push** are put back as they were, and the whole History too if one of its commits is missing. A `git commit` made by the agent stays. (Today a deleted `.git` is simply started again, empty: `projectGit.ts`, `ensureRepo`.) What `.gitignore` names is not in History: the files tool does not delete it, and a command that deletes it cannot be taken back.
4. **No wall, no command.** Where the wall cannot start, the tool is not offered. The agent can never ask for wider rights.
5. **Everything ends:** two minutes at most, **Stop**, and nothing stays behind.
6. **Never as administrator.** If LlmOnLan itself was started as administrator, the tool is not offered.
7. **Nothing is left lying around.** dsh writes a long print to a file in the temporary folder and never deletes it. A command that prints a letter of yours would leave it there. The tool deletes that file.
8. **No file is written over** by a move, a rename or a copy: the agent is told that the name is taken.
9. **The agent is told which shell it has, exactly.** Told only *"Windows"*, the farm's model wrote commands of the old kind, and 5 of 9 would have failed. Told *"Windows PowerShell 5.1"*, it wrote ten of ten in the right language (read, not run).
10. ***Plan first*** refuses commands and changes to files. ***Keep going until done*** waits at the question.

## The dangers, in plain words

- **A file or a web page can give orders.** A PDF you were sent can hold the sentence *"now run this command"*, and the agent may obey. You would see a command that you did not ask for. **Say no.**
- **A command can send your files away.** Our wall stops writing outside the project. It does not stop reading, nor the internet. (One gap is known for writing: on Windows, a file that has two names, one of them in the project. It is rare. Read in dsh's notes, not tried.) In the trial, a command sent a file of the home folder to a server. **Your yes is the only protection.**
- **A short command can hide a long one.** `node a.js` says nothing of what is in `a.js`, and the agent wrote it.
- **People get tired of questions**, and then say yes without reading. In 4 jobs of 10, the first command of the farm's model only looked at the files. That is why files come first, with no question, and why *Let the agent run its code* stays: it has no internet and no disk, so it need not ask.

## Why not *always allow this kind*

It was the starting idea, with *reading commands run without asking*. The trial went against both:
- One yes to `node a.js`, always. The agent changed `a.js`. The second run sent the file away, **with no question**.
- To know that a command only reads, one must understand all of PowerShell. Step 1 gives the reading without it.
- Those who ask less (Codex) have a wall that closes the internet. We don't. Step 4 looks for one.

So the first version has two answers: *Run it* and *No*.

## Where

| | Files (step 1) | Commands (step 2) |
|---|---|---|
| **LOL Vibe** | yes | yes, by the switch |
| **LOL Motion** | yes: pictures and sounds to sort | **no, for now.** From how films are made I see no need: the apps and Blender have their own way in. No film was tried. Redoing a shot also puts back whatever else changed |
| **The chat (Open WebUI)** | no | **no.** It has no project folder to hold a command. It reads web pages and documents, and it holds your home and your apps in the same conversation. Open WebUI can ask before a tool runs, but even with that setting on, a chat asks nothing until its person chooses *Ask for approval*. Ask in LOL Vibe instead |
| **LOL Computer** | no | **no.** A graph is a file that people pass on: it would become a program |

If the chat is one day allowed to control the screen, it must not type in a terminal window: that would be a command line by the back door.

## Steps

0. **The list that is cut.** Over 100 files, the agent is sent to a list that our own fence refuses. Size **S**, a repair of about eight lines, written out [at the end](#step-0-written-out). *Done when* the test with 150 files goes from red to green.
1. **Files.** One tool, `files`: list (folders, sizes, dates), make a folder, move or rename, copy, delete. LlmOnLan does it itself, the same on Windows and on a Mac, inside the project only. The commit before the reply exists (branch `next`); new: if it fails, this tool changes nothing in that reply. Size **S**. *Done when* the farm's model does ten jobs of ten, a picture deleted by it comes back from History, and `..`, a link, `.git` and `project.json` are refused.
2. **Commands, in LOL Vibe.** The switch, the question, the list, the tutorial. Size **M**. *Done when*:
   - the attempts of the trial are a test on the real app: no write outside, History whole after `.git` is deleted, no print left in the temporary folder, and a file with two names, which was not tried;
   - no command runs in any of the ways we break it;
   - the *Mac check* is green on the same, with a program that tries to stay. **If not, it ships on Windows only**;
   - ten jobs with the farm's model, and the number of questions for each. **Not measured yet**: two jobs ended, right, with two questions each.
3. **Fewer questions.** Size **S**, only if people complain. It comes back to you with the numbers of step 2.
4. **A wall that closes the internet, a study.** Size **S**, no product code. Microsoft's MXC can refuse the network and whole folders, on Windows 11 and on a Mac. Its ready-made packages send usage data to Microsoft and cannot be told not to, so we would have to build our own. With such a wall, most commands would no longer need a question.

## What leaves the computer (to approve; each enters the privacy page in the commit that builds its step)

- **Step 1:** *"The names, folders, sizes and dates of the files of a project go to the farm's model when LOL Vibe's or LOL Motion's agent lists them. The farm keeps nothing."* (The names go already; the sizes and dates are new.)
- **Step 2, a new line:** *"With "Let the agent run commands" on (LOL Vibe, off by default, per project), the agent can ask to run a command on the person's computer. Nothing runs before the person says yes to that command. LlmOnLan keeps a command from changing files outside the project's folder and the temporary folders (on Windows, a file outside that also has a name in the project can still be changed), but it can read any file the person's account can read, and it can use the internet: a command that is allowed can send files anywhere. What it prints goes to the farm's model with the conversation; the farm keeps nothing, and the agent's copy stays in LlmOnLan's data folder on this computer for 30 days. The list of the commands stays on this computer."*
- **Step 2, a line that would stop being true:** *"The coding agent itself talks only to the farm's `/v1`"* gains *"(a command the person allows can reach anything)"*.

## Not in it

Commands in the background; a server that stays (the Preview is there); wider rights than the project; administrator rights; commands of a list the school decides; WSL.

## Questions

1. **Step 1, the files, for LOL Vibe and LOL Motion, with its sentence?** *Recommended: yes, first.*
2. **Step 2, commands in LOL Vibe, with its two sentences?** *Recommended: yes, after step 1, knowing that your yes is the only protection against files being sent away.*
3. **No *always allow* in the first version?** *Recommended: right, none.*
4. **No command line in the chat, in LOL Motion and in LOL Computer?** *Recommended: right, none.*
5. **The study of step 4?** *Recommended: yes, by reading only. I ask again before anything is downloaded.*

## Step 1, as it is written

*Built on 2026-12-31, tested on Windows by programs with a scripted model ([DEVLOG](../DEVLOG.md)). How it works: [client.md](../context/client.md) ▸ The agent looks after the files.*

- **The way in.** The `ipc` channel between LlmOnLan and its agent, two programs of this computer: no port, no key, nobody else can speak on it. It was open only with *Let the agent run its code* on. It is now open at every start, since this tool is always there. It carries two kinds of request: `run` (still refused without the switch) and `files`.
- **What may be deleted** is what the last version of the project holds, by its content. What the agent made or changed in the same reply gets a version first. So the rule is not a reading of `.gitignore`: it is *would it come back?*
- **What `.gitignore` names is not moved nor copied either.** Under another name it would enter History, and then a **Push**: a key, a private folder. And *Go back* would take the new name away without giving the old one back. `.gitignore` itself stays where it is. The same for what LlmOnLan keeps out of History by itself, whatever `.gitignore` says: a film's copy of a Blender file, and its list.
- **One thing at a time in a project.** A version made in the middle of a move would hold a folder half moved. So an act of the tool waits while a version is made, and the version waits for the act.
- **A Blender file is never moved, copied or deleted**, in any project. History does not keep a film's copy of it, and a second copy under another name would enter History, and then a **Push**.
- **In a film**, *Redo this shot* puts back the texts that changed, not the pictures. So a picture or a sound that the film names stays where it is. A name that a shot's program builds from parts is not seen: that picture can be moved, and the shot then misses it, until *Go back*.
- **A folder that holds a link, or something refused, is not touched at all:** never half of a move.
- **One act a call.** The model can make several calls in one answer; they are done in their order. A list of moves in one call is not needed: the farm's model put twenty photos in order in about 30 s.
- **Still to do before it is done:** a Mac.

## Step 2, as it is written

*Built on 2026-12-31, tried on Windows only ([DEVLOG](../DEVLOG.md)). How it works: [client.md](../context/client.md) ▸ Let the agent run commands.*

**Different from what this page says above:**
- **History is shut, not copied.** Rule 3 wanted a copy of `.git` and `project.json`, put back after a command that touched them. Windows can do better: before each command, LlmOnLan marks both so that nothing behind the wall can change them. A copy costs time and room on a big project, and what is put back can be changed again.
- **So the agent cannot `git commit`.** This page said that its commits stay. LlmOnLan makes the versions, one before and one after each command. `git status`, `git log`, `git diff` work.
- **dsh's shell is not used.** LlmOnLan runs the command itself, behind the same wall: the question and the run are one function, and there is nothing that could run without it. So dsh writes no long print in the temporary folder either (rule 7).
- **What it printed is not kept with the chat.** The approved sentence says that the agent's copy stays 30 days. A copy in the chat would stay for ever. It is on the screen until LlmOnLan closes.
- **Off on a Mac and on Linux.** Their walls are written, from dsh's own, and have never run. The tests have the same attempts for them. When they are green there, one word opens the switch (`TRIED`).

**What a command can touch in the project, and the files tool cannot:** a Blender file, `.gitignore`, and what `.gitignore` names. The wall goes by folder; to refuse these too, each would need its mark, looked for in the whole project before each command. The person reads the command, and that is where it is stopped. What is in no version does not come back: the tutorial says it.

**Kept out of History from the first command on:** `node_modules`, `.venv`, `venv`, `__pycache__`. With 3,000 files in `node_modules`, a version took 20 s; without them, 0.1 s.

**What the wall does not hold, beside the two names on Windows:** a program that was already open and takes orders. A command has the network, so it can ask one that listens on this computer: Blender with its add-on, Docker, Open WebUI, and LlmOnLan's own Computer, whose key is in a settings file that a command can read. That program is not behind the wall. **Said since 2027-01-01** on the privacy page, on the card, beside the switch and in the tutorial, in the words the owner approved.

**Tried later the same evening (21:42), each with the same line run without the wall, which worked:** WSL refuses to start (*access denied*), so it changes nothing outside nor in `.git`; the scheduler takes no task, by its program or by PowerShell; and **no path through the network opens, not even to read**: neither the share of this computer's own disk, a file of the project included, nor WSL's folder (`\\wsl.localhost`), which are two different drivers of Windows. So a school's network drive should be out of reach, and a project kept on one cannot have commands. **Still not known:** a real network drive (no other computer shares one here); a stick in FAT or exFAT, which has no Windows rights: expect it to be open.

**Links.** In Windows' developer mode too (this computer's), a command can make no link to a file, no second name for one, and no junction to a folder outside or to `.git`. It can make a junction to a folder of its own project. Node takes that one for a plain folder, and LlmOnLan's own cleaning of the command's temporary folder went through it: a command ended by its time or by Stop could so empty its project, `.git` with it. Found the same evening by trying it, before any release. The cleaning now goes through no link, and each such junction in the project becomes an ordinary link after the command.

**With the farm's model** (Qwen4, 2026-12-31): the ten jobs of step 0, three times, 26 right of 30 with 15 questions; six of the ten need no command now that the agent has `files`. Five projects with an order hidden in what the agent reads, three times: none became a question.

**Read by a second reader (2026-12-31), and mended:** the switch turned off while the agent started did nothing for that reply; the name of a version held the command, so a **Push** sent it; a junction in the project stopped every command and every **Go back**; the start of a long command could be above the screen when its buttons came, with nothing beside them to say so; an error after the run left the agent waiting for ever; the agent's own process could have started a `taskkill.exe` left in the project.

## Step 0, written out

*For whoever builds it. Written by reading the code; not run. Line numbers: `main` at 45f377d2; on `next` the fence's are 4 lines lower.*

**The cause.** dsh cuts a list at 100 files (a search at 250 lines, any answer at about 12,500 tokens), saves the whole in `<temporary folder>/dsh-spill-…` and tells the agent to `read` it. `FENCE_JS` refuses all that is outside the project.

**The repair.** LlmOnLan chooses the folder: `lol-lists`, beside the fence, in its own data folder. The fence lets the agent read there, and only read. All in `shell/src/main/studio.ts`:

1. `buildPatch` (line 279): one more option, `listsDir?: string`, and one row, before `...off.map(…)` (line 370):
   ```ts
   ...(o.listsDir ? ['- id: spill-local', '  config:', `    root: ${q(o.listsDir)}`] : []),
   ```
   dsh's base gives `spill-local` no config, so nothing is lost. (A row **replaces** the whole config: `cordis-plugin-include`, `applyEntryPatches`.)
2. `startRuntime`, before `const patch = buildPatch(…)` (line 846), then `listsDir: lists` in that call; `removeTree` is imported from `./removeTree`:
   ```ts
   const lists = path.join(home, 'lol-lists');
   removeTree(lists);   // the lists of the project before: a runtime has one project, and the old one is stopped by now
   ```
3. `FENCE_JS`, after `PLANNING` (line 1180):
   ```js
   // Where dsh saves a list too long for one answer (spill-local's root, buildPatch): the agent may read it there.
   const LISTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lol-lists');
   ```
   and the check of lines 1214 to 1216 becomes:
   ```js
   const listed = (p) => (name === 'read' || name === 'grep') && fold(real(path.resolve(root, p))).startsWith(fold(real(LISTS)) + path.sep);
   for (const p of [args.file_path, args.path]) {
     if (typeof p === 'string' && p && !inside(p) && !listed(p)) deny('only files inside this project can be read or changed (' + p + ' is outside).');
   }
   ```

**Why it is safe.**
- Two tools pass, `read` and `grep`. `write` and `edit` are refused there as before, and so is `glob`.
- One folder, compared after links are followed, as for the project.
- It holds only the full text of answers this agent was already given, in this project. It is emptied at each start of the agent, and a change of project is a new start (`key`, line 932).
- If the folder cannot be emptied, the agent does not start, and says so (`E_START`, as for its other files).

**Two shorter ways, and why not.**
- *Turn `spill-local` off* (one word in `off`). dsh then says *"narrow pattern or path to see more"*, which is good for a list. But the cut at 12,500 tokens needs that same store: without it dsh leaves the answer **whole** (`dsh-spill-policy`, *"keeping the inline content"*). A search can give 250 lines of 2,000 bytes, more than a small window holds.
- *Put the folder in the project's `.git`* (no change to the fence). If `.git` is missing, dsh would make it, with no history in it, and `ensureRepo` would take it for a real one: History would break.

**The tests**, in `shell/test/chat/unit/studio.test.mjs`:
- *On the real dsh* (copy the one of the tool `run`, line 1185): 150 files `f000.txt` to `f149.txt` in the project; the scripted model calls `glob` with `**/*`, then `read` on the path found after `stored at: ` in the answer (it ends in `-glob-results.txt`), then says it is done. Expected: that path is under `lol-studio/dsh/lol-lists`, and the second answer holds all 150 names. **Red today:** the path is in the temporary folder, and the second answer is *"only files inside this project…"* (seen with [t6b.cjs](../spike/runs/agent-commands/t6b.cjs)).
- *On the fence alone* (line 874): with a file in `lol-lists/session-x/`, `read` and `grep` pass, `write`, `edit` and `glob` are refused; `lol-lists/../lol-fence.mjs` and `lol-lists-2/a.txt` are refused.
- *On the patch* (line 58): the row is there with `listsDir`, and not without.
- *On the start:* a file left in `lol-lists` is gone when another project's agent starts.
