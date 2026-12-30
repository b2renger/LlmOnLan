# Open models that hold a live conversation (2026-12-30)

**Why:** the owner, 13:56, in place of Gemini Live: *"we need to research a live open weight models"*. Read on the makers' pages by the `docs` explorer; the rows in bold were read
again by the session at the source. **Nothing was downloaded or run.** Every speed below is its maker's own. The plan it feeds: [LOCAL_LIVE_PLAN](../plans/LOCAL_LIVE_PLAN.md).

What we need: French, answers at once, can be cut in on, sees a camera, uses tools, on our own machines, with a licence a school may use.

| Model | French | Live, both ways | Sees | Tools | Graphics memory | Licence |
|---|---|---|---|---|---|---|
| **[Sophon-Realtime v2, 29B](https://huggingface.co/adventists-ai/Sophon-Realtime-v2-29B)** (5 December) | **yes** | yes | yes, about one picture a second | yes | 77 GB; about 27 in its 4-bit form (22 GB to download) | Apache-2.0 |
| **[Haru-4B](https://huggingface.co/higurashi-ai/Haru-4B)** (12 November) | **yes** | yes | not said | not said | about 12 GB (10.5 GB to download) | Apache-2.0 |
| **[Qwen3-Omni 30B](https://huggingface.co/Qwen/Qwen3-Omni-30B-A3B-Instruct)** (September 2025) | yes | no, one turn at a time | yes | an example only | about 79 GB | "other": to read before use |
| **[MiniCPM-o 5.5](https://huggingface.co/openbmb/MiniCPM-o-5_5)** (28 December) | **not named**: English, Chinese | yes | yes | yes | not said; 72 GB to download | Apache-2.0 |
| [NVIDIA VoiceChat 11B](https://catalog.ngc.nvidia.com/orgs/nim/nvidia/models/nemotron-labs-voicechat) | no | yes | no | yes | not said | research only |
| [PersonaPlex 7B](https://github.com/NVIDIA/PersonaPlex) | not named | yes | not said | not said | not said | NVIDIA's own |
| [LLaDA3.0-Live](https://arxiv.org/html/2612.44721v1) | no | yes | no | yes | not said | not said |

## Sophon-Realtime v2, the one to try

- **What its makers say of its French:** *"Ready for conversation: clear speech, 80–92% of basic questions answered correctly"* (20 spoken questions a language, November), and one
  question asked of v2 on 8 December, answered in French. That is thin: it says it works, not that it is good.
- **How it works:** a voice that answers at once while a larger model (built on Qwen3.8-27B) thinks behind. So it can say *"let me see"* and then the result.
- **Speed, theirs, on one H100:** 0.25 s before the first sound on their page's best case, 0.6 s after short everyday questions for this package.
- **People at once:** 16 to 40 on one 80 GB card for the *older* versions. **For v2: not said.** They also say the voice of one version runs about half as fast on an RTX PRO 6000, our card.
- **To install:** Linux, one graphics card, vLLM 0.30.0 and vllm-omni 0.30.0, no compiling. It speaks OpenAI's *Realtime* protocol.
- **It copies any voice** from a short sample. For a school that is a danger, not a feature: a trial uses its built-in voice only, and a tool of ours would never offer it.

## Parts, if we keep our own chain (hear, think, speak)

- [Smart Turn v3](https://huggingface.co/pipecat-ai/smart-turn-v3) (8 million parameters, BSD-2): hears whether a sentence is finished. Its page doesn't name French.
- [LiveKit's turn detector](https://huggingface.co/livekit/turn-detector): reads the words written down, names French, its own licence.
- This is still where most of our wait is: 1.6 s of 2.4 s was silence ([LIVE_TEACH_EXPORT](LIVE_TEACH_EXPORT_2026-12-29.md)).

## What I conclude

1. **For everyone: our own chain, made faster** (steps 0 and 1 of the plan). It leaves the graphics card to Qwen4 and works for a class.
2. **For one booth, or one evening: Sophon v2 in its 4-bit form.** It replaces MiniCPM-o 5.5 as the experiment: it names French, and it needs a third of the download.
3. **Haru-4B second:** small enough to sit beside Qwen4 on a big card. It isn't said to see or to use tools.

*Not checked:* Qwen3.5-Omni (its pages did not open: whether its weights are public is unclear), Raon-SpeechChat, the quality of any voice.
