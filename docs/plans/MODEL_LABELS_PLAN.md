# LOL Vibe's label for a model follows the model, not the first letters of its name

**Status: the fix of a review finding ([SESSION_REVIEW_2026-12-21](../reviews/SESSION_REVIEW_2026-12-21.md) L5),
written 2026-12-21. Work approved in advance (CLAUDE.md ▸ *Build only what the owner approved*: a review's findings);
to build after the tags of client v0.2.31 and farm-v0.0.68, so the builds under test stay as checked.**

## What is wrong

LOL Vibe says how a model did on code edits (*good at editing code*, *weak*, *tried*, *nobody has tried*), starts a
project chat on a good one, and gives each model its room for a reply. It finds the model by the **first letters of
the name the farm serves** (`shell/renderer/chat/projects/models.mjs` `KNOWN`: `/^qwen4/`, `/^qwen3\.8/`, …).

The farm stopped doing that in night n° 38 (PROVEN_NAMES_PLAN): its proof is for the model and nothing else.
Run side by side on 2026-12-21:

| The name a farm serves | The farm (`presets.js` `provenOf`) | LOL Vibe (`profileFor`) |
|---|---|---|
| `qwen4:35b-a3b`, `Qwen4-35B-A3B-MXFP8 · Basalt` | proven | good, 32,768 a step |
| `Qwen4-35B-A3B-Uncensored-Q4_K_M`, `qwen4-35b-a3b-abliterated:q4_k_m` | **not proven** (another model) | **good**, as if measured |
| `Qwen4-8B-Q4_K_M` (another size, should one appear) | not proven | **good** |
| `hf.co/unsloth/Qwen4-35B-A3B-GGUF:Q4_K_M` (the measured model, pulled from the Hub) | proven | **nobody has tried**, 8,192 a step |

The last row costs most today: Qwen4 thinks long before a large write, and at 8,192 a step it is cut.

## Not the farm's proof carried over

The two lists do not mean the same, on purpose. The farm's *proven* picks a model for the LOL Vibe preset
(Qwen3.6, 11 of 15, is on it). LOL Vibe's *good* decides which model a project chat starts on, and Qwen3.6 is only
*tried* there, so that it gives way to a better one (`models.mjs`'s own comment). So the client keeps its own
judgement of each model. What it should take from the farm is **which model a name is**.

## The proposal

1. **The farm says which catalog model a served name is, and whether the name is that model and nothing else.**
   `/lol/self`'s `models[]` gain two optional fields (`snapshot.js`, the schema in `farm/contract`):
   `catalog` (the capacity catalog's id, `qwen4-35b-a3b`, or absent) and `plain` (true when every other word of the
   name is a quantization, a format, a size, the instruct build or a drafter: `presets.js` `PLAIN_WORD`, the rule
   the farm already has). One rule, in one place.
2. **LOL Vibe's rows are keyed by catalog id first.** `profileFor` takes the model's entry: with `catalog` and
   `plain: true` it reads the row of that id; with `plain: false` the model is *nobody has tried*, whatever its
   name starts with; with neither field (a farm before this one) it reads the name as today.
3. `net/farm.mjs` carries the two fields; the model chip and `pickEditor` pass the entry, not only the name.

## Tests

- Farm: the table above as `gateNames`-style assertions on the snapshot (four rows), and the contract's example.
- Client: `profileFor` on the same four entries with and without the two fields (an older farm keeps today's
  answers, the seven `KNOWN` rows unchanged for it); `pickEditor` no longer picks a fine-tune over a measured model.
- The whole harness, the release check, as for any client change.

## Size

**S** on each side. Farm and client, in one release pair; a client on an older farm, and a newer farm with an
older client, behave as today.
