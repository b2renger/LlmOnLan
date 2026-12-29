# The weekly watch: vision, sound, films from code, small models

The owner, 2026-12-29: *"schedule regular sota checks about what exists and what could be usefull for us"*. A scheduled job
of the Claude Code session runs this once a week, in the late afternoon, and writes one dated file,
`docs/research/WATCH_<date>.md`. The daily check of open weights (13:03) stays separate.

**The state to compare with:** [VISION_AUDIO_2026-12-29](VISION_AUDIO_2026-12-29.md),
[VIDEO_FROM_CODE_2026-12-29](VIDEO_FROM_CODE_2026-12-29.md), [AGENTS_AND_SMALL_MODELS_2026-12-29](AGENTS_AND_SMALL_MODELS_2026-12-29.md),
[CREATIVE_APPS_2026-12-29](CREATIVE_APPS_2026-12-29.md), [LIVE_TEACH_EXPORT_2026-12-29](LIVE_TEACH_EXPORT_2026-12-29.md), and the last `WATCH_*` file.

## The five questions

1. **Vision, and teaching by example.** Is there something better than RF-DETR (boxes), OWLv2 (boxes from words), MediaPipe (body, hands), DINOv2 (the
   same one again) **that we may ship**? Look at the releases of roboflow/rf-detr and google-ai-edge/mediapipe, the newest
   detectors of onnx-community on the Hub, and Papers' new detectors.
2. **An unknown object in space.** The [BOP leaderboards](https://bop.felk.cvut.cz/leaderboards/), colour only and with no 3D
   model; Metric6D's releases and issues; any method with free code, free weights and a free renderer.
3. **Sound.** Voice detection, beats, notes, who speaks when, music. **A live conversation** ([LOCAL_LIVE_PLAN](../plans/LOCAL_LIVE_PLAN.md)):
   MiniCPM-o (French in its card? more than one conversation on one card?), Qwen's next Omni, a French end-of-sentence
   detector we may ship, French voices.
4. **Films from code.** cinetic, nanolize, HyperFrames, Mediabunny: a release that changes LOL_MOTION_PLAN?
5. **Tools and small models.** ArtCraft's apps and their servers (FilmCraft's folder limit; the suite's server out of its
   flag), sketchup-mcp2, RhinoAI, physika, Pi, Strata, Neutrino, Inkling: a release that changes one of our plans?

## How

- **Read the project's own page**: the licence file, the release notes. Never memory, never a search summary alone.
- For each find: what it does, **the licence of the code and of the weights**, what it needs, where it runs, the speed
  claimed and on what, and *read* or *not read*.
- **Nothing is downloaded, run or built.** A find worth a test becomes a line in the plan it touches, marked *proposed*.
- **"Nothing new" is a good answer**, in one line per question. A page that did not answer is said.
- Short: one screen. Then one commit on `main` and `git push origin main:night`. In the chat, three lines at most, unless a
  plan changes.
- The job expires after 30 days: when a run says it is the last, create it again.
