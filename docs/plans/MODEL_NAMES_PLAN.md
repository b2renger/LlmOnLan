# MODEL_NAMES_PLAN: a name the operator gave shows in Open WebUI's menu again

**Superseded 2026-12-18 by the owner's *"for the names I just want the real names of the models and checkpoint
versions"*** (DECISIONS; built 2026-12-19, night n° 39: every id is named with its model, `snapshot.js` `gateNames`).
What follows is the rule it replaced.

**Status: approved by the owner, 2026-12-14** (summary n° 33, question 5: *"5 yes"*, the chat 11:48). Written
2026-12-14 by session n° 33. **Built by day the same day (n° 33), `33844cc5`, released in farm-v0.0.64** (DEVLOG).

## Why

Since farm-v0.0.63 the seat gate adds a `name` to each id of `GET /v1/models` and `GET /models` whose model behind it
differs from the id (VIBE_REDESIGN_PLAN A2, approved 2026-12-09). Open WebUI 0.14.0 shows that `name` in its menu
(`routers/openai.py:801`, `model.get('name', model_id)`). A2 meant to replace the bare `assistant` with *Qwen3.6
35B-A3B · NVFP4*. It also hides every name an operator gave:

| The farm | The id clients send | What Open WebUI's menu shows today |
|---|---|---|
| vLLM, not renamed | `assistant` | *Qwen3.6 35B-A3B · NVFP4* (A2's aim) |
| vLLM, renamed *Studio Assistant* (`vllm.alias`, `vllm.js:557`) | `Studio Assistant` | *Qwen3.6 35B-A3B · NVFP4* |
| Ollama, the default named *tutor* (`modelAlias`, or the model's own `alias`) | `tutor` | *gemma4:26b* |
| Ollama, not named | `gemma4:26b` | *gemma4:26b* (no `name` added: the id is the model) |
| llama.cpp, not renamed | `assistant` | the GGUF's name (A2's aim) |

## The rule

The gate names only an id the operator did not choose: the engine's default alias, `'assistant'`, the default of
`llamacpp.alias`, `external.alias` and `vllm.alias` (`farm/src/config.js:188`, `:360`, `:519`). A name the operator
typed is shown as typed. On Ollama a served id is the model's own or a name the operator gave, so it gets no name, as
before farm-v0.0.63, with one exception that the rule covers: when vLLM or llama.cpp cannot start, Ollama stands in
under that engine's alias (`litellm.js` `engineFallback` → `fallbackNamePlan`, in memory: `modelAlias` =
`assistant` when the operator named nothing), and that `assistant` is named with the model behind it, as A2 wants.

An operator who types *assistant* gets the model's name, as today: the two cannot be told apart, and that is the case
A2 was for.

## The change (one condition, the farm only)

- `farm/src/config.js`: `const DEFAULT_ALIAS = 'assistant'`, exported, used by the three schema defaults (one value
  in one place).
- `farm/src/snapshot.js`, beside `servedModels`: a pure `gateNames(config)` = the map the gate uses today
  (`up.js:1965`, `servedModels(config).filter((m) => m.underlying)`), filtered on `m.id === DEFAULT_ALIAS`. Exported.
- `farm/src/commands/up.js:1965`: `names: () => gateNames(config)`.
- Nothing else: `nameModels` (`seats.js`), the snapshot's `models[].underlying` (LOL Vibe's chip, VIBE_REDESIGN_PLAN
  A1) and the ids are unchanged. No client change, no Open WebUI change, no env, no REST call.

## The test (farm `test/run.js`, one case)

`gateNames` on six configs parsed by the farm's own schema: vLLM not renamed → `{assistant: <label>}`; vLLM renamed
*Studio Assistant* → `{}`; Ollama with `modelAlias` *tutor* → `{}`; Ollama not named → `{}`; llama.cpp not renamed →
`{assistant: <gguf name>}`; a vLLM farm fallen back to Ollama (`engineFallback(config, 'vllm')`) → `{assistant:
'gemma4:26b'}`. Mutation-checked: without the filter, the second and third fail.

Then once on a scratch farm (the skill `lol-scratch-farm`, `external` on 127.0.0.1:8100 with the fake Ollama as its
host): `GET /v1/models` with the alias left at `assistant`, then renamed. Open WebUI's side is the router line already
read (`routers/openai.py:801`, `model.get('name', model_id)`): the chat harness runs no Open WebUI, and the release
check that does is the client's. **Done 2026-12-14:** `assistant` → `name: qwen3.6-35b-a3b` (the external block's
model), *Studio Assistant* → no `name`.

**Size S. Farm. Ships with the next Farm app.** The docs that say what happens today (`farm/README.md` *The name users
see*, `farm-app/README.md`, `docs/GETTING_STARTED.md`, `docs/context/farm.md`) change in the same commit.
