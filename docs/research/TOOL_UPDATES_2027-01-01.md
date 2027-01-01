# Tool updates, 2027-01-01 (night n° 52), read from 02:24 local (01:24 UTC)

A short look, against [yesterday's check](TOOL_UPDATES_2026-12-31.md) (12:26 UTC). Read: `gh api` on the releases of each
repository, vLLM's merged pulls since then (by title), the newest repositories of the six makers we follow on Hugging
Face, and one file of Strata's source. **Not read:** Docker Hub, Unsloth's pages, vLLM's recipes: the daily check of
13:03 has them.

## What matters to us: Strata 0.2.48 (2026-12-31, 13:44 UTC)

- **Conversations are no longer kept on the disk across restarts by default.** That was our reason to stay on 0.2.46.
  Its notes say so (#12619), and so does its source: in `terminal/serve/qwen4_kind.py`, `conversation_spill_args` no
  longer adds `--conversation-spill-persist` by itself, and a test of theirs holds it. **It still gives the engine a
  folder** to put conversations in when the memory is short (`--conversation-spill-dir`), unless
  `--conversation-spill-mib` is 0.
- **Faster on one card** by its author's figures: Qwen4 on the RTX 50 series, a long text read again. Two to four chats at
  once for Mistral 5 Nano. None of it measured by us.
- **What to do:** a trial for the next Farm app, by [STRATA_ENGINE_PLAN](../plans/STRATA_ENGINE_PLAN.md) ▸ *Moving its
  pin*: the folder refused, then looked at on the disk after a real conversation, before anything is moved.

## The rest

- **llama.cpp v1.3.0** (2026-12-31, 14:33 UTC): a numbered release beside its daily builds (b13876; our pin b13368). It
  adds Mistral 5, and Muse Glimmer 1.5's pictures; the experts of a model such as Qwen4 can stay in the
  computer's memory or on its disk, with the share on the card chosen by itself. Worth a look for small cards.
- **vLLM:** no release since v0.36.0. 20 pulls merged since yesterday's check; by their titles, none for Qwen4 or our card.
- **Basalt:** v0.12.0 still the newest; on its `main` tonight, photos taken upright by a phone are read straight.
- **Ollama** v0.40.26, **Open WebUI** 0.14.3, **SGLang** v1.0.1, **Electron** 45.8.3, **LiteLLM** 1.108.36 on the line we
  follow (1.116.0 on the newest): unchanged, or written already.
- **New models from the six makers** since yesterday: none.
