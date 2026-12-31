# Tool updates, 2026-12-31 (night n° 51), written at 06:59 local (05:59 UTC)

A short look, against [yesterday's](TOOL_UPDATES_2026-12-30.md) (12:03 UTC). Read: `gh api` on the releases of each
repository, vLLM's merged pulls since 12:00 UTC yesterday (by title), the newest repositories of the six makers we
follow on Hugging Face. **Not read:** the Hub's changed files in old repositories, Docker Hub's nightlies, Unsloth's
pages, vLLM's recipes: the daily check of 13:03 has them.

## What matters to us: Strata 0.2.47 (2026-12-30, 15:16 UTC)

Our farm branch pins the launcher of v0.2.46 and the Qwen4 engine of v0.2.45 (`farm/src/strata.js`). Its author says of
0.2.47 ([the release](https://github.com/Niko1221/Strata/releases/tag/v0.2.47)), nothing of it measured by us:

- **No PowerShell run in the background any more,** which had made some antivirus programs raise a false alarm. For a
  school's computers this is the reason to move.
- **Pictures read on the graphics card on every card,** where it wanted 24 GB, and Qwen4's picture sizes made as the
  model asks: misread digits in dense tables are said to be repaired.
- Long conversations written to the disk when the memory is short, several chats at once smoother.
- For Mistral 5 Nano: `tool_choice: "none"` obeyed, an extra brace in streamed tool calls gone.

**What to do: stay on 0.2.46.** Its source was read the same morning, against 0.2.46's and the 0.2.45 engine's. From
0.2.47 on, Strata's server asks the engine to keep Qwen4's conversations **on the disk, across restarts**, by default
(`serve/qwen4_kind.py`, `conversation_spill_args`: *"so Qwen4 chats survive restarts cleanly"*). A farm of ours keeps
nothing. The version we pin does not ask for it, and its engine then writes none: read in both sources, and no such
folder was left by the real run of 2026-12-30. What a move needs is in
[STRATA_ENGINE_PLAN](../plans/STRATA_ENGINE_PLAN.md) ▸ *Moving its pin*.

## The rest

- **vLLM:** no release since v0.36.0 (12-25). 55 pulls merged since noon yesterday; by their titles, none for Qwen4 or a
  consumer Blackwell card.
- **Basalt:** v0.12.0 still the newest; on its `main` this morning, how Mistral 5's thinking opens is set more firmly.
- **Ollama** v0.40.26, **Open WebUI** 0.14.3, **SGLang** v1.0.1: unchanged. **Electron** 45.8.3 and **LiteLLM** 1.108.36:
  as written yesterday, both newer than our pins.
- **New models from the six makers** since yesterday: none.

## The daily open-weights check, 2026-12-31 13:26 local (12:26 UTC)

Read from 13:22 local on, compared with yesterday's check (12:03 UTC). Sources: `gh api` on each repository's releases,
tags, pulls and commits; PyPI's JSON; Docker Hub's tag API; Hugging Face's API; the Ollama and Unsloth pages.

### vLLM: still no release with Qwen4 (newest v0.36.0)

- **No release, rc or tag since v0.36.0** (12-25; `releases`, `tags`); PyPI's newest is 0.36.0. v0.36.0's registry names
  Qwen4, but it refuses a chat without `--trust-remote-code` (yesterday's section).
- **Today's nightly** is `c314ea5e` (Docker Hub, 07:11 UTC). What yesterday's section says of the trial stands: it needs
  this computer's card, and has not been run.
- **Merged since yesterday's check:** 83 pulls (five pages of `pulls?state=closed&sort=updated`, back to 12-28 07:32 UTC,
  kept by `merged_at`). No title names Qwen4. Read because their text names Qwen4 or our card's family (SM120):
  - #74300 (KV offload) and #71502 (DeepSeek V4.1's renderer): Qwen4 is only in their tests.
  - #74924: counts only the real drafts of lookup speculators; measured by its author on an RTX PRO 4500 Blackwell.
  - #78947: HY4 Flash on four SM120 cards. #75250: CI only. #78515: an AMD card no longer taken for SM120. #78510: Hopper.
  - None changes anything for one RTX PRO 6000.
- **Qwen4's recipe:** last commit still `1264f003` (12-24); no commit in `recipes/models/` since yesterday's check.

### Elsewhere: nothing new that matters

- **Ollama:** v0.40.26 (12-24) still the newest; the same Qwen4 tags on its library page.
- **SGLang:** v1.0.1 (12-22). #55182 closed, unmerged (last update 12-17).
- **llama.cpp:** b13853 (12:06 UTC; our pin b13368).
- **Basalt:** v0.12.0 (12-28) still the newest; its README's last commit still `c281e5ad` (12-27), so the model table has not
  moved. On `main` since yesterday, by the commits' titles, for the next release: Qwen4's draft model on the NVFP4 pack
  (`b3e85a12`), Qwen4's routing on one card (`e390f886`), and Mistral 5's thinking phase (`7196d584`, `51490574`).
- **Checkpoints:** no new Qwen4 repository from Qwen, nvidia, RadixArk or RedHatAI (the newest is of 12-25). By creation date,
  nothing new from nvidia, RadixArk, unsloth, mistralai or deepseek-ai either, and no Nemotron 4. nvidia re-uploaded
  Nemotron-Labs-Dory2.0-4B (created 12-28).
- **Unsloth's guides:** the same 81 pages as on 12-28.
