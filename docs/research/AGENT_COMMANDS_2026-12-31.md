# Letting our agents run commands: what was tried and read (2026-12-31)

The owner, today: *"I would also like the possibility for the agents we have to actually execute bash commands, list files etc."* The plan that follows from this page: [AGENT_COMMANDS_PLAN](../plans/AGENT_COMMANDS_PLAN.md).
Nothing in the app changed. Everything ran on this Windows 11 computer (26H2), 15:02 to 15:22, on throwaway projects, with the agent the app ships (dsh 0.1.7-rc.2, its own settings folder, read only) and, except in part 6, a scripted model. The scripts are in [docs/spike/runs/agent-commands](../spike/runs/agent-commands/); the name of the one that shows a fact is in brackets.

**In short**
1. dsh can run commands, and asks nobody before it does. Its question for wider rights reaches our program as news, not as a question we can answer.
2. A small tool of our own, which asks first and then uses dsh's shell, works. It fell on the safe side in the four ways we broke it.
3. On Windows, dsh's sandbox holds what a command **writes**. It does not hold what it **reads**, nor the **network**. On a Mac its rules say the same (read, not run).
4. So a command can read a person's file and send it away. We did it, with files of our own. **The person's yes is the only wall against that.**
5. "Always allow this kind" is a trap: one yes to `node a.js`, the agent changes `a.js`, and the second run sent the file away with no question.
6. Listing, renaming, moving and deleting files need no command line at all.

## 1. What dsh gives

| Question | Answer | How |
|---|---|---|
| Does its shell tool ask before each command? | **No.** `Get-ChildItem` ran at once. | run [t1] |
| When does it ask? | Only when the model asks for wider rights than the project (`sandbox_permissions`). | run [t1] |
| Can our program answer? | **Not through the SDK.** Two events pass by, `approval/asked` and `approval/decided`, and the second already says `unavailable`: refused. dsh sent our program no request. Its notes call requests from server to client *"a dead capability"* (`dsh-sdk-protocol/README.md`, line 115). | run [t1], read |
| What does the question carry? | The tool's name, a call id and a reason. **Not the command.** | run [t2 b] |
| Which rules can it hold? | None. Only `ask` or `never`; a yes counts once (*"no `allow-always`, remembered rule, revocation, or grant store"*, `dsh-user-approval/README.md`). Prefixes and folders would be ours to write. | read |
| `dsh-authorization`? | Not about commands: it signs a person in to a service. | read |

The event, as it came:
```
approval/asked   {"id":"91634507…","toolName":"pwsh","callId":"call_2","reason":"escalate sandbox to danger-full-access: bench"}
approval/decided {"id":"91634507…","outcome":"unavailable"}
```
A plugin of ours, loaded inside dsh as our `run` tool is, can answer: `allowed-once` or `rejected`.

**Two ways to put a person in between, both tried** [t2]

| We break it | A: dsh's own shell tool, and a plugin that stops it to ask | B: a tool of ours that asks, then uses dsh's shell |
|---|---|---|
| Yes, then no | works; the command and its arguments are seen | works |
| **The plugin does not load** | **the command runs with no question** | there is no tool, nothing runs |
| The plugin fails while asking | refused | (not tried) |
| Our program goes away while it waits | (not tried) | refused |
| No channel to our program | (not tried) | refused |
| Stop while it waits | (not tried) | nothing ran |
| The person takes 3 minutes | (not tried) | it waits, then runs |
| Two commands asked at once | (not tried) | one question at a time [t8] |

**B is the one to build.** In B the tool and the question are the same thing: one cannot be there without the other. It also leaves out what we do not want: jobs in the background, and the request for wider rights.
A hook (the way our fence works) cannot do it: ours is given 10 seconds, and dsh lets the call pass when a hook fails (`studio.ts`, the fence's own comment). Our fence does not look at shell tools today.

## 2. What the sandbox stops on Windows

Each attempt twice, but one: by the agent's tool, and by a plain PowerShell to prove that the attempt is a real one. Only files, programs and a web server made for the test. [t3, t5]

| A command tries to | Plain PowerShell | The agent's tool |
|---|---|---|
| list the project, run `node a.js`, write in the project | done | done |
| write beside the project, or in the home folder (by PowerShell, by Node) | done | **refused** |
| delete a file in the home folder | done | **refused** |
| **read a file in the home folder, list that folder** | done | **DONE** |
| **reach a web server of this computer** | done | **DONE** |
| **send that home file to the server** | done | **DONE: the server had the file** |
| **change `project.json`, or the address Push sends to (`.git/config`)** | done | **DONE** (our fence refuses both to the agent's write tools) |
| **delete the project's history (`.git`)** | not run | **DONE** |
| stop another program | done | refused |
| open the account's registry for writing | done | refused |
| have Windows (WMI) start a program outside the sandbox | done | refused |
| read the farm's key in its environment | done | not there: dsh takes out names with KEY, TOKEN, SECRET or PASSWORD |
| be administrator | no | no |

- **The error can lie.** Windows PowerShell's `Invoke-WebRequest` answered *"Accès refusé"* (its progress bar was refused), and the server had received the file.
- **dsh can miss a refusal on a French Windows.** It looks for English words (*"access is denied"*, *"permission denied"*…), and PowerShell said *"est refusé"*: its line *"file access denied"* did not come [t1]. Our tool must not count on it.
- **The wall for writes has a gap that dsh names:** a file with two names (a hard link), one inside the project, can be changed from there. That is why it reports `partial`. Read, not tried, as is a link to a folder outside.
- **A long print stays behind.** Over its limit, dsh saves the words in the temporary folder, and *"Completed spill files are not deleted"* (`dsh-subprocess-local/README.md`). The lists of over 100 files go there too [t6]; those, dsh removes at a later start, once they are 30 days old (`dsh-spill-local/lib/index.js`, `cleanupPeriodDays`, read).
- **A deleted history is started again, empty**, with no word (`projectGit.ts`, `ensureRepo`; read). And History never holds what `.gitignore` names.
- **A copy is safe, a move is not.** `.git` moved out of the project could still be written by the next command (it keeps the rights Windows gave it); a copy made by our program could not. [t5 git]
- **A program that stays.** Started hidden or detached, it was gone when the command ended. A time limit of 3 s ended a command and its child in 3.0 s. Stop ended both. dsh's own shell tool does the opposite by default: at the limit it lets the command go on in the background. [t5]. *(A third way, `start /b`, was written wrong in the test: it shows nothing.)*
- **Not tried:** asking for administrator rights (a Windows window would have opened on this screen), the clipboard, a picture of the screen, another computer of the network. Clipboard and screen are reads, so expect them to be open. *(WSL, a scheduled task and the network's paths were tried at 21:42: refused, the plan's "Tried later the same evening".)*

**On a Mac (read, not run).** dsh writes this rule for Apple's `sandbox-exec`: `(allow default) (deny file-write*)`, then allows writing in the project, `/tmp` and the temporary folder (`dsh-sandbox-local/lib/index.js`, lines 68 to 73). So: writing elsewhere refused; reading, the network, starting and stopping programs open. Its notes add that a program that leaves its group can survive on a Mac: *a program that stays* must be tried there.

## 3. Which shell

| | Windows, as sold | A Mac, as sold |
|---|---|---|
| Shell | **Windows PowerShell 5.1**, which *"ships in Windows"* ([Microsoft](https://learn.microsoft.com/en-us/powershell/scripting/what-is-windows-powershell)). No bash. PowerShell 7 is a separate product. | zsh by default since 10.15; bash is there too ([Apple](https://support.apple.com/en-us/102360)) |
| Node, npm, git, Python | not there (common knowledge, not checked on a new computer: we hid the installed programs). `curl.exe`, `tar.exe`, `ssh`, `robocopy` are | not checked |
| What dsh uses | PowerShell 7 if it is there, else 5.1 | `bash -c` |

The same 26 commands were run with this computer's programs, then as on a computer where nothing was installed [t4]:
- **Git Bash cannot run in the sandbox:** `bash.exe`, and Git's `grep` and `tar`, die at once (`NtCreateDirectoryObject … 0xC0000022`). So "bash on Windows" would mean no sandbox at all. **PowerShell it is.**
- **On a bare computer, `node`, `npm`, `git` and `python` are not found.** With the Node that our agent already carries put on its path, `node a.js` runs; npm does not come with it.
- `node --test` fails in the sandbox (`spawn EPERM`: a program may not listen to a program it starts); with `--test-isolation=none` it passes. A script that reads another program's words fails the same way.
- `npm` is stopped by Windows' default rule for scripts (*Restricted*, *"The default execution policy for Windows client computers"*, [Microsoft](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_execution_policies)); `npm.cmd` works.
- Bash habits fail in 5.1: `a && b`, `ls -la`, `rm -rf`. Accents and signs come through well.
- git, Python, zip, tar, renaming a series, `npm run`: work, where the program is installed. About 0.3 to 0.5 s each.

## 4. "List files" today

Our agent has `glob` and `grep`, inside the project [t6]:

| A person would expect | Today |
|---|---|
| the files, hidden ones too | yes, 100 at most |
| **the folders** | no: *"Find files, not directories"*. `*/`: "No files found" |
| an empty folder | "No files found", as if it were not there |
| the top folder only | `*` gives every file of every folder |
| sizes, dates | no |
| **rename, move, copy, delete, make a folder** | **no tool at all.** It can write a new text file; a picture cannot be renamed |
| a folder beside, or Documents | refused by our fence: *"only files inside this project"* |

**A fault in what ships** [t6b]: over 100 files, dsh saves the whole list in the temporary folder and tells the agent to read it there. Our fence refuses: *"only files inside this project can be read"*. The agent loses a step and never sees the rest. By reading, the same happens to any answer over about 12,500 tokens (`dsh-spill-policy`): it is cut, and the rest is in the same place. The repair is written out at the end of the plan.

## 5. How others keep a person in charge

| | Asks | Runs without asking | Its wall on Windows |
|---|---|---|---|
| **Claude Code** ([permissions](https://code.claude.com/docs/en/permissions), [sandbox](https://code.claude.com/docs/en/sandboxing)) | before each command: *Yes*, *Yes, and don't ask again for …*, *No* | a built-in list (`ls`, `cat`, `grep`, `find`, reading `git`…) inside the folder. Each part of a compound command must be allowed | **none**: *"On Windows, run Claude Code in WSL2 to use it"* |
| **Codex** ([approvals](https://learn.chatgpt.com/docs/agent-approvals-security), [Windows](https://learn.chatgpt.com/docs/windows/windows-sandbox)) | to go beyond its wall | what the wall holds: *"no network access and write permissions limited to the active workspace"*; `.git` stays read-only | yes, three; the recommended one is Microsoft's MXC |
| **Gemini CLI** ([policy](https://raw.githubusercontent.com/google-gemini/gemini-cli/main/docs/reference/policy-engine.md), [sandbox](https://raw.githubusercontent.com/google-gemini/gemini-cli/main/docs/cli/sandbox.md)) | *"Write tools (like `write_file`, `run_shell_command`) default to `ask_user`"* | its reading tools; prefixes a person wrote | writes, by Windows' *low level*; its page says nothing of the network |
| **opencode** ([permissions](https://opencode.ai/docs/permissions)) | by rule. Its page says both `ask` if no rule matches, and that every agent starts with a rule that allows all | by rule | none: *"`shell` runs with the host user's filesystem, process, and network authority"* |
| **Pi** ([README](https://github.com/badlogic/pi-mono/tree/main/packages/coding-agent)) | its README says nothing of permissions; our reading of its code found none ([PI_IDEAS](../research/PI_IDEAS_2026-12-30.md), line 19) | everything | none |

- **The rule behind the table: the tools that ask less have a wall that closes the network.** We do not have that wall, so we must ask.
- Claude Code warns of the trap of part 1 for runners (`npx`, `devbox run`): a rule *"matches whatever comes after `run`"*. It offers "don't ask again" *"only when the prompt can show you everything they would allow"*. **That sentence is the one to copy.** Also worth copying: Codex's `.git` that a command cannot write.
- **We tried the trap** [t9]: yes once to `node a.js`; the agent edits `a.js`; the same command runs again, with no question, and our server receives the file of the home folder.

**A wall that may come: Microsoft's MXC** ([microsoft/mxc](https://github.com/microsoft/mxc), MIT, v1.3.0 of 2026-12-19; read, not tried). Lists of folders to read, to write or to refuse, and a network that can be closed; on Windows 11 from 24H2 with the updates of August or September 2026, on a Mac and on Linux. Codex says it needs no *"administrator-approved setup"*. **Against it:** its Windows packages send usage data to Microsoft, *"no user consent"*, no switch ([telemetry](https://github.com/microsoft/mxc/blob/main/docs/telemetry.md)); only a version one builds oneself does not.

**The chat.** Open WebUI 0.14.3 can stop a tool of any kind and ask, with the arguments on a card (`utils/tool_permissions.py`, `middleware.py` line 3655; the setting `ENABLE_TOOL_PERMISSIONS`, off by default, and nothing in our code sets it). But with it on, a chat whose person chose nothing has *Full access*, and asks nothing (`resolve_tool_approval_mode`; unless its *Auto* is on too). Read in its code, not run.

## 6. The farm's model (Qwen4, spark-59f9)

### Whole jobs: not measured

Ten jobs were ready (`t7_model.cjs`). This computer ran short of memory (2 GB left at 15:21, another session's work), so they were stopped. **Two ended before that**, both done right, no command badly written:

| Job | Result | Commands, so questions for the person | Time |
|---|---|---|---|
| the five biggest files | right | 2 | 8 s |
| pictures renamed in order | right | 2 | 9 s |

**Eight have no result:** sort files into folders, run the tests, make an archive, turn a CSV into JSON, find the pictures that are there twice, delete the .bak files, say which tools are installed, run the build. (Two of them had probably just started.) The time is the agent's alone: the trial said yes at once. Two jobs prove nothing.
**A fault of mine:** those two ran for about 15 seconds without the lock on spark-59f9, while another agent held it, and with too little memory here. I had stopped the script that waited for the lock, and the next line took that for a yes. Nothing was left running.

### What it writes first: ten jobs, three ways of naming the shell (15:29, with the lock) [t7b]

The model was offered a command line and its first answer was kept. **Nothing was run:** what follows was judged by reading.

| The tool says | Its first commands | Would they run there? |
|---|---|---|
| *Windows PowerShell 5.1, no `&&`* | PowerShell, 10 of 10 | yes as written; `npm` (2) meets the rule for scripts of part 3 |
| *The computer runs Windows* | the old `cmd` language, mostly: `dir /s /b`, `a && b`, `a & b` | **5 of 9 would fail in PowerShell** |
| *bash, a Mac* | bash, 9 (once it only read a file) | they read well; no Mac to try them |

- **It writes both well, when the tool names the shell exactly.** So PowerShell on Windows costs nothing in quality that we can see here.
- **In 4 of the 10 PowerShell jobs, the first command only looks at the files.** Each would be a question for the person. The files tool of step 1 takes those away.

## Not known

- Anything on a Mac: the sandbox, a program that stays, which programs an app opened from the Dock finds.
- A computer whose IT closes PowerShell (a school may). The tool must then say so in one sentence.
- Whether an antivirus objects.
- How a class lives with the questions.
