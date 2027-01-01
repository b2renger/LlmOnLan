# LOL Vibe's agent inside VS Code (2027-01-01)

The owner, 1 January, 22:58: *"Should we write our own vscode extension ? from what we have in lol vibe"*, then at 23:09: *"We should reuse what we have and
what works. I want it to feel like claude code extension."* The plan that follows from this page: [VSCODE_EXTENSION_PLAN](../plans/VSCODE_EXTENSION_PLAN.md).

*Run* means done here this evening. *Read* means the official page or the public source, the same evening (Microsoft's documentation at its commit of
20 December 2026, VS Code 1.151). **No VS Code window was opened, nothing was installed, nobody signed in anywhere.** Claude Code's extension was read in its public
documentation only; its code was not opened. Lines of our files are those of `d7ff9991`; the agent that ran was compiled from `7ad9c485`, the evening's
earlier `main` (since then `studio.ts` has some twenty lines more).

## The answer

Yes, and most of it exists. LOL Vibe's agent was started this evening from a plain Node program, with no LlmOnLan window: it made a page and turned its title
blue, on a real Spark, with **no change to our code**. Three small changes (about 25 lines on a copy) then let it work in any folder without touching the person's own
git, and ask before each change.

LOL Vibe's chat, its files unchanged, ran in a page under the security rules VS Code asks of a panel, with that agent behind it (the copy with the three changes). Seventeen lines stand in the panel for LlmOnLan's window.
So the extension is LOL Vibe in another house, not a second program.

## 1. What VS Code allows today

| Question | Answer | Where |
|---|---|---|
| Can an extension add a model to VS Code's own chat? | Yes: *Language Model Chat Provider*, final since 1.104, tools and pictures included | [1.104](https://code.visualstudio.com/updates/v1_104), [the guide](https://code.visualstudio.com/api/extension-guides/ai/language-model-chat-provider) |
| Can a person do it with no extension? | Yes: *Custom Endpoint*, an address of any OpenAI-like server | [Model providers](https://code.visualstudio.com/docs/agent-customization/model-providers) |
| Without a GitHub account, offline? | Yes, **in the *Local* harness only** | the same page |
| Does that last? | **No.** *Local* goes away in **February 2027**. What replaces it (Copilot's) takes one's own model behind a switch that is experimental and off by default, `chat.agentHost.byokModels.enabled` | [Agent harnesses](https://code.visualstudio.com/docs/agents/run/agent-harnesses), [settings](https://code.visualstudio.com/docs/agents/reference/ai-settings) |
| *Chat participants* (`@something` in the chat) | Deprecated, and not in Copilot's harness | [Chat](https://code.visualstudio.com/api/extension-guides/ai/chat) |
| MCP servers given by an extension | Yes | [MCP](https://code.visualstudio.com/api/extension-guides/ai/mcp) |
| ACP (the open protocol between an editor and an agent) | Not built in. Microsoft has its own, *AHP*, open too; no way found for an extension to plug an agent into it | [1.121](https://code.visualstudio.com/updates/v1_121), [AHP](https://github.com/microsoft/agent-host-protocol) |
| A panel of our own, drawn by us | Yes, for years: a *webview*, in the side bar, the second side bar (final since 1.106) or an editor tab | [Webviews](https://code.visualstudio.com/api/extension-guides/webview), [1.106](https://code.visualstudio.com/updates/v1_106) |
| Show a change as a diff | Yes: `vscode.diff` and a *virtual document* for the side that is not on the disk | [Virtual documents](https://code.visualstudio.com/api/extension-guides/virtual-documents) |
| What an extension may do on the computer | What VS Code may do: read, write, start programs, use the network | [Runtime security](https://code.visualstudio.com/docs/configure/extensions/extension-runtime-security) |

**What it decides.** An extension that only puts the farm's model in VS Code's own chat would be small, and stand on ground that moves next month. A panel of our own stands
on the part of VS Code that has not moved for years.

## 2. Our agent, outside LlmOnLan (run)

The compiled files of the client, as they are, started by plain Node 26.13 with a trap on `electron`: nothing asked for it. Seventeen files ran, with one package of others, `isomorphic-git`. Today's `main` adds
three, for the folder of documents: **20 files, 7,627 lines**, none of which needs Electron to run (followed by their imports). What had to be given from outside is what
`createStudio(deps)` asks (`shell/src/main/studio.ts:620-660`): a data folder, a projects folder, the farm's address, the runtime's folder, and who hears the events.

| Trial | Result |
|---|---|
| Two requests, a stand-in for the model | The page, then the blue title. The change as before/after text, two versions in the history, the preview's address answering |
| The same on a real Spark (Qwen4, 16 places) | Farm found by the client's own code in 0.2 s, from a typed address. Page in 6 s, blue in 4 s more. The ring's figures arrive (4,377 then 5,200 of 262,144 tokens) |
| A folder with an ordinary name (*my site*) | **Refused**: our code wants the names it gives itself |
| A folder that has its own git | **Works, and spoils it**: our versions go into the person's history, and their unfinished work is committed for them |
| The same two folders, with two changes on a copy | The person's git is the same before and after. Our versions are elsewhere, and *Go back* works (`notes.txt` keeps its unfinished line) |
| Ask before each change, answered *no* after 15 s | The file is not written. The agent says so and stops |
| The same, answered *yes* after 15 s | Written, twice out of two |
| *Stop* while the question is open, and a *yes* that comes too late | Nothing is written. The next request works |

The three changes, on a scratch copy of the compiled files:

1. `projectDir(root, id)` (`projectsPath.ts:142`), the one function that says where a project is, looks in a list of opened folders first. **1 line.**
2. `projectGit.ts` gives isomorphic-git a `gitdir` apart from the folder. **8 lines**, some 22 calls through one door.
3. A plugin of ours on dsh's own step before a tool runs (`tools/pre-execute`), which asks by the channel that *command* already uses. **About 15 lines**, twelve of them the plugin.

**Still to do in the third:** it holds `write` and `edit` only. The tool `files` (move, copy, delete) changes the folder too, and passes by our own process
(`filesFor`, `studio.ts:928`), where the question must be asked as well.

**What a version costs in a large folder** (run, versions kept apart):

| Folder | First version | Nothing changed | One file changed | Our copy weighs |
|---|---|---|---|---|
| 1,305 files, 46 MB (a copy of this repository's code) | 2.1 s | 0.7 s | 0.8 s | 27 MB |
| 33 files, 300 MB (photos and a film) | 3.3 s | 0.3 s | 0.3 s | **287 MB** |

There is one before and one after each reply. `node_modules` and Python's folders stay out of it already. Time is no obstacle; the disk is, for a folder of films.

**What needs LlmOnLan's window and so does not come along:** the check of the page after a reply (`pageCheck.ts`, 249 lines), the agent running its own program in a closed window
(`runProgram.ts`, 254 lines), *Export as an app*, the annotations on the page. The token of a git remote is kept by Electron; VS Code has the same service (`SecretStorage`), and its
own git is better than ours there.

**One agent folder per opened folder.** At each start the agent's settings and our plugins are written again in `<data folder>/lol-studio/dsh` (`studio.ts:688`). Two programs on the same one
would write over each other. So the extension has a data folder of its own, with one agent folder for each folder that is open, and shares only the runtime, which nobody writes in.

## 3. Our panel, in a page with a webview's rules

LOL Vibe's panel is plain modules for a browser: no Node, no frame, no worker in the part that an editor needs. Everything
they ask of LlmOnLan goes through **one file**, `projects/bridge.mjs` (424 lines; a lint rule forbids any other), so what changes is what answers behind that door.

**Run, in headless Chrome** standing for the webview, the files served as an extension serves them and the page's rules closed to all but them (`default-src 'none'`; scripts and styles from the
extension only; no connection at all). Styles written in the page were allowed; the strictest form was not tried.

- **Ready in 0.7 s, no module missing**, 114 of our files read: 94 modules (23,719 lines) and 20 style sheets. Six modules were left out by the list that exists for that (films, ComfyQ, the page beside the chat, the Project panel, Preferences, the old chats).
- Two messages typed and sent with Enter; the agent in the Node program behind it, a stand-in for the model. The steps, the live line, the ring, *Tell it* and *Stop* were on the screen; the file was right on the disk.
- What stands in the panel for Electron is **17 lines** (`window.lol`, each call a message and its answer). The answers are on the extension's side: `studio.ts` gives its own, and the few others that these requests needed were written for the trial. The list of files, past conversations and the rest are still to write. In these two requests the panel made five calls: two `prompt`, one `answer`, one `meta`, and the list of models.
- One thing was refused: the panel asks the farm about its models by itself. One address of two went by the extension; the other (`/model_group/info`) was not in the trial's list. One line.
- **The width is the one thing to draw again.** At 460 pixels the list of chats takes half of it. With the list put away by two lines of style, the chat reads well in one column, in dark and in light (460 pixels, then 320: nothing goes past the edge).
- **The question before a change**: our card for commands showed the change, *Yes* was clicked, and only then was the file written. Its words are those of a command (*Run it*) and must be written for a change.

## 4. The other extensions

| | Licence | State on 1 January | For us |
|---|---|---|---|
| [Cline](https://github.com/cline/cline) | Apache-2.0 | active, 72,000 stars | [Tried](CLINE_2027-01-01.md): works on the farm, five fields and two switches to fill |
| [Continue](https://github.com/continuedev/continue) | Apache-2.0 | active, 36,800 | another agent to follow, and its own look |
| [Kilo Code](https://github.com/Kilo-Org/kilocode) | MIT | active, 28,500 | the same |
| [Roo Code](https://github.com/RooCodeInc/Roo-Code) | Apache-2.0 | **archived** (last change in May 2026) | no |
| [vscode-acp](https://github.com/formulahendry/vscode-acp) | MIT | last change in May 2026, 428 | a small panel for any ACP agent |
| [acp-patchbay](https://github.com/solutionsunity/acp-patchbay) | Apache-2.0 | active, 21 | the same |

**Our agent as it is in someone else's ACP panel?** It speaks ACP (`dsh --profile acp`), and by its own package's page that profile has no plan, no list of commands, no
replay of a past conversation. Our fence, our versions, *Tell it*, the ring and the wait for a place are ours, outside that protocol: they would all be lost. What is left is
a plain chat in a panel we do not hold.

**A fork of Cline or Continue?** Allowed by their licences. It would be a second agent to keep in step with its authors, when ours is measured level with Cline on the same
tasks (12 of 12 on both sides) and faster (86 s and 43 s against 146 s and 133 s on the two models, [the page](../reports/2027-01-01-2256-cline-in-vs-code-on-your-sparks.html)).

**Does one already find a farm by itself?** None seen in their documentation; the search was short, so this is *not seen* and not *none*.

## 5. Publishing, and a school's computers

| Way | What it asks | Updates |
|---|---|---|
| A `.vsix` file in our GitHub release | Nothing new. The person uses *Install from VSIX…* and says once that they trust us | **Not by itself** (off by default for a file) |
| [VS Code's Marketplace](https://code.visualstudio.com/api/working-with-extensions/publishing-extension) | A **Microsoft account of the owner's**, and a publisher's name that can **never be changed**. The old keys stop on 27 January 2027: publish from GitHub Actions (*Trusted Publishing*) | By itself |
| [Open VSX](https://github.com/eclipse/openvsx/wiki/Publishing-Extensions) (VSCodium, Cursor and others) | An **Eclipse account of the owner's** with their GitHub sign-in, and an agreement to sign | By itself |

Without administrator rights: VS Code's *User* installer for Windows asks for none, and extensions go in the person's own folder
([Windows](https://code.visualstudio.com/docs/setup/windows)). A school can forbid extensions by a rule of its own, `extensions.allowed`
([Extensions in an organisation](https://code.visualstudio.com/docs/enterprise/extensions)). **Whether this school does is not known here.**

## 6. What was not checked

- **VS Code itself.** The agent ran in plain Node, not in VS Code's extension process; the panel in headless Chrome, not in a real webview. That a webview keeps its own storage from one day to
  the next is written nowhere, so the plan keeps the conversations in the data folder.
- **The farm found with nothing typed**, outside LlmOnLan: the address was typed in the trial. The code that listens is the client's, and two programs may listen at once (`discovery.ts:344`); read, not run.
- A Mac, Linux, and VS Code connected to another computer (SSH, WSL): all of this evening was on Windows.
- Whether our panel reads well in a narrow side bar with long answers, tables and wide code.
- The search for an extension that finds a server on the network was one search, no more.
- Whether VS Code's own chat without a GitHub sign-in survives February: its page speaks of the separate *Agents* window only.
- What the real models do after a *No*: the trials of it had a stand-in. Step 2 of the plan measures it.
- The trial scripts stayed in a scratch folder: they are not in the repository.
