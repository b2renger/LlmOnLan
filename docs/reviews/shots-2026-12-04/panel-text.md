### panel-01-presets.png
PRESETS
Set the farm up for a session in one go, picked for this box (NVIDIA RTX PRO 6000 Blackwell Workstation Edition). No preset applied yet: the farm runs with settings of its own. Anything stays yours to change by hand afterwards.
Balanced
The farm as it ships: chat, documents and a bit of everything. The default.
Ollama · gemma4:26b · context Automatic · 2 at once
Download gemma4:26b in the Ollama section first.
Review…
Documents
Questions about documents in Open WebUI (RAG) for the most people: whole documents in the prompt, scanned pages read, documents searched.
Ollama · qwen3:0.6b · context Automatic · 2 at once
Review…
LOL Vibe
Chat and the IDE's coding agent in LOL Vibe for the most people: a model proven with the agent, 64k each, long replies.
llama.cpp · Qwen3.8 27B · UD-IQ2_S · context Automatic · 1 at once
Review…
Computer
The Computer's boxes: pictures, documents, voice, Classify and boards, for the most people at once.
Ollama · qwen3:0.6b · context Automatic · 2 at once
Review…

### panel-02-serving.png
SERVING
qwen3:0.6b
Ollama · qwen3:0.6b
2 people at once · 40k of context each · 0 connected now

### panel-03-ollama.png
Ollama
serving · 1 model · qwen3:0.6b default
Several models to choose from, for a few people at once. These are what this farm serves. The ★ one is what clients auto-select.
Models in a folder the farm could not find · Ollama is run by the Ollama app or a service.
qwen3:0.6b
0.5 GB · 751.63M
★ default
offered
Rename
Stop
Delete
Download a model
an Ollama model name, e.g. gemma4:12b or qwen3.8:14b — downloaded to this box and offered to clients while Ollama is the engine
Download
PEOPLE AND CONTEXT
People served at once, per box
requests each Ollama box runs in parallel — applies after a farm restart
1
2
3
4
6
8
Context window
how much text the model reads at once — bigger fits whole documents, costs VRAM
Automatic — the most this box holds (now 40k)
4k tokens
8k tokens
16k tokens
32k tokens
40k tokens — everything this model can read
Each person gets 40k of context: Ollama gives every request the whole window.
Open WebUI reads attached documents whole.
They apply with Apply changes, at the end of Access below.

### panel-04-llama.cpp.png
llama.cpp
standby · Qwen3.8 27B · UD-IQ2_S chosen
One model, fastest. Quantised KV cache; speculative decoding (MTP) on quants that keep their MTP head. Choose here the model it will serve: Use this downloads it now, and Ollama keeps serving meanwhile. Nothing changes for the people connected until you press Serve with llama.cpp.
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
llama.cpp loads Qwen3.8 27B · UD-IQ2_S: about a minute, and anyone connected waits.
Serve with llama.cpp

### panel-05-vllm.png
vLLM
not installed · Qwen3.6 35B-A3B · NVFP4 chosen
vLLM is an engine made for serving many people at once on a big NVIDIA GPU. On Windows it runs inside WSL, the Linux that comes with Windows. The farm installs it, starts it and stops it.
✓ WSL is installed, with Ubuntu on WSL 2.
✓ Ubuntu sees the GPU: NVIDIA RTX PRO 6000 Blackwell Workstation Edition (96 GB).
✓ 343 GB free for vLLM and its models.
✗ vLLM is not installed on this computer yet: press Install vLLM.
✗ Qwen3.6 35B-A3B · NVFP4 is not downloaded yet: Install vLLM downloads it too.
Checked at 02:33.
Check again
Install vLLM
Downloads vLLM 0.33.0 (about 8 GB) and Qwen3.6 35B-A3B · NVFP4 (23.4 GB) into Ubuntu, in /home/ateliernum/lol-vllm-scratch-none. About 45 minutes on a typical connection. The farm keeps serving while it downloads; a stopped download keeps the files it finished.
Install vLLM
Qwen3.6 35B-A3B · NVFP4
23.4 GB · Default. Sees images. Measured: 24 people at 128k and 48 at 64k on an RTX PRO 6000, 8 at 64k on a DGX Spark.
chosen
Nemotron 3.5 Lightning 30B-A3B · NVFP4
21.6 GB · The most people at 32k (160 on an RTX PRO 6000, 16 on a DGX Spark). Does not see images.
Remove
Qwen3.8 27B · NVFP4
21.9 GB · Drafts ahead and keeps its state in 16 bits: about 155 tok/s alone and 124 each for 30 people on an RTX PRO 6000; with everyone deep in a conversation, 32 people at 32k, 21 at 64k and 11 at 128k passed. Too slow on a DGX Spark.
Remove
Gemma 4 12B · NVFP4
9.3 GB · Google’s Gemma 4 12B, the model that reads scanned pages on Ollama while vLLM serves. Sees images and hears sound in a message. Measured: 16 people at 32k, 8 at 64k on an RTX PRO 6000.
Remove
Qwen3-Omni 30B-A3B · FP8
70.5 GB · Sees images, hears sound in a message and writes down speech; answers in text only. Measured: 20 people at 32k, 10 at 64k on an RTX PRO 6000 (its memory is the limit). A 70 GB download.
Remove
Flint 40B-A2.5B · NVFP4
22.9 GB · Recursive’s model for coding agents. Text only, always thinks. Measured: 40 people at 32k, 20 at 64k on an RTX PRO 6000 (its memory is the limit). Needs vLLM 0.33.0.
Remove
Gemma 4 26B-A4B · NVFP4
18.8 GB · Google’s Gemma 4 26B, for the coding agent: 12 of 15 of LOL Vibe’s agent tasks, level with Flint. Sees images. Measured: 40 people at 32k, 20 at 64k on an RTX PRO 6000 (its memory is the limit).
Remove
Add a model
the name of a model on Hugging Face (owner/name), made for vLLM. Adding only remembers it: press Download, then Use this.
Add
WSL's Linux disk
Ubuntu, 735 GB, in F:\LlmOnLan\wsl\Ubuntu. vLLM and its models are inside it, with everything else kept in Ubuntu. To move it to another drive, give an empty folder there.
Move…
vLLM's log
vLLM's own log, for when something goes wrong. It does not record conversations, but an error line can quote a few words of a reply.
Show the log
Serve with vLLM
Not set up on this computer yet: the list above says what is missing.
Serve with vLLM

### panel-06-access.png
ACCESS
Name users see
on Ollama each model has its own: Rename on its row, in the Ollama section above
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
Changes above apply together — one restart for all of them.
Apply changes

### panel-07-model-storage.png
MODEL STORAGE
Where this farm keeps its models. Choose ONE folder for everything it downloads: llama.cpp's models, document search, speech to text and Ollama's models. An SSD is best: models load from it every time an engine starts. vLLM's models live in WSL's Linux disk, which moves from the vLLM section.
Model files for llama.cpp, document search and drafts
C:\Users\ateliernum\Documents\code\LlmOnLan\farm\.models · 13 GB
Speech to text's models
C:\Users\ateliernum\Documents\code\LlmOnLan\farm\.stt\models · empty
The voice's model
C:\Users\ateliernum\Documents\code\LlmOnLan\farm\.kokoro\src\api\src\models · 0.3 GB
Ollama's models
not found (looked in F:\LlmOnLan\ollama) · run by the Ollama app or a service
Keep everything here
Move here copies what is in the folders above into this folder, checks every copy, switches, and only then deletes the old copies. The farm keeps serving while it copies; at the switch, what uses the files stops for about a minute.
Move here
Use the models in this folder
Looks for .gguf files (llama.cpp), Hugging Face model folders (vLLM) and an Ollama model folder. You pick what to add; it is used where it is, nothing is copied. A folder of WSL's Linux starts with / (like /home/me/models).
Look

### panel-08-plugins.png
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
The Computer’s Trace box sends a picture here to be redrawn as an SVG. Nothing is kept on this farm. Needs a Windows farm with vLLM installed (in WSL); the first Enable downloads 6.7 GB. Uses about 10 GB of GPU memory: when the GPU lacks it, the switch stays on and the job bar says what makes the room (a farm restart, when vLLM serves).
Enable
Blender tools client
runs on each user's machine · not recommended
Recommend

### panel-09-clients-0-of-2-seats-in-use.png
CLIENTS (0) — 0 OF 2 SEATS IN USE
No generation seats in use. A seat frees after 15 min without generating; reading old chats never takes one.
Last hour: 0 generations let in · 0 turned away (all seats in use).
Since the farm started (02:33): 0 generations let in · 0 turned away (all seats in use).
Counts only, kept in the farm's memory and never per person; they reset when the farm restarts.
Capacity is unverified
Ollama on http://‹address›:11500 was already running when the farm started, so the farm's concurrency and KV settings never reached it — the 2 seats above are what this farm is set to, not what the engine does. Set OLLAMA_NUM_PARALLEL=2 OLLAMA_MAX_LOADED_MODELS=1 OLLAMA_FLASH_ATTENTION=1 OLLAMA_KV_CACHE_TYPE=q8_0 on the Ollama service and restart it, or let the farm start Ollama itself.
No clients connected right now (clients need app ≥ 0.1.23 to report presence).

### panel-10-this-box.png
THIS BOX
Hosts 1/1
Proxy up
GPU NVIDIA RTX PRO 6000 Blackwell Workstation Edition
Util 1%
VRAM 75.9/96 GB
