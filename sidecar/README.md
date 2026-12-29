# sidecar — the bundled, UNMODIFIED Open WebUI

This folder packages a **pinned, unmodified** [Open WebUI](https://github.com/open-webui/open-webui)
as a self-contained sidecar the shell spawns. **There is never edited Open WebUI source in here** —
that enforces prime‑directive invariant #1 structurally.

## The pin

`BUNDLE_REV` is the bundle's own number: raise it by one when a fix must replace installed bundles while Open WebUI's
version stays the same (a laptop keeps its bundle otherwise). Once a release carries it, a packaged client downloads it
by itself a minute after its start and applies it at the next start (About ▸ *Check for chat-engine update* does the same
by hand). PyAV is capped below 19 in `build-sidecar.mjs`, and the build decodes a short recording, so a pin that
breaks the local transcriber fails the build.

[`OPENWEBUI_VERSION`](OPENWEBUI_VERSION) is the **single source of truth** — currently `0.14.3` (since 2026-12-21, released in client v0.2.31, 2026-12-23; `0.14.0` from 2026-12-10, `0.13.3` from 2026-11-14, `0.11.4` from 2026-09-27)
(Python 3.11/3.12; launched in development by the venv's `open-webui serve`, packaged by `launcher.py serve`: there is
no `python -m open_webui`). The shell's
About panel reads this file.

## What the bundle is

A fully **relocatable standalone CPython** ([astral‑sh/python‑build‑standalone](https://github.com/astral-sh/python-build-standalone))
with `open-webui==<pin>` pip‑installed into it, plus [`launcher.py`](launcher.py). No system Python
dependency on the user's machine. Chosen over PyInstaller because OWUI ships a built SvelteKit frontend
+ many data files + heavy native deps (torch, chromadb, onnxruntime) that make a PyInstaller one‑file
build fragile; a real interpreter with the package installed "just works".

`launcher.py` drives OWUI's Typer app with argv (`open_webui:app`) so the invocation is
path‑independent (no pip console‑script shebang that breaks once the installer relocates the bundle).

## Build it

```bash
# from sidecar/
node build-sidecar.mjs          # or ./build-sidecar.sh  (mac/linux)  /  ./build-sidecar.ps1 (win)
```

Produces `sidecar/build/sidecar/` = `python/` + `launcher.py` + copies of `OPENWEBUI_VERSION` and `BUNDLE_REV`. The
sidecar is **not bundled into the installer**: CI tars that folder into
`owui-sidecar-<platform>-<arch>.tar.gz` release assets (+ `owui-sidecar-manifest.json`), and the
packaged shell **downloads and extracts it to `userData/sidecar/` on first run** (with staged
apply-after-restart updates — [`shell/src/main/sidecarManager.ts`](../shell/src/main/sidecarManager.ts)),
then runs `<userData>/sidecar/python(.exe) launcher.py serve --host 127.0.0.1 --port <free>`
([`shell/src/main/paths.ts`](../shell/src/main/paths.ts) `resolveSidecarCommand`).

> **Heavy:** a few GB (torch is the bulk): Open WebUI's own dependencies, except on Linux (CPU torch,
> no CUDA libraries) and Intel Mac (onnxruntime 1.23.2), plus faster-whisper and PyAV below 19. Its
> in-process MiniLM runs on torch: the search model of a data folder that has not met the farm's document
> search yet (local Whisper uses CTranslate2, not torch). The build runs on the build machine / CI, not the
> user's; the installer stays small (~100 MB). A user's first run downloads the sidecar tarball (hundreds
> of MB), and a data folder still on MiniLM downloads it once (~90 MB, to the user's HF cache).

## Dev (no bundle needed)

For development the shell uses the repo's `sidecar/.venv` console script directly — create it with:

```bash
py -3.12 -m venv sidecar/.venv
sidecar/.venv/Scripts/python -m pip install "open-webui==$(cat sidecar/OPENWEBUI_VERSION)"   # *nix: .venv/bin/python
```

`resolveSidecarCommand` finds `.venv` automatically in dev; `LOL_SIDECAR_CMD=<path>` overrides it.

## The upgrade test (prime‑directive guard)

Upgrading Open WebUI is a **version bump, not a merge**:

1. Edit `OPENWEBUI_VERSION` → the new pin.
2. Re‑run `build-sidecar`.
3. Recreate `sidecar/.venv` at the new pin with the two commands above (delete it first): a dev client, and so
   the smoke test, runs the venv, not the build.
4. Run the smoke test (`LOL_SMOKE_SHOT`, see shell README).

**Pass = no LOL code changed and everything still works.** A failure means OWUI's public config surface
drifted — that's a separation defect to redesign, not patch (re‑verify the env/REST surface in
[`shell/src/main/configBridge.ts`](../shell/src/main/configBridge.ts)). What to read in the new pin's source, and the
notes of each bump so far: [docs/INTEGRATION_BRIEF.md](../docs/INTEGRATION_BRIEF.md#what-to-check-again-at-each-pin-bump).
