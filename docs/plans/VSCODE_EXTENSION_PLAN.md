# LlmOnLan in VS Code: LOL Vibe's agent, in the editor

Status: on hold, by the owner's word of 2027-01-02 (00:22): *"For now we wait on the vscode extension"*. Nothing is built, nothing is downloaded; its question is not asked again before they come back to it.

The owner, 2027-01-01, 23:09: *"We should reuse what we have and what works. I want it to feel like claude code extension."* The facts, their sources and what was not
checked: [VSCODE_EXTENSION](../research/VSCODE_EXTENSION_2027-01-01.md). Lines of our files: `d7ff9991`.

## What it is

A panel beside the code, in VS Code. The person opens a folder, clicks LlmOnLan's icon, and writes. The agent is LOL Vibe's, the same files; the model is the farm's, found by
itself. What it changes is shown in the editor, and can be taken back.

**For whom:** a student, a teacher or the owner who already works in VS Code, in their own folder. **Not for a class that starts:** LOL Vibe stays better there, with the page
beside the chat and its check after each reply, which VS Code will not have.

**Where it would be a bad idea**, said plainly:

- to have only the farm's model in VS Code. Cline gives it in its own panel, with five fields to fill; VS Code's own chat can be pointed at the farm by hand, in a mode that Microsoft removes by February 2027. So no small extension that only plugs the model in;
- to expect better answers. It is the same agent and the same model;
- to copy LOL Vibe into a second project. Two copies drift apart. If the two cannot be built from the same files, it is better not to do it.

## What "feels like Claude Code's extension" is made of

From its public pages ([overview](https://code.claude.com/docs/en/vs-code), [guide](https://code.claude.com/docs/en/vs-code-guide)) only. Nothing of its code, its name, its logo or its colour
is taken: the look is [LlmOnLan's](../context/design.md). *As is*: seen working in the trial of this evening. *To adapt*: the code exists, in another place or for another use. Sizes as in [the list of plans](README.md): S under a day, M a few days.

| What makes the feel | LOL Vibe has it | For VS Code | Size |
|---|---|---|---|
| An icon opens a panel beside the code, in the side bar or a tab | no | new: a few lines of the manifest | S |
| The conversation, written as it comes, with each step it takes | `render/thread-view.mjs` | **as is** | – |
| The message box: Enter, Shift+Enter, one button that becomes Stop | `ui/composer.mjs`, `app/controller.mjs:965` | **as is** (Stop: pressed from Node, not on the panel) | – |
| A word to it while it works | *Tell it*, `ui/composer.mjs:313` | as is (seen on the screen, not pressed) | – |
| The ring of what the conversation holds, and `/compact` | `ui/agent-memory.mjs:46` | **as is** (`/compact`: read, not typed) | – |
| A picture pasted in a message | `app/pictures.mjs` | as is (read, not run) | – |
| The open file and the selected lines go with the message, with a way to leave them out | no | new: the label above the box, and two events of VS Code | S |
| **@** names a file or a folder | no | new: a list that filters, over the files VS Code knows | S |
| Right click ▸ add to the chat; a key to go to the panel and back | no | new: the manifest, two commands | S |
| A change shown in the editor as a diff | our own small diff, `ui/project-panel.mjs:860` | new, and simpler: VS Code draws it | S |
| Yes or No before each change | for commands only: the card (`render/thread-view.mjs:380`), the question and its answer (`studio.ts:939`) | **to adapt**: the same card and channel, for changes. Seen in the trial: the card showed the change, and its Yes was heard | M |
| Keep a part of a change, or correct it in the diff | no | left for later: our agent's step takes the whole change or nothing | – |
| Plan first, then your go-ahead | `projects/agent.mjs:194`, `app/controller.mjs:725`; its button is in the Project panel (`:155`) | to adapt: the button goes to the message box | S |
| A mode with a name: ask, plan, change by itself | two switches of the three | to adapt: one menu | S |
| Go back to before a message | the whole of it in `studio.ts` (`restore`) and a list of versions, `ui/project-panel.mjs:873` | to adapt: an arrow under each message. Tried from Node with the versions kept apart | S |
| What this conversation changed, read only | `studio.ts` (`changes`), `ui/project-panel.mjs:860` | to adapt: opens VS Code's diff | S |
| The past conversations: search, rename, delete; back after a restart | `ui/sidebar.mjs`, `state/repo.mjs` | the list **as is**, behind a button; where they are kept is to adapt: in the data folder | M |
| The errors the editor underlines given to the agent | LOL Vibe looks at the page instead (`pageCheck.ts`, needs its window) | new | S |
| **And what Claude Code's has no need of:** the farm found by itself, the free places, the wait for one (`app/seat-wait.mjs`) | yes | as is (found from a typed address: run; by itself, and the wait: read, not run), and a line in the status bar | S |

Left out on purpose: several conversations at once in tabs (our agent does one thing at a time), a second model that
approves by itself, the cloud, plugins, a browser.

## One code, two houses

```
shell/src/main/        the agent: studio.ts and what it needs (20 files, none needs Electron to run)
shell/renderer/chat/   the panel: the same modules LOL Vibe loads
shell/vscode/          new, and small: the manifest, the extension (finds the farm, opens the panel, shows the diffs), the door
```

- **No copy in the repository.** `node scripts/build-vscode.mjs` compiles as today and puts the same files in the extension's package. One version number, one release, one set of tests.
- **The door is the only thing that differs.** LOL Vibe's panel asks everything through `projects/bridge.mjs`; behind it, LlmOnLan answers from Electron, and the extension by messages: 17 lines in the panel, in the trial, and the answers on the other side.
- **A check in `npm test`** that fails if one of those files starts to need Electron, or a module of the panel goes round the door (the second exists: lint rule 10).
- **The runtime (111 to 135 MB to download)** is not in the package. The extension takes the one of an installed LlmOnLan when its version is the right one (it is only read, never written). Else the panel shows
  the button LOL Vibe has, **Install the coding agent**, which fetches the same file from the same GitHub release, once.
- **A data folder of its own, on this computer, that the person can choose** (the rule of LlmOnLan's own data), with one agent folder for each folder that is open: LlmOnLan and VS Code open together never write over each other. Conversations are not shared between the two.
- **One place on the farm, not two:** the farm counts by computer, so LlmOnLan and VS Code on the same one share it.

## Steps

From step 1 on, each one is useful alone. The sizes are a guess from what the trial needed: nothing like it was built here before.

### Step 0: the same trial, in a real VS Code (S)

Tonight's trial, packed as an extension and opened in a VS Code downloaded in a folder apart (not the owner's), on Windows. The Mac comes with step 1, on the owner's. Nothing for a person to use yet.

**Done when:** the panel opens in VS Code's side bar, a message makes a page in a folder that has its own git, with the farm found and nothing typed, and the conversation is there after a restart. **If the panel or the agent does not run there, we stop and say so:** a day lost, no more.

### Step 1: it answers, and it works in your folder (M)

- The farm found as the client finds it, or typed once. In the status bar: its name and the free places.
- The panel, in the side bar or as a tab: our chat, *Stop*, the ring, the wait for a place, the past conversations of this folder.
- The agent works in the folder that is open. **Our versions are kept apart**, in our data folder: the person's git is never written. *Go back* under each of their messages, with the list of the files it will put back first, as their own later changes are in them.
- Files with unsaved changes are saved before a message goes, and it says so: the agent reads the disk.
- The same protections as LOL Vibe: nothing read or written outside the folder; no command unless it is switched on, and then each one asked.

**Done when:** on a Mac and on a Windows computer without administrator rights, a person installs the file, opens a folder that has its own git, asks for a page and a change, and goes back. `git log` and `git status`
are what they were. And the release check of the client still passes with the shared files.

### Step 2: you see each change before it is made (M)

- Three ways to work, by name in the message box: **Ask first** (before each change), **Plan first**, **Change by itself**. The first is the default here, as it is the person's own code.
- The question opens the change as a diff in the editor, the new side not yet on the disk. **Yes** or **No** in the panel. A *No* may say why.
- Moving and deleting ask too, and *Stop* counts as a *No*.
- After a reply: *See what changed*, the same diffs, read only.

**Done when:** of 20 requests on the two models, no file changes before its *Yes*, whatever the tool; a question left open for ten minutes still works; *No* leaves the folder byte for byte.

### Step 3: it knows where you are (M)

- The open file's name and the selected lines go with the message, shown on a small label with an **×** to leave them out.
- **@** names a file or a folder. Right click ▸ *Ask LlmOnLan about this*. Keys to go to the panel and back.
- The errors VS Code underlines in the files the agent changed are given to it after a reply: a little of what the page check does in LOL Vibe.

**Done when:** "make this shorter" on a selection of a 400-line file changes those lines and no others, 9 times of 10 on each model.

### Step 4: in the shop (S, and the owner's accounts)

The Marketplace, then Open VSX, from GitHub Actions. A page in our documentation. **Done when** a computer that never saw LlmOnLan finds it by its name in VS Code.

### Beside it, at any time: *Open in VS Code* in LOL Vibe (S)

A line in the project's **⋯** menu. It opens the project's folder by the address VS Code publishes for that (`vscode://file/…`,
[its page](https://code.visualstudio.com/docs/configure/command-line#_opening-vs-code-with-urls)). Useful with any extension, Cline too. Nothing new leaves the computer. **Done when** a click opens the project's folder in VS Code on Windows and on a Mac, and a computer without VS Code is told so in one sentence.

## What leaves the computer

To the farm and nowhere else, by LOL Vibe's rule: the message, and what the agent reads of the folder. No count, no report of ours. One download, if LlmOnLan is not installed: the agent's runtime, from our GitHub release, when the person asks for it. VS Code has [its own](https://code.visualstudio.com/docs/configure/telemetry), which this does not change.

**New, and the owner's to allow.** [privacy.md](../context/privacy.md) is the owner's: these sentences are proposed, not written there.

1. Before step 1: *LlmOnLan's extension in VS Code keeps copies of the folder you work in, before and after each reply, in LlmOnLan's folder on this computer, so that you can go back. What your `.gitignore` names is not copied. They never leave this computer, and you can delete them.* (A folder of 300 MB of photos makes 290 MB.)
2. Before step 3, asked again then: *With LlmOnLan's extension in VS Code, the name of the open file and the lines you have selected go to the farm's model with your message, unless you take them out with the ×. After a reply, the errors that VS Code underlines in the files it changed go too.*

## What it costs to keep

- VS Code publishes a version a week. What we stand on (webview, diff, status bar, files) is the old, steady part; its AI part, which moves, is not used.
- Each change in LOL Vibe's chat is in the extension too: one more thing to look at before a release, in one more window. This is the real price.
- Someone who installs the file (step 1) has to install each new one by hand, until step 4.

## Risks

| Risk | What is done |
|---|---|
| The panel does not behave in a real webview as in tonight's browser | Step 0, before anything else is written |
| The panel was drawn for a wide window | Seen: at 460 pixels the list of chats takes half of it. It goes behind a button (two lines of style in the trial); tables and wide code are looked at in step 1 |
| The agent changes a person's real work | Step 1 keeps versions, step 2 asks. Until step 2 is there, step 1 is for the owner's trials and not for a class |
| A folder with secrets (`.env`) | As with any coding agent, what it reads goes to the model; here the model is the school's. A `.env` that `.gitignore` names is in no version; **one it does not name is copied in ours**, on this computer |
| A folder of films | `.gitignore`, and a limit that says so and asks: no version of a folder over 1 GB without a yes |
| The school forbids extensions | Ask the IT team before step 4. Not known today |

## The question to the owner

**Do we build steps 0, 1 and 2?** Recommended: yes. Step 0 tells in a day if it holds, and 1 and 2 together are what you asked to feel. *Without an answer: nothing is built.* The yes would also mean:

- the first sentence above, on the copies, goes in privacy.md, in these words or yours;
- it is first a file in our release, for you and a few people. The Marketplace is step 4, and asks you again: it needs an account of yours and a name that can never be changed.
