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

## The daily open-weights check, 2027-01-01 13:04 local (12:04 UTC)

Read from 13:03 local on, compared with yesterday's check (12:26 UTC). Sources: `gh api` on each repository's releases,
tags, pulls and commits; PyPI's JSON; Docker Hub's tag API; Hugging Face's API; the Ollama and Unsloth pages.

### vLLM: still no release with Qwen4 (newest v0.36.0)

- **No release, rc or tag since v0.36.0** (12-25; `releases`, `tags`); PyPI's newest is 0.36.0. Its registry names Qwen4, but it
  refuses a chat without `--trust-remote-code` ([12-30's section](TOOL_UPDATES_2026-12-30.md)).
- **Today's nightly** is `05aa931d` (Docker Hub, 07:11 UTC). Not tried here.
- **Merged since yesterday's check:** 33 pulls (five pages of `pulls?state=closed&sort=updated`, back to 12-28 18:32 UTC, kept by
  `merged_at`). No title names Qwen4. Read because their text names Qwen4 or our card's family:
  - #78041 (CUDA graphs when the draft's length changes): measured by its author with Qwen4 FP8 on an H100. #79145: the key of the
    weight cache, Qwen4 only in its tests.
  - #77301 (Nemotron Shortcut), #79049 (CI on AMD), #74308 (Granite Docling): none of them for our models.
- **Qwen4's recipe:** last commit still `1264f003` (12-24); no commit in `recipes/models/` since yesterday's check.

### Elsewhere: no release, no new model

- **Ollama:** v0.40.26 (12-24) still the newest; eight Qwen4 tags on its library page, changed two weeks ago.
- **SGLang:** v1.0.1 (12-22). #55182 closed, unmerged (last update 12-17).
- **llama.cpp:** b13880 (04:15 UTC; our pin b13368).
- **Basalt:** v0.12.0 (12-28) still the newest; its README's last commit still `c281e5ad` (12-27), so the model table has not moved.
  291 commits on `main` since yesterday, read by their titles only. For the next release, what may matter here:
  - its server reads Word, Excel and PDF files itself, and better: a list's numbers, notes, headers and text boxes of a Word file,
    a sheet's percentages and dates (`32eafe23`, `1271d021`, `f06297c5`, `a8c53559`, `75381b2d`). Worth a look if the document
    test is approved;
  - a long request gets its turn while short ones keep coming (`8ef51204`): a class's case;
  - Qwen4 and Muse Glimmer faster on a long first text (`93065daa`, `8e411c47`, `711e0c5c`); measured by nobody here.
- **Checkpoints:** no new Qwen4 repository from Qwen, nvidia, RadixArk or RedHatAI (the newest is of 12-25). By creation date, nothing
  new from nvidia, RadixArk, unsloth, Qwen, mistralai or deepseek-ai since yesterday; the newest is of 12-28. No Nemotron 4.
- **Unsloth's guides:** the same 81 pages as yesterday, compared link by link.
