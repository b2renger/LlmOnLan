# Basalt on the DGX Spark, set up from the panel

Status: approved by the owner, 2026-12-17 (16:05: *"I want you to build the spark version so I can test"*). Questions 2
and 3 unanswered: the 4-bit pack on the Spark, and the Spark step is the owner's test.

**Built 2026-12-17 (16:05–16:25, `1d85448`):** the Set up Basalt job, the shared-memory reserve, Linux's cuBLAS path;
farm 336 on both Nodes; the whole job run on this PC (DEVLOG). Not run: anything on a Spark (the owner's test, HUMAN_TESTS
T14 part B).
**Since:** released in farm-v0.0.66; T14 part B passed on both Sparks (2026-12-18).

**The owner, 2026-12-17 13:35:** *"Why basalt is not available on the dgx spark when I run 0.65. I would like for it to be
available"*.

## Why it is not there today (farm-v0.0.65)

- **The panel shows Basalt only when the farm's config has an `external.basalt` block** (`index.html`:
  `externalConfigured`). Phase 1 of [BASALT_ENGINE_PLAN](BASALT_ENGINE_PLAN.md) writes that block by hand. Only the
  PRO 6000 has one (session n° 36); spark-2cb5 (farm-v0.0.65, Ollama, `qwen3.8:27b`) has none.
  - Neither Spark has Basalt's program or a model pack.
  - Setup from the panel, and the Sparks, are phase 2.
- **Basalt itself supports the Spark:** v0.8.0 ships `basalt-v0.8.0-linux-arm64.tar.gz`, *"the DGX Spark's, built for
  12.1"* (its `docs/platforms.md`, `docs/arm64.md`). Our Blackwell check already accepts 12.1.
- **Our farm has only run Basalt on Windows:**
  - `basalt.js` adds CUDA's cuBLAS to the path on Windows only. Whether the Linux build finds CUDA 13's libraries by
    itself is not checked.
  - **The memory reserve:** on the Spark the CPU and the GPU share one pool, and Basalt *"has no integrated-GPU
    default: set it to what the OS and anything else on the machine need (a few GiB)"*. Our farm passes the plugins'
    share plus 1 GB, which leaves the Spark's system almost nothing.

## What it would build

1. **Basalt set up from the panel, on any Blackwell farm** (the owner's rule: the operator does everything from the
   app). A **Set up Basalt** button in the Basalt section, shown on Blackwell only, as a job:
   - the release for this computer (`windows-x64` or `linux-arm64`), checked against its minisign signature and the
     manifest's SHA-256;
   - its Python side (`uv sync`, as its README says);
   - a pack chosen for the card: on the Spark the 4-bit pack (34 GB), on a 96 GB card the 8-bit (62 GB); checked
     against the Hub's SHA-256;
   - the `external.basalt` block written by the farm (vision on, 524,288 tokens, `presencePenalty` 1.5), then
     **Serve with Basalt** as today.
2. **Linux and shared memory in `basalt.js`:**
   - the reserve gets a floor on a shared-memory GPU (8 GiB: the system, LiteLLM and the plugins outside the GPU);
   - CUDA 13's library folder on the library path when the Linux build needs it (to find on the Spark).
3. **The PRO 6000** can use the same button; its hand-written block keeps working.
4. **Docs, tests and a human test:**
   - tests: the arguments on Linux with shared memory (the reserve floor, no cuBLAS path), the setup job's steps and
     its refusals (not Blackwell, no room on disk);
   - docs: farm.md, the README, privacy.md (two new downloads: Basalt's release from GitHub and a pack from Hugging
     Face, both started by the operator's click);
   - a human test on spark-2cb5.

## What it does not do

- No change to Basalt itself, and nothing installed without the operator's click.
- spark-59f9 (farm-v0.0.63) gets it when it updates.

## Open questions for the owner

1. **Build it this way** (a Set up Basalt button; the Spark first)?
2. **The Spark's pack:** the 4-bit one (34 GB, faster on the Spark's 273 GB/s memory), or the 8-bit (62 GB, closer to
   the full model)?
3. **Can a session reach spark-2cb5** (SSH or otherwise) to test there, or is the Spark step a human test?

**Size:** M, farm only; then a test build and a Farm app release.
