#!/bin/bash
# A farm with little room for each person (under 24,576 tokens): the client asks Open WebUI to search a document, not to send it whole
# (RAG_FULL_CONTEXT=false, configBridge.ts). Since 0.13.1 Open WebUI sends any file of up to 50,000 characters whole all the same, unless
# FULL_TEXT_THRESHOLD says less. One 39,000-character document, one question, a stand-in farm that writes down how much text it was sent.
#   bash owui_small_farm_check.sh <open-webui executable or wrapper (owui_doc_check.sh says how)> <empty work folder>
# Ports 8196 and 8197 must be free. PASS: with the client's setting the request stays small, and without it the document goes whole (the
# control: when that line fails, Open WebUI has changed and the setting may no longer be needed). About a minute.
set -u
OWUI=$1; W=$2; HERE=$(cd "$(dirname "$0")" && pwd)
pidOn() { netstat -ano | grep -E "127\.0\.0\.1:$1 .*LISTENING" | awk '{print $NF}' | head -1; }
killOn() { local p; p=$(pidOn $1); [ -n "$p" ] && taskkill //F //T //PID $p >/dev/null 2>&1; }
for p in 8196 8197; do [ -n "$(pidOn $p)" ] && { echo "port $p busy"; exit 1; }; done
LIMIT=$(sed -n "s/^export const SMALL_FARM_WHOLE_FILE = '\([0-9]*\)'.*/\1/p" "$HERE/../../../shell/src/main/configBridge.ts"); [ -n "$LIMIT" ] || { echo "SMALL_FARM_WHOLE_FILE not found in configBridge.ts"; exit 1; }
mkdir -p "$W" && cd "$W" || exit 1
node "$HERE/owui_doc_gen.mjs" 7 780 lockers.txt answers.json > /dev/null; echo "the document: $(wc -c < lockers.txt) characters; the client's limit: $LIMIT"
: > stub.log; node "$HERE/owui_doc_stub.mjs" 8196 stub.log > /dev/null 2>&1 & sleep 2
for mode in none $LIMIT; do
  d=$W/owui-$mode; rm -rf "$d"; mkdir -p "$d"; echo "--- $mode" >> stub.log; [ "$mode" = none ] && extra=() || extra=("FULL_TEXT_THRESHOLD=$mode")
  env DATA_DIR="$d" WEBUI_AUTH=false WEBUI_SECRET_KEY=owui-doc-check ENABLE_PERSISTENT_CONFIG=false ENABLE_VERSION_UPDATE_CHECK=false \
      ENABLE_OLLAMA_API=false ENABLE_OPENAI_API=true OPENAI_API_BASE_URL=http://127.0.0.1:8196/v1 OPENAI_API_KEY=sk-owui-doc-check \
      RAG_FULL_CONTEXT=false RAG_SYSTEM_CONTEXT=false RAG_TOP_K=8 ENABLE_RETRIEVAL_QUERY_GENERATION=false \
      ENABLE_AUTOCOMPLETE_GENERATION=false ENABLE_FOLLOW_UP_GENERATION=false ENABLE_TAGS_GENERATION=false ENABLE_TITLE_GENERATION=false \
      RAG_EMBEDDING_MODEL_AUTO_UPDATE=false HF_HUB_OFFLINE=1 RAG_EMBEDDING_ENGINE=openai RAG_EMBEDDING_MODEL=stub-embed \
      RAG_OPENAI_API_BASE_URL=http://127.0.0.1:8196/v1 RAG_OPENAI_API_KEY=sk-owui-doc-check ${extra[@]+"${extra[@]}"} \
      "$OWUI" serve --host 127.0.0.1 --port 8197 > "owui-$mode.log" 2>&1 &
  for i in $(seq 1 90); do sleep 2; curl -s -m 2 http://127.0.0.1:8197/health | grep -q true && break; done
  node "$HERE/owui_doc_turns.mjs" http://127.0.0.1:8197 qwen36 "turns-$mode" lockers.txt answers.json > "turns-$mode.log" 2>&1 || tail -n 3 "turns-$mode.log"
  killOn 8197; sleep 2
done
killOn 8196
# The characters of the first chat request after a mark: each message is index:role:characters:hash.
sent() { awk -v m="--- $1" '$0==m{f=1;next} /^---/{f=0} f && / chat /{n=0; for(i=1;i<=NF;i++) if (split($i,a,":")>=4 && a[1] ~ /^[0-9]+$/) n+=a[3]; print n; exit}' stub.log; }
a=$(sent none); b=$(sent $LIMIT); echo "sent with the first question: ${a:-nothing} characters without the setting, ${b:-nothing} with it"
[ "${a:-0}" -gt 40000 ] && [ "${b:-99999}" -gt 500 ] && [ "${b:-99999}" -lt 15000 ] && echo PASS || { echo FAIL; exit 1; }
