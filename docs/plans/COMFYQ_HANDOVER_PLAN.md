# ComfyQ in Open WebUI: from LlmOnLan's tool to ComfyQ's own MCP server

**Status: proposed by night n° 45 (2026-12-24), waiting on the owner.** The owner's decision of 2026-12-23 12:04 (2):
*"When the owner's ComfyQ MCP runs on every ComfyQ machine, a plan hands LlmOnLan's ComfyQ tool over to it (Open WebUI
to the machines directly, a privacy path to change then)."* Measured the same night: all four ComfyQ machines answer it
([COMFYQ_MCP_2026-12-24](../research/COMFYQ_MCP_2026-12-24.md)). Nothing is built before the owner's yes; this changes a
line of [privacy.md](../context/privacy.md), which needs it.

## Today

Open WebUI's *ComfyQ* tool is LlmOnLan's (`shell/src/main/comfyqTools.ts`, COMFYQ_PLAN step 4): a second MCP server on
the client's loopback listener, which reaches ComfyQ through the farm's relay (`farm/src/comfyq.js`). The farm keeps
nothing, books under the one name *LlmOnLan*, allows one job waiting or running per computer, and the client keeps a
video in the data folder and links it from the listener. Open WebUI's *Image* switch (`comfyqImages.ts`) and LOL
Vibe's *Generate* use the same relay; this plan does not move them.

## What moves

1. **Open WebUI's tool entry** (`configBridge.ts` `toolServerConnections`): `lol-comfyq` on the listener is replaced by
   ComfyQ's own server, `{type: 'mcp', url: 'http://<machine>:3000/mcp', auth_type: 'none', info: {id: 'comfyq', name:
   'ComfyQ'}}`, as ComfyQ's contract writes it. One machine is enough (it lists and forwards to the others).
   - **Which machine:** the first the farm lists open (`/lol/comfyq`), chosen when Open WebUI starts and kept while it
     answers. Open WebUI reads its tools at start, so a change restarts it (10–30 s): the address changes only when the
     chosen machine stops answering, never because another came or went.
   - A machine with an access password: not chosen (no key is kept for it). ponytail: the operator's password in the
     farm's panel, sent to the client, if a school locks its machines.
2. **The tool's words:** ComfyQ's own server's `instructions` replace ours (`comfyqTools.ts` `INSTRUCTIONS`); what ours
   learned stays true there or is asked of ComfyQ: tell the person to switch on *Image* for a picture they attached,
   say a job's time is a job's (*a job takes about 58 s*), give the result's line in the answer.
3. **LlmOnLan's own `/comfyq` route and `comfyqTools.ts`:** removed once Open WebUI has used the new entry for a release
   (kept one release, unlisted, so a rollback is a setting).

## What changes for a person's data (the privacy line to change)

- **The path:** Open WebUI on the person's computer reaches a ComfyQ machine directly (the LAN), not through the farm.
  What goes is the same (the prompt, a picture the model uploads, the job's choices).
- **The name** (the owner's call, question 1): ComfyQ's `comfyq_generate` asks a name, shown on that machine's queue
  and, with the start of the prompt, on the network's status beacon. LlmOnLan books under *LlmOnLan* today. Either the
  entry tells the model to give *LlmOnLan* (no person's name leaves), or the model asks the person (ComfyQ's own
  instructions do).
- **The results:** a picture or sound of up to 16 MB stays in Open WebUI's data with the chat, as today; a video becomes
  a link to the ComfyQ machine (`http://<machine>/images/<file>`, open on the LAN without a key, as ComfyQ's student page
  results are) in place of a copy in this computer's data folder.
- **The farm's rule of one job per computer** no longer applies to this path; ComfyQ's own rules do (its queue, its
  refusals).

## Steps and checks

1. **The entry, behind nothing:** Open WebUI 0.14.0 and 0.14.3 with the new entry in a scratch data folder.
   **Its read-only half done 2026-12-24** (`docs/spike/runs/owui_comfyq_mcp_check.js`, PASSED on both: the six tools
   offered, a list and a guide passed back; [COMFYQ_MCP_2026-12-24](../research/COMFYQ_MCP_2026-12-24.md)). Left: **one
   real job** with the owner's word (a short picture), as COMFYQ_PLAN's checks did. **S**.
2. **The choice of machine and its restart rule**, with a unit test (the farm's list in, the address out; a machine
   gone: the next; a locked one: skipped). **S**.
3. **privacy.md's line** in the same commit, as the owner words it. The help text in Preferences, client.md and
   owui-contract.md with it.
4. **Removal of LlmOnLan's route** a release later. **S**.

## Questions for the owner

1. **The name on ComfyQ's queue:** *LlmOnLan* for every booking from Open WebUI (as today), or the person's own name as
   ComfyQ asks? *Recommended:* *LlmOnLan* (no person's name on the network's beacon). *Default if no answer:*
   *LlmOnLan*.
2. **Build it now, or after the client patch with tonight's review fixes?** *Recommended:* after the patch.
   *Default if no answer:* not built.
