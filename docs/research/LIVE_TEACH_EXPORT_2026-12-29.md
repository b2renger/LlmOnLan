# Live conversation, teaching a model, exporting an app: what exists (2026-12-29)

Read on 2026-12-29 for [LOCAL_LIVE_PLAN](../plans/LOCAL_LIVE_PLAN.md), [TEACH_A_MODEL_PLAN](../plans/TEACH_A_MODEL_PLAN.md) and
[EXPORT_PROJECT_PLAN](../plans/EXPORT_PROJECT_PLAN.md). **Nothing was downloaded or run.** Every figure is its maker's own unless it
says *ours*. Licences are those the pages state.

## 1. A live conversation

**Ours, measured on 2026-10-09** (DEVLOG, *The voice mode, end to end*): Open WebUI's own call on the farm of the time, from the
end of speech to the first sound, **2.1 to 2.5 s** in French and English (6 runs, graphics card idle, a small 1.5B model).

| Part | Time |
|---|---|
| Waiting to be sure that the person has finished | **1.55 to 1.73 s** |
| Writing the words down (Whisper) | 0.27 to 0.33 s |
| The first sentence of the answer | 0.11 to 0.32 s |
| The first piece of voice (Kokoro) | 0.17 to 0.22 s |

So **about two thirds of the wait is a silence**, not a model (and the model was a small one, of 1.5 billion parameters: a
larger one thinks longer). The Computer's *Converse* waits 0.8 s by default instead; its own
total was never measured.

**One model that does it all**

| | French spoken | Sees | Listens while it speaks | Licence | Size |
|---|---|---|---|---|---|
| [MiniCPM-o 5.5](https://huggingface.co/openbmb/MiniCPM-o-5_5) (28 December) | **not mentioned**: English and Chinese | yes, live | yes, and calls tools | Apache-2.0 | 73 GB, about 25 GB compressed |
| [Qwen3-Omni-30B-A3B](https://huggingface.co/Qwen/Qwen3-Omni-30B-A3B-Instruct) | yes | yes | turn by turn | Apache-2.0 | about 35B; *heard* French well here on vLLM 0.30, its voice not tried |
| [Moshi](https://huggingface.co/kyutai/moshiko-pytorch-bf16) | no | no | yes | CC-BY-4.0 | 8B |
| [PersonaPlex](https://huggingface.co/nvidia/personaplex-7b-v1) | no | no | yes | NVIDIA's | 7B |

MiniCPM-o 5.5 claims 86.4 on FDB v1.5 (GPT-Live-1: 80.1) and 60.0 on FDB v3 (Gemini 4 Live: 59.0), two tests of live
conversation. vLLM's blog gives it 42.8 % of tool calls right on OmniLiveAct. Engines:
[llama.cpp-omni](https://github.com/tc-mb/llama.cpp-omni), one conversation at a time, and
[vLLM-Omni](https://github.com/vllm-project/vllm-omni), up to 8 sessions on two 80 GB cards
([vLLM's blog](https://vllm.ai/blog/2026-12-29-minicpm-o-5-5)).

**Better parts for what we have**

- *Has the person finished?* [LiveKit's turn detector](https://huggingface.co/livekit/turn-detector): French, reads the words, on the
  processor, **its own licence (not read)**. [Smart Turn v3](https://huggingface.co/pipecat-ai/smart-turn-v3): listens to the
  sound, BSD-2, French not confirmed.
- *Words as they are said:* [Kyutai STT en_fr](https://huggingface.co/kyutai/stt-1b-en_fr) (CC-BY-4.0, 0.5 s behind);
  [Voxtral Realtime 4B](https://huggingface.co/mistralai/Voxtral-Mini-4B-Realtime-2602) (Apache-2.0, 6.4 % of French words
  wrong at 0.48 s, 16 GB).
- *A voice:* [Qwen3-TTS 1.7B](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice) (Apache-2.0, French),
  [Kyutai TTS en_fr](https://huggingface.co/kyutai/tts-1.6b-en_fr) (CC-BY-4.0),
  [Chatterbox Multilingual](https://huggingface.co/ResembleAI/chatterbox) (MIT, French).
  [Voxtral TTS](https://huggingface.co/mistralai/Voxtral-4B-TTS-2603) is for non-commercial use only.
- *To learn from:* [Unmute](https://github.com/kyutai-labs/unmute), [Pipecat](https://github.com/pipecat-ai/pipecat),
  [LiveKit Agents](https://github.com/livekit/agents).

## 2. Teaching a model

- **By example, on a laptop:** a model that already sees well, left as it is ([DINOv2](https://github.com/facebookresearch/dinov2) or
  [SigLIP 2](https://github.com/google-research/big_vision), both Apache-2.0), turns each picture into numbers; a new
  picture gets the name of its nearest examples. [DINOv3](https://github.com/facebookresearch/dinov3) is behind a form and its
  own licence. **No source says how many examples are needed:** we would measure it.
- **Teachable Machine:** its [code](https://github.com/googlecreativelab/teachablemachine-community) calls itself an experiment.
  [MediaPipe Model Maker](https://pypi.org/project/mediapipe-model-maker)'s last release is of April 2024. Ideas to borrow,
  not parts to rely on.
- **Boxes around your own objects:** [RF-DETR](https://rfdetr.roboflow.com/latest/learn/train/) learns on one graphics card (its core
  is Apache-2.0, some sizes are not). Pictures needed and time: not stated.
- **Labelling from words, with a score:** [Grounding DINO](https://github.com/IDEA-Research/GroundingDINO) and
  [autodistill](https://github.com/autodistill/autodistill) (Apache-2.0). [SAM 3](https://github.com/facebookresearch/sam3): its
  own licence, behind a form. [X-AnyLabeling](https://github.com/CVHub520/X-AnyLabeling): GPL.
- **Texts:** [SetFit](https://github.com/huggingface/setfit), 8 examples a name. **Sounds:**
  [YAMNet](https://github.com/tensorflow/models) (licence not on its page), [CLAP](https://github.com/LAION-AI/CLAP) (its
  weights' licence not stated).
- **A language model:** [Unsloth](https://github.com/unslothai/unsloth), [TRL](https://github.com/huggingface/trl) (Apache-2.0 cores).
- **Confidence:** a model that sees and speaks is badly placed to say how sure it is: *"notable miscalibration"*
  ([arXiv 2505.20236](https://arxiv.org/abs/2505.20236), abstract read). A number is worth something once it has been checked on
  pictures a person labelled.

## 3. Exporting an app

- **Runs without its maker's tool:** [cables.gl](https://cables.gl/docs/6_2_standalone/4_exporting/exporting): a folder with the page, the
  engine, the graph and the pictures. It needs a small web server: opened from the disk, the page fails.
- **Needs its tool to run:** [ComfyUI](https://docs.comfy.org/development/api-development/workflow-api-format),
  [Node-RED](https://nodered.org/docs/user-guide/projects/),
  [Dify](https://docs.dify.ai/en/use-dify/workspace/app-management),
  [Langflow](https://docs.langflow.org/concepts-flows-import). [Rivet](https://github.com/ironclad/rivet) had a real engine to embed
  and is no longer maintained.
- **Keys:** Dify leaves them out unless asked. Langflow warns that a key typed in a field leaves with the file.
- **One program to double-click:** [Node's single file](https://nodejs.org/api/single-executable-applications.html) is still *active
  development*; Windows shows
  [a warning](https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/)
  for a program it doesn't know.
- **The AI:** [Ollama](https://docs.ollama.com/api/openai-compatibility) and
  [llama-server](https://github.com/ggml-org/llama.cpp/tree/master/tools/server) answer in the same format as our farm. One address,
  one model name, a key if needed.

**Ours, read in the code:** the graph's runner is 19 files (374 KB) and asks nothing of LlmOnLan but a few functions it is given; the
boxes and what they use are 118 files (1.4 MB), with no build step. LlmOnLan is under the MIT licence, so an exported app may carry them.
