# Films made from code (2026-12-29)

For [LOL_MOTION_PLAN](../plans/LOL_MOTION_PLAN.md). The owner named the first three. **Read** on their own pages; only the
last section was measured.

| Project | What it is | Licence | For us |
|---|---|---|---|
| [cinetic](https://github.com/Leonxlnx/cinetic) 3.1 | a motion design **skill** for agents: script, drawing, cuts on the music, checks | MIT | its rules of motion design; its tools need Python and FFmpeg |
| [nanolize](https://github.com/NVlabs/nanolize) (NVIDIA) | two things: a harness and a skill that make **Blender films** from a brief, and a tool that simplifies code | Apache-2.0 | the skill, and the habit of comparing each shot with its brief |
| [fframes](https://github.com/dmtrkovalenko/fframes) 1.5 | films in Rust | MIT | no: Rust to compile on each computer |
| HyperFrames 0.10.81 | films in HTML, ten agent skills | Apache-2.0 | the closest to what we want; needs FFmpeg and Node 22; its telemetry page not read |
| Remotion | films in React | its own | no: schools are not named among its free uses |
| Motion Canvas, Revideo | films in TypeScript | MIT | Motion Canvas's last release is of December 2024 |
| Mediabunny 1.66.8 | writes .mp4 files in a browser | MPL-2.0 | the missing last step |

**What nanolize's films cost**, from its table: *Apollo 11*, 232 s: 14,271 agent sessions, $14,660, 500 hours of graphics
card. *The Watchmaker*, 15 s: 181 sessions, $358, 25 hours. Its page adds that a film may include several runs and edits by
hand. Its harness wants a cluster with four NVIDIA cards; its skill doesn't.

**Measured here, 2026-12-29:** Electron 45.7.0 on the PRO 6000's computer encodes 1920×1080 in H.264 at about 240 images a
second, and AAC and Opus sound. It can't write the .mp4 container by itself. Not checked on a Mac, on Linux or on a slow
laptop.

**Seen with FilmCraft and EffectCraft the same day** ([CREATIVE_APPS](CREATIVE_APPS_2026-12-29.md)): Qwen4 makes a correct
short film through their tools, but reports a movement it never measured.
