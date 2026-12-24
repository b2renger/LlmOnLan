# ComfyQ's own MCP server on the network, 2026-12-24 (night n° 45)

Why: the owner's decision of 2026-12-23 12:04 (2) (DECISIONS): *"When the owner's ComfyQ MCP runs on every ComfyQ
machine, a plan hands LlmOnLan's ComfyQ tool over to it (Open WebUI to the machines directly, a privacy path to change
then)."* Read-only: an MCP `initialize` and a `tools/list` to each machine, nothing else (no `tools/call`, no booking,
no key tried). Script: `scratchpad/n45/mcp-probe.mjs`, run at 04:42 local from AN-A6000PRO.

## Which machines

The machines the live farm lists as open for bookings (`GET 127.0.0.1:41997/lol/comfyq`, 04:41): AN-4090-2
(`10.10.17.47:3000`, 1 model), AN-A6000 (`10.10.17.79:3000`, 4 models), AN-RTX4090 (`10.10.17.201:3000`, 1 model); and
AN-5090-2 (`10.10.17.170:3000`), where ComfyQ's MCP was first run (2026-12-22), not open for bookings at that minute.

| Machine | `POST /mcp` initialize | Server | Protocol | Tools |
|---|---|---|---|---|
| AN-4090-2 | 200 | comfyq 1.0.0 | 2025-11-25 | the six below |
| AN-A6000 | 200 | comfyq 1.0.0 | 2025-11-25 | the six below |
| AN-RTX4090 | 200 | comfyq 1.0.0 | 2025-11-25 | the six below |
| AN-5090-2 | 200 | comfyq 1.0.0 | 2025-11-25 | the six below |

The six: `comfyq_list_cards`, `comfyq_card_guide`, `comfyq_upload`, `comfyq_generate`, `comfyq_job`, `comfyq_cancel`.
No key was asked by any (none has an access password now). **So it runs on every ComfyQ machine the farm knows:** the
condition of the owner's decision holds; [COMFYQ_HANDOVER_PLAN](../plans/COMFYQ_HANDOVER_PLAN.md) is written.

## What ComfyQ's contract says (`E:\ComfyQ\docs\mcp.md`, ComfyQ `349903d`, read-only)

- `http://<any machine>:3000/mcp`, Streamable HTTP, POST only, stateless; one connection lists the cards of every
  machine it can reach, and a call for another machine's card or job is forwarded there once.
- A key only on a machine with an access password; 10 refused requests a minute from one address: 429 for a minute; a
  request whose `Origin` is another address: 403 (a web page cannot drive it; Open WebUI's server sends none).
- `comfyq_generate` takes **a `name` (up to 40 characters), shown on the machine's queue and, with the start of the
  prompt, on the network's status beacon**; LlmOnLan's own tool books under *LlmOnLan* (privacy.md).
- Pictures go up as `comfyq_upload` (base64, up to 30 MB) or by HTTP `POST /upload`; a picture must fit the card's
  box (1920×1080 either way round for most), resized by the sender.
- Pictures and sounds of up to 16 MB come back as MCP items; every result also has a link
  `http://<machine>/images/<file>`, open without a key; videos and 3D files come back as links only.
- Not yet tried in a real Open WebUI, says its own *Checked* section (2026-12-23).

## Open WebUI with it as its ComfyQ tool (04:44–04:47, read only)

`docs/spike/runs/owui_comfyq_mcp_check.js`: a scratch Open WebUI whose only tool entry is ComfyQ's own server on
AN-A6000 (`auth_type: none`, ComfyQ's docs' entry), and a stand-in model that calls only `comfyq_list_cards`, then
`comfyq_card_guide` for the first card, then answers (it cannot call anything else: no job can be booked).
**PASSED on Open WebUI 0.14.3 and 0.14.0:** the server listed (`server:mcp:comfyq`); the six tools offered to the model
as `comfyq_comfyq_list_cards` … `comfyq_comfyq_cancel` (Open WebUI prefixes the server's id); the list came back
(3,248 characters: the machines, AN-A6000 *serving*, AN-5090-2 *being set up*, and their cards) and the guide of
*FLUX.3 Klein — edit a picture* (2,965 characters: its title, guides, what to ask for).

## Not checked

A booking through it (none made: the plan's step 1 needs the owner's word for one real job); a machine with an access
password; a real model choosing these tools by itself (Qwen4 on the live farm).
