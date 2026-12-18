# PROVEN_NAMES_PLAN: proof with the coding agent for a model, not for its fine-tunes

Status: a review finding ([SESSION_REVIEW_2026-12-16](../reviews/SESSION_REVIEW_2026-12-16.md) M2), work approved in
advance as such (CLAUDE.md ▸ *Build only what the owner approved*), and built as written on the owner's yes
(DECISIONS, 2026-12-16 question 4). Written 2026-12-16 by session n° 35; **built 2026-12-18, night n° 38**
(see *As built* at the end).

## The problem

`presets.js` `provenOf(served)` gives a served model the proof of a catalog entry in `AGENT_PROVEN` when
`scenarios.js` `matchModel` matches it. `matchModel` compares compacted names by substring: a catalog id, name or
checkpoint name *inside* the served name is enough. So a community fine-tune of a proven model is proven too.

Today, `node`, `S.matchModel(catalog, name)`: each of these four matches its base model, so `provenOf` gives it that
model's proof:
- `hf.co/GCSA-AiLab/Qwen4-35B-A3B-Uncensored-GGUF-Q4_K_M` → `qwen4-35b-a3b`
- `jan1k/Qwen4-35B-A3B-Uncensored-Balanced-Genesis-NVFP4` → `qwen4-35b-a3b`
- `hdbenni/Swift-Qwen4-35B-A3B-Uncensored-Heretic-EXL3-4.08bpw` → `qwen4-35b-a3b`
- `Qwen3.6-35B-A3B-abliterated` → `qwen3.6-35b-a3b`

On an Ollama farm serving one, the LOL Vibe preset keeps Ollama rather than llama.cpp (`presets.js:224`). It also
writes *proven with the IDE's coding agent (43/45 …)* (`:242`) for a model nobody measured, and for a school that can
be an uncensored model.

## What stays as it is

**Proof follows the model across quantizations and engines:** measured on one quantization, it counts for the others
of the same model. This is the farm's policy since 2026-11-10 (Gemma 4 26B measured on vLLM, counted on Ollama and
llama.cpp; Qwen4 measured on Ollama's Q4_K_M). The capacity estimate keeps `matchModel` as it is: a fine-tune's size is
its base model's.

## The change

Proof needs the served name to be **the model and nothing else**: what is left of it once its catalog match is taken
out must be words that name a quantization, a format, a size, a publisher or the official instruct build.

1. `scenarios.js` gains `matchModelWhole(catalog, served)`. It works like `matchModel`, but also returns the words left
   over: the served name split on anything but letters and digits, minus the tokens of the matched candidate (the
   catalog id, name or checkpoint) and of a publisher prefix (everything up to the last `/`).
2. `presets.js` `provenOf` takes a match only when every leftover word is on a short list.
   - **Allowed** (the names the farm, the catalog and the Hub's quantizers use):
     - quantizations and formats: `fp8`, `fp4`, `nvfp4`, `mxfp4`, `mxfp8`, `int4`, `int8`, `w4a16`, `w8a8`, `awq`,
       `gptq`, `gguf`, `mlx`, `bf16`, `fp16`;
     - GGUF and Unsloth quantizations: `q2_k` to `q8_0`, `k`, `xl`, `xxs`, `s`, `m`, `l`, `ud`, `iq1`–`iq4`;
     - the official instruct build: `it`, `instruct`;
     - sizes: a number with `b`, a `a<n>b`;
     - `latest`, and the publisher words left by `hf.co`.
   - **Anything else** (`uncensored`, `abliterated`, `heretic`, `genesis`, `distill`, a merge's name) means another
     model: no proof.
3. The preset's text for such a model says nothing of proof, as for any unproven model.

The list is a deliberate ceiling (a `ponytail:` comment). A real quantization word missing from it costs a proof, never
gives a false one; the upgrade path is to add the word with a test.

## The test (one, in `farm/test/run.js`, beside *LOL Vibe's preset on Ollama*)

| Served name | Proven? | Why |
|---|---|---|
| `qwen4:35b-a3b`, `qwen4:35b-a3b-q4_K_M` | yes | the model, an Ollama tag |
| `Qwen/Qwen4-35B-A3B-FP8`, `RedHatAI/Qwen4-35B-A3B-NVFP4`, `nvidia/Qwen4-35B-A3B-NVFP4` | yes | a quantization |
| `Qwen3.6 35B-A3B · NVFP4` (vLLM's label), `qwen3.6:35b` | yes | today's tests |
| `gemma4:26b`, `gemma-4-26B-A4B-it-UD-Q4_K_XL` | yes | today's tests (`it`, `ud`, `q4_k_xl`) |
| `hf.co/GCSA-AiLab/Qwen4-35B-A3B-Uncensored-GGUF-Q4_K_M` | no | `uncensored` |
| `Qwen3.6-35B-A3B-abliterated` | no | `abliterated` |
| `hdbenni/Swift-Qwen4-35B-A3B-Uncensored-Heretic-EXL3-4.08bpw` | no | `swift`, `uncensored`, `heretic` |

The test fails on today's `provenOf` (the last three are proven) and passes after.

**Done when:**
- the test above passes;
- the existing preset tests pass unchanged (`run.js:8419-8520`);
- the farm suite passes on both Nodes;
- the capacity page's picks are unchanged on all six cards (`scratchpad` `picks.cjs`, before and after).

## Where it ships

**After farm-v0.0.64's tag**, for the Farm app after it. The test build 0.0.63+n35 holds `farm/` as tested
(`git diff 1fd99c4 HEAD -- farm farm-app` empty), so nothing lands in `farm/` before that tag.

## As built (night n° 38, 2026-12-18)

- `scenarios.js` `matchModelWhole` maps the match back onto the served name's own letters (not the candidate's
  tokens: `gemma4:26b` splits as `gemma4 26b`, the catalog id as `gemma 4 26b a4b`), so the leftover is exact; a
  served name inside the catalog's (`qwen3.6:35b`) leaves nothing, at `matchModel`'s own length for that direction (8
  letters and digits: an empty or short part after the publisher, `…-Uncensored/`, is not whole; found and fixed the
  same night). `matchModel` returns what it returned.
- The list, `presets.js` `PLAIN_WORD`, has the plan's words, with refinements, each a row of the test:
  - **one** digit, not any number: Q8_0 leaves `0`, but `Qwen4-35B-A3B-2512` (a dated release is another model) stays
    unproven;
  - `mxfp4xfp8` (one word: RedHatAI's checkpoint), `dynamic`, `4bit`;
  - `xs`, `nl`, `f16`, `f32`: Unsloth's own Qwen4 GGUFs (`UD-IQ4_XS`, `UD-IQ4_NL`, `F16`; the Hub's file list, read
    2026-12-18), found by the advisor's check;
  - `basalt` (Basalt's packs, `Qwen4-35B-A3B-MXFP8.basalt`);
  - `dflash2` and `mtp`: a drafter does not change what the model writes (Ollama's `qwen4:35b-a3b-dflash2-nvfp4`);
  - no `hf` / `co`: the publisher, up to the last `/`, is left out before the words are read.
- Checked before and after over 303 names (the catalog's ids, names and checkpoints, the vLLM and llama.cpp lists,
  Ollama's nine Qwen4 tags, Basalt's packs, the plan's table): **exactly the four fine-tunes changed**; the capacity
  page's picks on every hardware entry and use, 60, unchanged. The test is *presets: proof is for the model and
  nothing else*; farm 338 passed on Node 26 and on Electron's Node.
