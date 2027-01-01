# UNREAL_RELAY_PLAN: a small piece of LlmOnLan between Open WebUI and the Unreal Editor

**Status: proposed, 2027-01-01.** Nothing of it is in the client. The owner asked, on the page of the nine things: *"How can improve this ? is this a model issue ? a harness one ?"*
It was tried in the bench, for its first point only: RESULTS ▸ *Unreal: is it the model, or what stands between them?* Size **S to M**: one file of about 150 lines, one path on a listener we have, the tests.

## What it would do

**Measured, for the first point only** (36 tries in the real editor, no picture, 1 January): right answers 15 of 18 with it and 15 of 18 without. By model: Qwen4 6 of 9 with it and 9 of 9 without, Muse 9 of 9 and 6 of 9; nine tries a side say nothing sure, and the two
point in opposite directions (one of Qwen4's three misses is a question it asked before changing the lamp). Calls refused for a name: 7 instead of 70, and with Qwen4 a third fewer calls (190 for 275). So it saves calls, and no fewer mistakes were seen: **alone, it is not worth building.** What weighs most in the results is the few words in the editor's *Instructions* (Qwen4's room: 0 of 2 without them, 17 of 18 with them over two days), which a person has to paste in each project:
the second point gives them without that. The third is what a person would see. Neither was tried.

1. **A tool's name put right.** Epic's `describe_tools` teaches `Toolset.Tool`; its `call_tool` refuses that name unless the toolset is given beside it. The relay cuts it in two, as the bench's does
   ([unreal_relay.mjs](../spike/runs/mcp-round/unreal_relay.mjs), 1 rule in 8 lines). Anything else the editor refuses comes back in its own words.
2. **Our few words, given without the person.** Open WebUI tells the model what a server says of itself. Today that is empty until a person pastes our words in the editor's *Instructions*, project by project. The relay adds them to what the editor says, after
   the person's own text and not twice. The box to copy in Preferences goes away. An editor that is closed answers in words too: *the Unreal Editor is not open, or its server is not started*.
3. **The editor's picture, shown in the answer.** Open WebUI draws a tool's picture only inside the folded group of calls (UNREAL_MCP_PLAN step 4; *left as it is*, the owner, 2026-12-23, when it needed a listener of its own). The relay keeps the picture and gives the model
   the line to put in its answer, as ComfyQ's pictures do already (`comfyqOwn.ts` `keepPictures`, signed links). The model still sees the picture.

## Where it would live

- **`shell/src/main/unrealRelay.ts`**, the shape of `comfyqOwn.ts`, which already stands between Open WebUI and ComfyQ's own MCP server: its tools and words read from the other server, each call passed on, the pictures kept. New here: Epic's server gives a session, asked again when the editor has restarted.
- **One more path, `/unreal`, on the listener of `mcp.ts`** (`127.0.0.1:41995`, beside `/mcp`, `/comfyq` and `/apps`).
- **The setting stays:** the same `TOOL_SERVER_CONNECTIONS` entry, the same id `lol-unreal` (a chat that had it on keeps it), its address ours and our key. The editor's port stays in Preferences, and is where the relay goes. No new call into Open WebUI.
- **Twinmotion is left out.** Its server is Epic's too, but it takes its tools' names as it teaches them: none of its 21 refusals of 1 January was for a name of that kind.

## Its safety

- **This computer only, and a key:** the listener is bound to 127.0.0.1, checks the address it was asked under (a name pointed at us from a web page is refused) and wants the key of this installation, which only Open WebUI has.
- **Origin:** Epic's server refuses a web page by its `Origin`. A relay that calls it from our own process would take that guard away, so `/unreal` refuses any request that has an `Origin` at all: Open WebUI's server sends none.
- **It goes to one place:** `http://127.0.0.1:<the port in Preferences>/mcp`, never an address from a call.
- **It gives no new power, and takes none away:** the editor's `execute_python` runs any Python as the person, with or without us, and its own port stays open, without a key, to every program of this computer, as today.
- **Pictures:** PNG or JPEG only, a limit in size, names of ours, a signed link that works on this computer only. They would stay in the person's data folder: **a sentence for [privacy.md](../context/privacy.md), which needs the owner's yes first.**
- **One call at a time** to the editor, which works that way; *Stop* in the chat is passed on; 300 s, as Open WebUI waits.

## What it cannot mend

- **What the models get wrong by themselves**, and it is all that was wrong in the end: walls set on their middle line, heights written in metres, a start sunk in the floor though our words give its height, a stray cube left behind, "verified" written of a wrong measure.
- **Two refusals in three:** a function of Unreal's Python that does not exist, a wrong argument. They go to the model in the editor's words, which are good: it reads them and tries again.
- **A picture the editor cannot give**, when its view is hidden or its window is minimised.
- **The time Muse takes**, about twice Qwen4's (measured beside other runs on both Sparks).

## Steps

1. The relay with point 1 and point 2, the entry's address, `shell-main` tests against a stand-in with Epic's rule (a name refused without its toolset, a session that dies). Red first on today's code.
2. `owui_twinmotion_check.js <port> unreal` through the relay, on the pinned Open WebUI. Then the same three requests in a real chat of Open WebUI, which no bench has done yet.
3. Point 3, with its privacy sentence, tried on the card: w8 (*make it early morning, and show me the view*) must show its picture outside the folded group.
4. The help, the tutorial and [client.md](../context/client.md); the box of words removed from Preferences. HUMAN_TESTS: the owner, on a project of theirs.

If it goes wrong in use, one line puts Epic's address back in the entry.

## Questions for the owner

1. **Build it?** Recommended: yes, the three points together, and not first: after your own try of the Unreal Editor in v0.2.40, and after the eight requests that need the card. Without an answer: not built, and the box to paste stays.
2. **The pictures (point 3)?** On 23 December you left them in the folded group, because it needed a listener of its own; it no longer does. Recommended: yes, with its sentence in privacy.md, which is yours to accept:
   *"With the Unreal Editor's tool on, the pictures the editor gives are also kept in LlmOnLan's data folder on this computer, and shown in the chat by a link that works on this computer only."*
3. **Tell Epic** that `describe_tools` teaches a name that `call_tool` refuses? It would mend the first point for everybody. It goes out under somebody's name, so only on your word; the text can be made ready.
