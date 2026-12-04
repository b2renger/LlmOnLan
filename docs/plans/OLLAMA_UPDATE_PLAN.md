# OLLAMA_UPDATE_PLAN: an installed farm gets the pinned Ollama after an app update

**Status: proposed 2026-12-04 (by day, during the Ollama trial), waiting on the owner.** Size **S–M**. Farm app only.

## Why

**A pin bump reaches new installs only.** `ensureRuntime` downloads Ollama only when none is there
(`farm-app/src/main/runtimeManager.ts`, `if (!fs.existsSync(bundledOllamaBin()))`), so an installed farm keeps the
first Ollama it got. The PRO 6000's Farm app serves **Ollama 0.33.0** (2026-12-04, a copy of its
`farm-runtime/ollama` asked `--version`) while the pin has been v0.40.16 since 2026-11-14. The Python had the same
defect and has its fix ([RUNTIME_UPDATE_PLAN](RUNTIME_UPDATE_PLAN.md), `updateBundledPython`); Ollama has none.

What waits on it: **Qwen4-35B-A3B on a farm's Ollama engine** (it came in Ollama v0.40.21;
[QWEN4_2026-12-04](../research/QWEN4_2026-12-04.md): the coding agent 15/15, 2 people at once on Ollama), the owner's
"a few people can use Qwen4 now" (2026-12-04 11:16); and every Ollama fix the farm takes through a pin bump (Gemma 4's
tool calls in v0.40.20, the trial of 2026-12-04).

**The swap this plan would make here was measured** (RESULTS ▸ *The Ollama trial*, 2026-12-04): 0.33.0 and v0.40.21
on gemma4:26b, the farm's settings, both 45/45 on the coding agent, the gate and speed within the noise (v0.40.21 a
little faster for two people), memory within 0.2 GiB. Not covered: the page reader (`gemma4:12b` with pictures) on
v0.40.21, and an old models folder opened by the new Ollama (the trial's folder was pulled fresh): step 3's work.

## The steps

1. **The version it has (S).** Read the installed Ollama's version (`ollama --version` against a dead port prints
   `client version is X`, read 2026-12-04; or `writeManifest` records the tag it fetched, `ollama: v0.40.21`; a
   runtime with no record is read by `--version`).
2. **The pinned Ollama, swapped while the farm is stopped (S–M).** In the place `updateBundledPython` runs (after an
   app update, before the farm starts): when the installed version is older than the pin, download the pinned archive
   beside the old (`ollama.next`), check it runs (`--version` reads the pin), then rename `ollama` → `ollama.prev`,
   `ollama.next` → `ollama`; remove `ollama.prev` once the farm has served a chat on the new one, or put it back if the
   farm's Ollama does not start. A failed download or check leaves the old Ollama and says so in `farm.log`, as the
   Python's swap does. **The models folder is not touched** (it is apart, `OLLAMA_MODELS`, `ollamaModelsEnv`); the new
   Ollama must read the old store: checked by step 3, not assumed (newer Ollamas keep a `manifests-v2` beside
   `manifests`, seen in `~/.ollama/models`).
3. **Tests.** A unit test of the decision (older → swap; same or newer → nothing; unreadable version → swap, said); a
   scratch run on a copy of a farm's runtime and models folders: after the swap, the farm's Ollama models (the default,
   the page reader `gemma4:12b`) answer, and `qwen4:35b-a3b` downloads from the panel's catalog and serves; a
   HUMAN_TESTS line in K1's shape (an update over the last Farm app keeps every model, `farm.log` says Ollama was
   updated, Qwen4 downloads from the panel).
4. **Docs:** `docs/context/farm.md` (the Farm app section: an installed farm now follows the pin), `docs/context/release.md`,
   the comment above `RUNTIME_PINS`.

**What an operator sees:** the first start after the update takes the download longer (1.6 GB on Windows: about 3 min
at 9 MB/s, 5 at the school's 6 MB/s), with a line in the window's progress as the Python's swap has. Nothing to do.

## Not in this plan

- Which pin: v0.40.21 if the trial of 2026-12-04 holds (DEVLOG, its rules). The pin bump is its own one-line change.
- Qwen4 as the farm's default: waits on vLLM (the owner, 2026-12-04 11:16).
- Ollama on other operating systems' Farm apps runs the same code path (`OLLAMA_FILES`); the scratch run is Windows
  only, as the Python's was.
