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

**What to do:** move the pin before Strata's real run (STARTING_PRESETS_PLAN step 2), so that the run is made on what we
would ship. Two of our own checks must be made again then, not assumed: what it writes on the disk (the sentence that
waits for the owner's yes describes 0.2.46: a picture deleted once read, 64 pictures kept as numbers; *conversations
written to the SSD* is new and could make it false), and that its updater stays off.

## The rest

- **vLLM:** no release since v0.36.0 (12-25). 55 pulls merged since noon yesterday; by their titles, none for Qwen4 or a
  consumer Blackwell card.
- **Basalt:** v0.12.0 still the newest; on its `main` this morning, how Mistral 5's thinking opens is set more firmly.
- **Ollama** v0.40.26, **Open WebUI** 0.14.3, **SGLang** v1.0.1: unchanged. **Electron** 45.8.3 and **LiteLLM** 1.108.36:
  as written yesterday, both newer than our pins.
- **New models from the six makers** since yesterday: none.
