### vllm-review-02-presets.png
PRESETS
Set the farm up for a session in one go, picked for this box (NVIDIA RTX PRO 6000 Blackwell Workstation Edition). No preset applied yet: the farm runs with settings of its own. Anything stays yours to change by hand afterwards.
Balanced
The farm as it ships: chat, documents and a bit of everything. The default.
vLLM · Qwen3.6 35B-A3B · NVFP4 · 128k each · people at once Automatic (about 24, measured)
Close
WHY THESE
Qwen3.6 35B-A3B · NVFP4 on vLLM, for 30 people at once (the capacity page's "A class chatting"): Serves 24 (24–27) at 128k, measured: not your 30 (limited by the first word coming too late when everyone starts together); reads images; 28/28 on the spike's coding and reasoning check.
128k each: vLLM's default.
People at once and GPU memory for conversations: Automatic (what was measured on this card, never more than its memory holds).
The plugins as the farm ships them: web search and document reading on, the others off. Document search stays as it is.
WHAT APPLY CHANGES
Model: Gemma 4 12B · NVFP4 → Qwen3.6 35B-A3B · NVFP4
Context per person: 8k → 128k
People at once: 1 → Automatic
GPU memory for conversations: 3 GB → Automatic
Web search: off → on
Document reading (OCR): off → on
Restarts: vLLM restarts once: about 2 minutes during which nobody can chat.
One job: the plugins it turns off, the engine and its settings, then the plugins it turns on. The job bar shows each step.
Apply Balanced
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

