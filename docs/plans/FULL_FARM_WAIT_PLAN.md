# FULL_FARM_WAIT_PLAN: a program that is not ours waits for a seat

**Status: A built 2027-01-01, released in farm-v0.0.75** (the owner's words on Cline's page, 2027-01-01 21:41: *"We need to improve that"*, read by the main session as
the yes to A). **B proposed, 2027-01-01, waiting on the owner.** From the trial of [Cline](../research/CLINE_2027-01-01.md).

**Before.** On a full farm the gate (`farm/src/seats.js`) answers 429 at once, with a true `Retry-After`: the seconds until the soonest quiet seat
frees, or the whole *Free an idle seat after* when everyone is writing. Cline asks four times and obeys a wait only under 60 seconds; else it waits 2, 4 and 8:
it gave up after 15 seconds. LOL Vibe does not decide by this header: it looks at the farm's count every 5 seconds, for 15 minutes.

**A. Tell it to come back within a minute (built).** One more header, `retry-after-ms`, on the 429 and on the 503 of a model that
starts: the same wait, 59,000 at most. Cline reads it first; `Retry-After` stays true. **Only Cline gets it**, and the programs made with the same library
(Vercel's AI SDK), by the name they send: `ai-sdk-openai-compatible/…`. OpenAI's own libraries read this header too: a script made with them would
sit two minutes before it says the farm is full (read, not run).

Measured on 1 January 2027, on a stand-in with the real gate ([the scripts and the results](../spike/runs/full_farm_wait/)):

| On a full farm | Before | With A |
|---|---|---|
| Cline's command line 3.0.77, no seat frees | gives up after 15 s | gives up after 178 s |
| Cline, a seat frees after 2 minutes | (it has given up by then) | **has it, after 120 s** |
| Cline, a model that starts for 100 s | gives up after 15 s | answers after 119 s |
| Claude Code 2.1.358 | stops in 1 s | the same, and the same again with the header given to everyone |
| A farm in front of two others, one full and one free: the first word (LiteLLM's router, 24 tries each) | 0.6 to 0.9 s | 0.5 to 0.8 s; with the header given to everyone, the same |
| The same with the whole of LiteLLM's program, the first request after its start, once each | 0.32 s | 0.28 s |
| The router, both full: the refusal (6 tries each) | 0.5 to 0.7 s | 0.5 to 0.7 s |

LlmOnLan does not get it (another name), and its screens read `Retry-After` only (`errors.mjs`, `stt.mjs`). Open WebUI does not get it either, and waits for neither in a chat: it only passes them on to a program that uses its own Anthropic address (read, 0.14.0). Each of Cline's tries still counts as one
*turned away*. **Not checked:** the name that Cline's extension sends in VS Code (the same library, read in 4.1.30; `cline.cjs` writes it down when it runs), and what its panel shows during the three minutes.

**B. Hold the request in the gate, 4 minutes a try (the only way to equal LOL Vibe; not recommended now).** A held request takes the seat the moment it frees,
before LOL Vibe's people, unless the gate lets them pass first. The person sees a wait with no reason. A program nobody watches can take a seat. Each request stays in the
farm's memory. It is the old question *keep the 429, or queue?* (multi-user, decision 2): to answer for everyone, not for Cline.
