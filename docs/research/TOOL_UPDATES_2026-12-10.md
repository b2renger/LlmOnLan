# The tools we pin, and the Qwen4 watch, 2026-12-10 (night n° 31)

Read 02:05–02:25 from the projects' own release pages (`gh release list/view`, PyPI's JSON, nodejs.org's index);
nothing installed for this note except Open WebUI 0.14.0, which is tonight's objective
([OWUI_0140_2026-12-08](OWUI_0140_2026-12-08.md) ▸ *The run*).

## The Qwen4 watch

- **vLLM: no release serves Qwen4 yet.** Newest tag and PyPI version: **v0.35.0** (2026-12-08), after v0.35.0rc2; no
  0.35.1 or 0.36.0rc. Its registry has no `Qwen4MoeForConditionalGeneration` (read at the tag yesterday,
  [TOOL_UPDATES_2026-12-09](TOOL_UPDATES_2026-12-09.md)). PR #71659 *[Model] Add Qwen4 MoE* is merged (2026-12-04
  17:23 UTC), so the first release after v0.35.0 should carry it. vLLM's `main` had a commit at 2026-12-10 01:01 UTC.
- **SGLang v1.0.0** (2026-12-04 22:25 UTC) **does not carry Qwen4 MoE**: its notes name only *qwen4-exp* (#43048, the
  experimental model's sequence parallelism), and PR #55182 *[Feat] model: Qwen4 day-0 support* is **still open**. This
  corrects yesterday's "no release found": there is a release, without it.
- **Ollama v0.40.22-rc1** (pre-release, 2026-12-05): *"renderers: advertise only Qwen4's reasoning effort levels"*
  (#20178). The farm pins **v0.40.21**, which already runs Qwen4 GGUFs (community model pages); a final 0.40.22 is
  worth a look for this line only.
- **llama.cpp:** newest build **b13132** (2026-12-09 22:07 UTC); the farm pins **b12774**. #33626 (*model: qwen4*) was
  merged 2026-12-03 18:18 UTC (`74e7f44650`); the first build after it is **b12969** (19:27 UTC the same day). So the
  farm's llama.cpp path does not run Qwen4 at its pin; night n° 27 tried b12973 for document search and kept b12774
  (RESULTS).

## The other pins

| Pin | Ours | Newest | What it means for us |
|---|---|---|---|
| Open WebUI (`sidecar/OPENWEBUI_VERSION`) | 0.13.3 | **0.14.0** (2026-12-07) | Tonight's objective: its run in [OWUI_0140_2026-12-08](OWUI_0140_2026-12-08.md). |
| Electron (client, Farm app) | 45.6.1 | **45.7.0** (2026-12-09) | Its notes: *"Backported fixes from upstream ANGLE, Chromium, Dawn, icu, Skia, V8 and WebRTC"*; #56260 is *"cherry-pick 84 changes"* from them, among them a ported *"file system access blocklist fix for home dot-files"*. Which of the 84 are security fixes was not read (Electron does not say). Worth the next releases; a question for the owner. |
| The coding agent's Node (`shell/dsh/build-runtime.mjs`) | 24.23.0 | **24.24.0** (2026-12-07, `security: true`) | A security release in the same line and ABI; the 24.23.0 bump was the owner's yes of 2026-12-03 (DECISIONS). A question for the owner. |
| LiteLLM (`farm/src/commands/install.js`) | 1.108.19 | 1.113.1 (2026-12-09), 1.108.29 LTS (2026-12-09) | The LTS line moved ten patch releases: 1.108.20–1.108.29's notes name no security fix (no *security*, *CVE*, *vulnerab* or *leak* in any of them, read 03:52); 1.108.29 pages `/customer/list`, which the farm does not call. Each release's fixes were not read one by one: no reason found to bump. |
| python-build-standalone (`RUNTIME_PINS`) | 20261201 | 20261208 | The sidecar build takes the newest (`build-sidecar.mjs`: *latest*): tonight's 0.14.0 sidecar is on CPython 3.12.16+20261208. |
| vLLM (production) | 0.33.0 | 0.35.0 | No Qwen4; a newer vLLM gets the Qwen3.6 trial first (plans ▸ 1. Now). |

**Not read:** LiteLLM's fixes one by one (only searched); Ollama v0.40.22-rc1's other lines; the llama.cpp builds since
b12774.
