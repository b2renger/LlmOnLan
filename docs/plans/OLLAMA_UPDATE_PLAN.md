# OLLAMA_UPDATE_PLAN: an installed farm gets the pinned Ollama after an app update

**Status: approved by the owner, 2026-12-04 (14:10, "1 yes 2 yes": the pin to v0.40.21 and this plan; 16:57, the
broken entry moved aside by the app). Built the same day; released in farm-v0.0.59 (*Built*, below).** Size **S–M**. Farm app only.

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

**What an operator sees:** the first start after the update takes the download longer (v0.40.21: 1.74 GB on Windows,
1.67–1.73 GB on Linux, 0.19 GB on macOS; about 2.5 min at the 11 MB/s measured here on 2026-12-04, 5 at the school's
6 MB/s), with a line in the window's progress as the Python's swap has. Nothing to do.

## Built (2026-12-04, by day)

- **The code:** `farm-app/src/main/runtimeManager.ts` `updateBundledOllama`, `ollamaUpdateDue`, `ollamaSwap`,
  `parseOllamaVersion`, `cmpVersion`; called in `installer.ts` `refreshFarmCodeIfUpdated` after LiteLLM's pip, on the
  farm's own models folder (`ollamaModelsEnv()`). The window's one message says the download when one is due
  (`ollamaUpdateDue` runs before it: the supervisor shows only the first message). The pin `v0.40.21` in the same
  change.
- **Changed from step 2, and why:** the old Ollama is not kept until a first chat. The check runs at the swap instead:
  the old binary serves the farm's models folder for a moment (a free loopback port, `OLLAMA_NOPRUNE`, no model
  loaded), then the new one, which must say the pin's version and list every model the old one listed, by name; else
  the old one is renamed back, and `farm.log` names the model it would lose. Tracking a first chat would need state across the farm's start in two processes. This check needs none,
  and it reads the same thing a start would (the binary runs and reads the store). Also added, from the scratch run: a
  pinned build that fails its check stays in `ollama.next`. The failure is tried again at every start (as the Python's
  is), and a 1.7 GB download each time would hold every start for minutes. The next try reuses it. A failed download or
  unpack leaves nothing (the `.dl-ollama-*` archive and the staging folder are removed). The failure's line says the
  version that runs after it, asked, not assumed (a rename back that fails would leave the new one), and a start that
  finds the pinned version in place removes any `ollama.next` or `ollama.prev` left beside it. The last run's
  leftovers are reaped before the refresh (`index.ts`): an installer that force-closes the app skips `lol down`, and a
  running Ollama holds the folder the swap renames.
- **Tests:** `farm-app/test/supervisor.test.js` (the decision: older → swap, same or newer → nothing, never back to an
  older one, an unreadable version → swap; both forms of `--version`; the source order in the refresh). On this
  Windows box, on the compiled code with a scratch `userData` holding a copy of the PRO 6000's Ollama 0.33.0 and a copy
  of `~/.ollama/models` (gemma4:12b, with its `manifests-v2` and `metadata`): GitHub's v0.40.21 zip downloaded
  (1,742,541,101 bytes, ~2.5 min); the swap 0.33.0 → 0.40.21 in 14 s after it; a second start does nothing (0.0 s);
  a new Ollama that lists fewer models is renamed back, keeps `ollama.next`, and the next try reuses it without a
  download; a download that holds another version renames nothing and leaves nothing; a failed unpack leaves nothing.
  The store's files (names, sizes, times) were the same after v0.40.21 and 0.33.0 had both served it and loaded
  gemma4:12b: nothing converted, so the way back to 0.33.0 stays open (0.33.0 read it after). The page reader: the
  farm's `OCRProcessor` on a page of five facts, 5/5 on every run on both versions (one cold, three warm; 4.8–12.7 s on
  v0.40.21, 6.6–29 s on 0.33.0, the GPU shared with the live farm's vLLM).
- **The PRO 6000's own store** (`storage.dir` `F:\LlmOnLan`, so `F:\LlmOnLan\ollama`: 10 models, 127 GB), copied
  whole into scratch (the same names and sizes as F:): **the swap refuses it as it is.** v0.40.21 lists 9 of its 10
  models: `qwen3.8-27b-iq2xxs:latest` (made on the farm, with a draft layer) has an entry in `manifests-v2/` (dated
  2026-10-13) whose config blob `sha256-f38483d8…` is not in `blobs/`, on F: as well. v0.40.21 reads that entry first
  and skips the model (*could not load model to describe it … file not found*); 0.33.0 reads the older `manifests/`
  entry, which is whole. How the blob went is not known: 0.33.0 with pruning on (as `lol up` runs it on a
  `storage.dir` farm, `storage.js` `ollamaEnv`: no `OLLAMA_NOPRUNE`) deleted no blob that only a v2 entry used, at its
  start or after an `ollama rm` (tested on the copy). A lead, not checked: the entry is dated 2026-10-13, the day the
  store moved to F: and the farm pointed the Ollama desktop app's model location at it (HUMAN_TESTS Part 4 ▸ O1), so
  a newer desktop app may have written it. **With that one `manifests-v2` folder moved aside** (the v1 entry
  left as it is): both versions list 10; the swap passes (5.1 s with the build kept from the try before); every one of
  the 10 models loads and answers on v0.40.21 (the two with a draft layer and the two Hugging Face GGUFs included),
  then again on 0.33.0 from the same folder; the store's files unchanged throughout (nothing converted, nothing
  written), and again with pruning on, as the farm runs, for a start of each version. The check was changed from a
  count to names on this finding, so `farm.log` says *it does not list qwen3.8-27b-iq2xxs:latest, which the old one
  did*.
- **The way back to 0.33.0 after v0.40.21 has been used** (the copy, pruning on): a model **downloaded** on v0.40.21
  gets an entry in both `manifests/` and `manifests-v2/`, the first reaching every blob (qwen4's and gemma4:12b's,
  checked), so 0.33.0 still lists it (to run it is another matter: qwen4 came in v0.40.21). A model **made** on
  v0.40.21 (`ollama create`) gets a `manifests-v2` entry only, so 0.33.0 does not list it; its files stay, and
  v0.40.21 lists it again.
- **The broken entry moved aside by the app** (the owner's yes, 2026-12-04 16:57; built the same evening):
  `staleV2Entries` and `moveAsideStaleV2` in `runtimeManager.ts`, run in the swap once the new binary has said its
  version, before the old one's listing, and **only in the farm's own models folder** (`storage.dir`'s: not a
  `storage.ollama` folder the farm did not make, nor Ollama's default folder; there the check still names the model and
  the swap waits). The farm's own folder can be the desktop app's too: on the PRO 6000 the farm set the app's model
  location to it (O1). The move is harmless to that app: 0.33.0 never reads `manifests-v2`, and a newer Ollama reads
  the whole `manifests/` entry in its place. An entry is moved when it is a plain manifest (config and layers, as
  `ollama create` writes) naming a blob that is missing, its `manifests/` twin names blobs that are all there at
  their sizes, and every blob the entry names is missing or named by the twin, so the prune (on, in a `storage.dir`
  folder) has nothing to delete after it. A manifest list (what a download writes) is never judged: it names builds for
  other runners that are not downloaded (`mlx`). The twin: the same path, or `ollama.com/…` as
  `registry.ollama.ai/…`. It goes to `<store>-aside/manifests-v2/…` (`F:LlmOnLanollama-aside` here), never
  deleted, and `farm.log`'s line names it. Tests: `supervisor.test.js` (eight entries: the PRO 6000's case and an
  `hf.co` one moved; a list with a missing `mlx` child, one with no twin, a twin missing a layer, a twin cut short, an
  entry naming a blob only it names, a whole one: left), and the compiled swap on a scratch store holding a copy of the
  broken entry itself with its blobs (9.6 GB, from F:) and qwen4's list (2026-12-04 17:05): moved, swap 0.33.0 →
  0.40.21 in 13.8 s, both models listed, qwen4's list left. Not checked: how v0.40.21 names an `hf.co` model in
  `manifests-v2` (none on F:; a naming not seen finds no twin, and the entry stays).
- **Not checked:** the Farm app's window during the swap (a person: HUMAN_TESTS J24); macOS and Linux (the same code
  path, `OLLAMA_FILES`; v0.40.21 is unmeasured on the Spark's linux-arm64); a store that v0.40.21 converts (a legacy
  GGUF that needs Ollama's patches: 0.40 converts it on first run and an Ollama below 0.40 cannot read it, DEVLOG
  2026-11-14). None of the PRO 6000's 10 models was converted.

## Not in this plan

- Which pin: v0.40.21 if the trial of 2026-12-04 holds (DEVLOG, its rules). The pin bump is its own one-line change.
- Qwen4 as the farm's default: waits on vLLM (the owner, 2026-12-04 11:16).
- Ollama on other operating systems' Farm apps runs the same code path (`OLLAMA_FILES`); the scratch run is Windows
  only, as the Python's was.
