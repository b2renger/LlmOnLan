# The memory of LOL Vibe's agent: see it, compact it

Status: asked by the owner, 2026-12-31 (22:28), and built the same night on the branch vibe-context, not released

*"in lol vibe we should have a way to manage context and compact"* (owner, 2026-12-31 22:28). For a chat tied to a project, in LOL
Vibe and LOL Motion, where the coding agent (dsh) answers. A plain chat keeps its context ring and its own rule.

## What there was

dsh already compacts by itself, and told nobody: the person saw an agent that had forgotten a detail, with no word of why. The ring
beside **Send** was hidden in a project chat, because the page does not know what dsh sends.

## What the person sees

1. **A ring beside Send**, after the agent's first reply. It fills up to the point where the agent compacts by itself, not to the end
   of the model's window (the rest is kept for the replies, and the chat never fills it). Amber above 80 % of the way. During a reply it leaves
   its place to **Tell it**.
2. **A click opens a card**: *6.2k of 131k tokens* (the farm's own count of the last step; *about* when dsh estimates), a bar with its
   three parts, always *about* (its instructions and tools; this chat and the files it wrote; the files and results it read), when it
   compacts by itself, and that the chat and the files stay whole.
3. **Compact now**, in the card, or `/compact` in the message box. Refused with its reason while the agent works. The chat waits
   meanwhile, and **Stop** ends it: the memory stays as it was.
4. **A line under the last reply**: *You compacted the agent's memory: from 48k to 9.1k tokens*, with **What it kept**, the summary. The same
   line when it compacts by itself, and another when dsh only shortened long results.
5. **New chat in this project**, in the card: an empty memory on the same files. LOL Vibe's *New chat* already does it; the card names it.

## Choices

- **dsh is not changed.** A plugin of ours (`MEMORY_JS`, `src/main/agentMemory.ts`), as for *Tell the agent*, reads its token meter and
  calls its own `compactNow`. No request of ours to the farm: the summary is dsh's, written by the farm's model from the same conversation.
- **The summary is not saved with the chat**: readable until the window is loaded again. The figures are saved with the reply. The summary is a
  copy of the chat that nobody asked to keep, and an export would carry it. Nothing new leaves the computer.
- **An empty memory says so.** dsh's session ends with Stop, a change of model or of a switch, and a restart. The card says that the next
  message goes with a short reminder.
- **`/compact` with words after it is refused**, and keeps what was typed (below).

## Left out

- **A sentence of what must be kept.** dsh's `compactNow` takes none: it needs a class of ours over its `BasicCompactionEngine`
  (`summarize()`, about 25 lines) loaded in the place of dsh's, to check again at each dsh update. Meanwhile, say it to the agent in a
  message first: the last exchange is kept word for word.
- **The memory after a Stop**: the recap (6,000 characters) could start from the last summary. A choice for the owner.
