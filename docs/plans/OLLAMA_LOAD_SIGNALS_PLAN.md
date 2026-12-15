# OLLAMA_LOAD_SIGNALS_PLAN: speed, busy and queued for a farm on Ollama

**Status: built by day 2026-12-14 (n° 33), unreleased (the next Farm app).** First written as the how of an approved item. It is plans ▸ 3. Later ▸ *The farm*: "load signals (busy, queued, perf) for
Ollama (D-F2)", from [LOLCHAT_DISCUSS](../archive/plans/LOLCHAT_DISCUSS.md) ▸ D-F2. Written 2026-12-14 by session
n° 33, to be built by the next session that has no Qwen4 release to try.

## Why

The two DGX Sparks serve on Ollama since the owner's word of 2026-12-11, and the farm's shipped engine is Ollama. On
it, a farm's `perf` is null. So:
- LOL Vibe's strip shows no speed;
- the connection pill never says *N waiting*;
- the panel's Performance line stays empty.

## Today (read in the code, 2026-12-14; the map by the `search` explorer, each fact checked)

**The sampler.** `perf` comes from `makePerfSampler` (`farm/src/commands/up.js:185-240`), on the health tick
(`up.js:2184`).
- It reads an engine's `/metrics`: llama-server's, or a vLLM's (the farm's own, or an external one).
- On Ollama it returns null (`up.js:204`). Ollama has no `/metrics`.

**Its fields** (`perf.js` `sampleRates`, `up.js:221-240`):
- `genTokSec`, `lastGenTokSec`, `lastPromptTokSec`, `lastCacheHitRatio`, `lastActiveTs`;
- `busySlots`, `totalSlots`, `queued`, `kvUsed`.

**The snapshot** gives `capacity.busy` and `capacity.queued` from `perf` (`snapshot.js:368-369`), and `perf` itself
(`snapshot.js:387`).

**The seat gate** (`seats.js`):
- It counts each seat's requests in flight (`admit` +1, `release` −1, `view()` gives them; `seats.js:140-161`).
- The cap is the engine's slots (`up.js:1931`).
- It pipes a reply straight through (`ur.pipe(res)`, `seats.js:384`). It times only the first byte of a stream, for
  the Clients card (`seats.js:388-393`), and parses nothing.

**The client:**
- The strip shows `perf.lastGenTokSec` (`ui/strip.mjs:51-52`).
- The pill and the farm card show `capacity.queued` as *N waiting* (`renderer/app.js:458-535`).
- The cost gate uses `perf.lastPromptTokSec`, else its own average of past replies (`app/context.mjs:160-165`), so it
  already works on Ollama.
- The governor reads neither field (`net/governor.mjs:49-64`).

**The panel** shows its Performance block only for llama.cpp, vLLM, or an external with `perf`
(`admin/index.html:442`).

## What changes (farm only; the client reads the same fields)

**1. Busy and queued from the gate (S).** In the sampler's Ollama branch:
- `busySlots = min(Σ inFlight, slots)` and `queued = max(0, Σ inFlight − slots)`, from `seats.view()`. The gate seats
  as many people as Ollama has slots, so a queue forms only when one person sends two requests at once (a chat and its
  title, LOL Vibe beside Open WebUI). That is rare and real.
- The branch returns a `perf` of `engine: 'ollama'` with those two, `totalSlots`, and the speed of point 2.
- The fields Ollama cannot give stay null: `lastPromptTokSec`, `lastCacheHitRatio`, `kvUsed`.

**2. The speed of a reply, from the gate (S–M).**
- A tap on the piped stream (`ur.on('data')`, beside the pipe; the pipe itself unchanged) counts the stream's events
  that carry text, and times them from the first to the last. A reply's rate is events ÷ seconds; the last one is
  kept as `lastGenTokSec` (sticky, as `perf.js`'s).
- The tap reads bytes as they pass and **keeps no text**: one counter and two times per reply, dropped at its end. The
  farm still stores nothing (`privacy.md` unchanged).
- **Step 0, measured before the build:** is one streamed event one token? On a scratch Ollama of the Farm app's pin
  (0.40.21) behind a scratch farm's LiteLLM (`ollama_chat`), a few prompts on two models. Compare the events counted
  with Ollama's own `eval_count` for the same prompt (native `/api/chat`).
  - **Kept** if the two agree within 5 %.
  - **Else** the tap reads only the stream's last `usage` chunk (`stream_options.include_usage`, when LiteLLM sends
    it) for the token count, with the same timing.

**Step 0, measured 2026-12-14 (n° 33; written up at 10:34): kept.**
- **The setup:** a scratch Ollama of the pin (0.40.21) on 11500, `qwen3:0.6b` and `gemma3:1b`, behind a scratch
  farm's gate and LiteLLM (`ollama_chat`), all on loopback. Twelve streamed replies at temperature 0, max 300 tokens.
- **Events against tokens:** the events carrying text (content or reasoning) against the same reply's own
  `usage.completion_tokens` (LiteLLM sends it in the last chunk when the request asks, `stream_options.include_usage`):
  **0.969 to 0.995**.
- **Speed:** timed from the first to the last text event by a client of the gate on loopback, against Ollama's own
  `eval_count ÷ eval_duration` for the same prompt: **+0.4 % to +3.3 %**, except the very first reply after the model loaded (+23 %:
  events arriving in a burst).
- **So:** count the events, which works whatever the client asks for; read `usage` only when it is there.
- A reply of fewer than 20 text events gives no rate.
- **Found after the build (night n° 34, 2026-12-15, Qwen4 on a scratch farm):** a tool call's arguments arrive in ONE
  event, when the call is written (13 text events in 0.22–0.43 s, the arguments at 4.30 s, usage 374). Step 0's
  replies had no tool calls. Timed on the text alone that reply reads ~1,776 tok/s for 91, and LOL Vibe's strip showed
  576 tok/s after the coding agent's replies. Fixed the same night: an `arguments` event counts as text (`seats.js`
  `TEXT_EVENT`), with its test.
- `lastGenTokSec` is the **median of the last three** replies' rates. The gate cannot see a model load, so one fast
  first reply after a load (the +23 % above, 217 events) must not become the number by itself.
- The script: the session's scratch folder (`tokcount.mjs`). It is not kept: the build's unit tests replace it.

**3. The panel** shows its Performance line on Ollama too, with the fields it has.

## Not in this plan

- Prompt speed on Ollama. Ollama gives no prompt count in a stream through LiteLLM, and the client's own average
  already serves the cost gate.
- Anything about llama.cpp or vLLM: their `/metrics` stay the source.

## Checks

- Farm unit tests:
  - the Ollama branch with fake seats (none, under the slots, over them);
  - the tap on recorded streams (an event split across two chunks, a reply cut by the client, a non-stream reply);
  - each mutation-checked.
- A real run on a scratch farm over a scratch Ollama: `/lol/self` carries `perf.lastGenTokSec` and `capacity.queued`
  after a reply and during two at once from one address.
- The client harness's strip against that farm shows the speed. **Done 2026-12-14:** `r1-the-strip-shows-the-farms-speed-after-a-reply`
  (`--real-farm`, a scratch farm on Ollama with `qwen3:0.6b`): the farm said 856.3 tok/s, and the strip showed
  "856 tok/s".
- Docs: `farm.md`, `farm/README.md`'s *Performance*, and plans ▸ 3. Later's line marked built.

**Size:** M in all.
