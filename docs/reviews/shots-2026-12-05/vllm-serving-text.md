### vllm-serving-01-job.png
Starting vLLM
vLLM is ready.

### vllm-serving-02-presets.png
PRESETS
Set the farm up for a session in one go, picked for this box (NVIDIA RTX PRO 6000 Blackwell Workstation Edition). No preset applied yet: the farm runs with settings of its own. Anything stays yours to change by hand afterwards.
Balanced
The farm as it ships: chat, documents and a bit of everything. The default.
vLLM · Qwen3.6 35B-A3B · NVFP4 · 128k each · people at once Automatic (about 24, measured)
Review…
Documents
Questions about documents in Open WebUI (RAG) for the most people: whole documents in the prompt, scanned pages read, and documents searched where document search is on.
vLLM · Qwen3.6 35B-A3B · NVFP4 · 64k each · people at once Automatic (about 63, measured)
Review…
LOL Vibe
Chat and the IDE's coding agent in LOL Vibe for the most people: a model proven with the agent, 64k each, long replies.
vLLM · Qwen3.6 35B-A3B · NVFP4 · 64k each · people at once Automatic (about 64, measured)
Review…
Computer
The Computer's boxes: pictures, documents, voice, Classify and boards, for the most people at once.
vLLM · Qwen3.6 35B-A3B · NVFP4 · 32k each · people at once Automatic (about 104, measured)
Review…

### vllm-serving-03-serving.png
SERVING
assistant
vLLM · Gemma 4 12B · NVFP4
2 people at once · 16k of context each · 0 connected now

### vllm-serving-04-ollama.png
Ollama
standby · 1 model · gemma4:12b default
Several models to choose from, for a few people at once. Not served right now — one engine at a time, and vLLM is serving. These stay installed for an engine switch, and document reading uses its model from here.
Models in F:\LlmOnLan\ollama · Ollama is run by the Ollama app or a service.
gemma4:12b
8.0 GB · 11.9B
Delete
Download a model
an Ollama model name, e.g. gemma4:12b or qwen3.8:14b — downloaded to this box and offered to clients while Ollama is the engine
Download
Serve with Ollama
vLLM stops and Ollama loads its model: about a minute, and anyone connected waits.
Serve with Ollama

### vllm-serving-05-llama.cpp.png
llama.cpp
standby · Qwen3.8 27B · UD-IQ2_S chosen
One model, fastest. Quantised KV cache; speculative decoding (MTP) on quants that keep their MTP head. Choose here the model it will serve: Use this downloads it now, and vLLM keeps serving meanwhile. Nothing changes for the people connected until you press Serve with llama.cpp.
Qwen3.8 27B · UD-IQ2_S
7.8 GB · Default. Best speed/quality on a 12 GB card, with headroom to spare.
chosen
downloaded
Ternary Bonsai 2.5 27B · Q2_0
7.9 GB · has MTP head · Better answers than the default at the same size (measured on the PRO 6000), and the fastest for one person with its draft head (MTP). Not yet tried on a 12 GB card.
Use this
Remove
Qwen3.8 27B · UD-IQ2_XXS
6.9 GB · Smallest. Leaves the most VRAM for extra slots or a second model.
Use this
Remove
Qwen3.8 27B · UD-Q2_K_XL
10.6 GB · has MTP head · Highest quality of the three Qwen3.8 27B quants made for a 12 GB card (UD-IQ2_XXS, UD-IQ2_S and this one), and the only one of them that keeps its MTP head, but it fills a 12 GB card.
Use this
Remove
Qwen3.8 27B · NVFP4 + MTP (Blackwell)
14.5 GB · has MTP head · Blackwell cards only (50-series, RTX PRO 6000, DGX Spark): ~45% faster prompt processing, same generation speed. Carries an MTP head too. Needs a 16 GB+ card; on older cards it runs with none of the speed-up.
Use this
Remove
Add a model
paste the link to a .gguf file — on HuggingFace, the file's download link (…/resolve/main/….gguf). Split models (…-00001-of-00003.gguf) work too: paste any part, all parts are fetched. Or the whole path of a .gguf already on this computer (F:\models\….gguf): it is used where it is, nothing is copied.
Add
Adding only remembers it. Press Use this to download it and make it the one llama.cpp will serve.
Serve with llama.cpp
vLLM stops and llama.cpp loads its model: about a minute, and anyone connected waits.
Serve with llama.cpp

### vllm-serving-06-vllm.png
vLLM
serving · Gemma 4 12B · NVFP4 · 2 at 16k
vLLM is an engine made for serving many people at once on a big NVIDIA GPU. On Windows it runs inside WSL, the Linux that comes with Windows. The farm installs it, starts it and stops it.
✓ WSL is installed, with Ubuntu on WSL 2.
✓ Ubuntu sees the GPU: NVIDIA RTX PRO 6000 Blackwell Workstation Edition (96 GB).
✓ vLLM 0.33.0 is installed (in /home/ateliernum/lol-vllm-033).
✓ 343 GB free for vLLM and its models.
Checked at 02:37.
Check again
Qwen3.6 35B-A3B · NVFP4
23.4 GB · Default. Sees images. Measured: 24 people at 128k and 48 at 64k on an RTX PRO 6000, 8 at 64k on a DGX Spark.
downloaded
Use this
Remove
Nemotron 3.5 Lightning 30B-A3B · NVFP4
21.6 GB · The most people at 32k (160 on an RTX PRO 6000, 16 on a DGX Spark). Does not see images.
Download
Remove
Qwen3.8 27B · NVFP4
21.9 GB · Drafts ahead and keeps its state in 16 bits: about 155 tok/s alone and 124 each for 30 people on an RTX PRO 6000; with everyone deep in a conversation, 32 people at 32k, 21 at 64k and 11 at 128k passed. Too slow on a DGX Spark.
downloaded
Use this
Remove
Gemma 4 12B · NVFP4
9.3 GB · Google’s Gemma 4 12B, the model that reads scanned pages on Ollama while vLLM serves. Sees images and hears sound in a message. Measured: 16 people at 32k, 8 at 64k on an RTX PRO 6000.
serving
downloaded
Qwen3-Omni 30B-A3B · FP8
70.5 GB · Sees images, hears sound in a message and writes down speech; answers in text only. Measured: 20 people at 32k, 10 at 64k on an RTX PRO 6000 (its memory is the limit). A 70 GB download.
downloaded
Use this
Remove
Flint 40B-A2.5B · NVFP4
22.9 GB · Recursive’s model for coding agents. Text only, always thinks. Measured: 40 people at 32k, 20 at 64k on an RTX PRO 6000 (its memory is the limit). Needs vLLM 0.33.0.
downloaded
Use this
Remove
Gemma 4 26B-A4B · NVFP4
18.8 GB · Google’s Gemma 4 26B, for the coding agent: 12 of 15 of LOL Vibe’s agent tasks, level with Flint. Sees images. Measured: 40 people at 32k, 20 at 64k on an RTX PRO 6000 (its memory is the limit).
Download
Remove
Add a model
the name of a model on Hugging Face (owner/name), made for vLLM. Adding only remembers it: press Download, then Use this.
Add
PEOPLE AND CONTEXT
People served at once
people who can write to the model at the same time. They share the GPU, so each reply slows as more write at once; past this number one more person is refused until a seat frees, when its holder has been idle for the time set under Access.
Automatic — 10, what the memory holds
1
2
4
8
12
16
24
32
48
64
96
128
Context per person
the longest conversation or document one person can use. A longer context means fewer people fit in the GPU's memory.
8k tokens
16k tokens
32k tokens
64k tokens
128k tokens
256k tokens — everything this model can read
GPU memory for conversations
memory vLLM keeps for everyone's conversations. Automatic is worked out again at each start.
Automatic — what the GPU has free, less the model and a safety margin
3 GB
16 GB
24 GB
32 GB
40 GB
50 GB
60 GB
70 GB
80 GB
Each person gets 16k of context. The memory for conversations holds 1 people at that size. Measured on this card with this model: 16 at 32k when everyone writes at once, ≥ 64 in normal use.
Open WebUI reads the 8 most relevant passages of an attached document, not all of it (that needs 24k each). In the coding agent (clients newer than v0.2.7), Keep going until done writes replies of up to 8k, not 16k, so it can still summarise its history. v0.2.7 and older still ask for 16k replies under Keep going, and at 20k each or less that leaves no room to summarise.
The memory holds only 1 people at 16k: past that, vLLM makes people wait. Lower the people or the context, or give it more memory.
They apply with Apply changes, at the end of Access below.
Run vLLM
Running, from /home/ateliernum/lol-vllm-033.
Stop vLLM
vLLM's log
vLLM's own log, for when something goes wrong. It does not record conversations, but an error line can quote a few words of a reply.
Show the log
PERFORMANCE
115.1 tok/s while generating
Generating now 0 requests
Context cache hits 42%
Context memory used 0%
Context memory 18,707 tokens
All together 76 tok/s
VRAM 89.7/96 GB
GPU 0%
⚠ The memory for conversations holds one person at 16k, fewer than the 2 this farm lets in at once: past 1, people wait. Lower People at once or Context per person, or give vLLM more GPU memory for conversations.

### vllm-serving-07-access.png
ACCESS
Name users see
what appears in the model picker. Renaming takes a few seconds; vLLM keeps running.
Free an idle seat after
a seat nobody generates on goes to the next person — 2 min suits a workshop, 15 min is the default · applies at once
1 min
2 min
3 min
5 min
10 min
15 min
30 min
60 min
Farm password
Not set — anyone on the network can use this farm. Type one to require it (protects chat, document reading, document search, Classify, speech to text, the SVG tracer and the message bus, though OSC tools may still send to osc/… topics; web search, voice and discovery stay open).
Changes above apply together. A new context, memory or model restarts vLLM: about 2 minutes during which nobody can chat. The name, the password and people at once apply in a few seconds, up to a point for people: many more can restart vLLM too, and Apply asks first when it would.
Apply changes

### vllm-serving-08-model-storage.png
MODEL STORAGE
Where this farm keeps its models. Choose ONE folder for everything it downloads: llama.cpp's models, document search, speech to text and Ollama's models. An SSD is best: models load from it every time an engine starts. vLLM's models live in WSL's Linux disk, which moves from the vLLM section.
Model files for llama.cpp, document search and drafts
C:\Users\ateliernum\Documents\code\LlmOnLan\farm\.models · 13 GB
Speech to text's models
C:\Users\ateliernum\Documents\code\LlmOnLan\farm\.stt\models · empty
The voice's model
C:\Users\ateliernum\Documents\code\LlmOnLan\farm\.kokoro\src\api\src\models · 0.3 GB
Ollama's models
F:\LlmOnLan\ollama · 136 GB · run by the Ollama app or a service
Keep everything here
Move here copies what is in the folders above into this folder, checks every copy, switches, and only then deletes the old copies. The farm keeps serving while it copies; at the switch, what uses the files stops for about a minute.
Move here
Use the models in this folder
Looks for .gguf files (llama.cpp), Hugging Face model folders (vLLM) and an Ollama model folder. You pick what to add; it is used where it is, nothing is copied. A folder of WSL's Linux starts with / (like /home/me/models).
Look

### vllm-serving-09-plugins.png
PLUGINS
Web search farm
runs on this box · off
Enable
Voice (TTS) farm
runs on this box · off
Enable
Document OCR farm
runs on this box · off
Enable
Message bus (MQTT · WebSocket · OSC) farm
runs on this box · off
Enable
Document search farm
runs on this box · off
Laptops send the text of their documents here to make them searchable, in many languages, and keep what comes back. Nothing is kept on this farm. Uses about 1.2 GB of GPU memory. Turned off, laptops that use it cannot add documents until it is back.
Enable
Classify (Laya) farm
runs on this box · off
Enable
Speech to text farm
runs on this box · off
Enable
SVG tracer farm
runs on this box · off
The Computer’s Trace box sends a picture here to be redrawn as an SVG. Nothing is kept on this farm. Needs a Windows farm with vLLM installed (in WSL); the first Enable downloads 6.7 GB. Uses about 10 GB of GPU memory: when the GPU lacks it, the switch stays on and the job bar says what makes the room.
Enable
Blender tools client
runs on each user's machine · not recommended
Recommend

### vllm-serving-10-clients-1-of-2-seats-in-use.png
CLIENTS (0) — 1 OF 2 SEATS IN USE
Generation seats: ‹address› (idle 6s) — A seat frees after 15 min without generating; reading old chats never takes one.
Last hour: 13 generations let in · 0 turned away (all seats in use) · 2 stopped before the end (0 before the first word) · fullest: 1 of 2 seats at 02:40 · first word within 0.25 s for half, 2.5 s for 95%.
Since the farm started (02:38): 13 generations let in · 0 turned away (all seats in use) · 2 stopped before the end (0 before the first word) · fullest: 1 of 2 seats at 02:40 · first word within 0.25 s for half, 2.5 s for 95%.
Counts only, kept in the farm's memory and never per person; they reset when the farm restarts.
No clients connected right now (clients need app ≥ 0.1.23 to report presence).

### vllm-serving-11-this-box.png
THIS BOX
Hosts 1/1
Proxy up
GPU NVIDIA RTX PRO 6000 Blackwell Workstation Edition
Util 0%
VRAM 89.7/96 GB
