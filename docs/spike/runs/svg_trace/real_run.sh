#!/bin/bash
# SVG_TRACE_PLAN: the SVG tracer's whole run on the PRO 6000 in one command: the steps the DEVLOG of 2026-12-02 (16:48)
# and the review of 2026-12-03 list. From Git Bash, at the repository's root, the live farm at 0 clients and the GPU free
# of anything else (ComfyUI ended):
#   bash docs/spike/runs/svg_trace/real_run.sh <pictures folder> <out folder>
# The pictures folder holds 3-bar-chart.png, 4-flow-diagram.png, 8-technical-drawing.png, their *-intake.jpg (the Image
# box's intake: intake_like.py beside this file, run in the trial venv), r1-sketch-photo.jpg and r2-model-photo.jpg
# (the owner's photos: never committed). The trial root only (plugin_run.js refuses production's); the live farm is
# only read. It stops before starting anything unless the farm has 0 clients and 19 GiB are free (exit 2).
# LOL_FARM_CLOSED=1 when the owner has closed the Farm app for the day: then no answer is expected, the Farm app must
# not be running at the start, and the guard still stops the trial if the farm answers again with a client.
set -u
PICS=${1:?pictures folder}; OUT=${2:?out folder}
mkdir -p "$OUT"
HERE=$(cd "$(dirname "$0")" && pwd); REPO=$(cd "$HERE/../../../.." && pwd)
# --exec, never `--`: `wsl.exe -- …` hands its words to a Linux shell, which expands `$1` inside a `bash -c` and splits
# `pkill -f "bash <path>"` into `pkill -f bash`, which would end every bash in WSL, the live farm's serve.sh included
# (seen 2026-12-03 03:10 with a harmless echo).
inwsl() { MSYS_NO_PATHCONV=1 wsl.exe -d Ubuntu --exec "$@"; }
LROOT=/home/$(inwsl whoami | tr -d '\r')/lol-vllm-033
wslpath_of() { cygpath -m "$1" | sed 's#^\([A-Za-z]\):#/mnt/\L\1#'; }
GUARD=$(wslpath_of "$HERE/guard.sh"); STOP=$(wslpath_of "$REPO/farm/vllm/stop.sh")
say() { echo "[real-run] $(date +%T) $*" | tee -a "$OUT/run.log"; }
# Windows' Node reads the script, the pictures and the out folder, and MSYS_NO_PATHCONV=1 (which keeps $LROOT a WSL
# path) also stops Git Bash converting them: hand them over in Windows form (2026-12-03 10:26, the first real run: Node
# looked for c:\c\Users\...\plugin_run.js).
RUN=$(cygpath -m "$HERE/plugin_run.js"); WOUT=$(cygpath -m "$OUT"); WPICS=$(cygpath -m "$PICS")
# What of the instance is left in WSL: its pid file, a serve.sh leader with LOL_VLLM_INSTANCE=svg, its relay's port.
left() {
  inwsl bash -c 'R=$1; [ -f "$R/run/svg.pgid" ] && echo "pid file: $(cat "$R/run/svg.pgid")";
    for p in $(pgrep -f serve\\.sh); do tr "\0" "\n" < /proc/$p/environ 2>/dev/null | grep -qx LOL_VLLM_INSTANCE=svg && echo "serve.sh of the instance: $p"; done;
    ss -ltn 2>/dev/null | grep -q ":8101 " && echo "port 8101 listening"; true' left "$LROOT"
}
guard() { inwsl env LOL_VLLM_INSTANCE=svg LOL_FARM_CLOSED="${LOL_FARM_CLOSED:-}" bash "$GUARD" >> "$OUT/guard.log" 2>&1 & }
unguard() { inwsl pkill -f "bash $GUARD" 2>/dev/null; true; }

# 0. Only on a quiet, free card.
clients=$(curl -s -m 5 http://127.0.0.1:41997/lol/self | python -c 'import json,sys; print(json.load(sys.stdin)["usage"]["clients"])' 2>/dev/null)
read -r used total < <(nvidia-smi --query-gpu=memory.used,memory.total --format=csv,noheader,nounits | tr -d ',\r' | head -1)
free=$((total - used))
say "live farm clients: ${clients:-no answer}; GPU free ${free} MiB"
if [ "${LOL_FARM_CLOSED:-}" = 1 ] && [ -z "$clients" ]; then
  tasklist //FI "IMAGENAME eq LlmOnLan Farm.exe" 2>/dev/null | grep -qi "LlmOnLan Farm" && { say "stop: LOL_FARM_CLOSED, but the Farm app is running"; exit 2; }
  say "the Farm app is closed (LOL_FARM_CLOSED): no one to disturb"
else
  [ "${clients:-x}" = 0 ] || { say "stop: the live farm has clients or does not answer"; exit 2; }
fi
[ "$free" -ge 19456 ] || { say "stop: under 19 GiB free (the tracer's 10 and document reading's 9): is ComfyUI still on the card?"; exit 2; }
[ -z "$(left)" ] || { say "stop: something of the instance is already there:"; left | tee -a "$OUT/run.log"; exit 2; }

# 1. A whole run: start, pictures (each drawing beside its intake copy), Stop during a photo, a drawing after it, stop.
guard
say "run 1: start, pictures, Stop, stop"
MSYS_NO_PATHCONV=1 node "$RUN" "$LROOT" "$WOUT/run1" \
  "drawing:$WPICS/3-bar-chart.png" "drawing:$WPICS/3-bar-chart-intake.jpg" \
  "drawing:$WPICS/4-flow-diagram.png" "drawing:$WPICS/4-flow-diagram-intake.jpg" \
  "drawing:$WPICS/8-technical-drawing.png" "drawing:$WPICS/8-technical-drawing-intake.jpg" \
  "photo:$WPICS/r1-sketch-photo.jpg" "stop:$WPICS/r2-model-photo.jpg" "drawing:$WPICS/3-bar-chart.png" 2>&1 | tee -a "$OUT/run1.log"
grep -q "MODULE_NOT_FOUND\|Cannot find module" "$OUT/run1.log" && { say "stop: run 1 did not start (see run1.log)"; unguard; exit 3; }
sleep 5
say "after run 1's stop, left in WSL: $(left | tr '\n' ';')"
unguard

# 2. The instance's own log holds no picture, no SVG, no request line (privacy.md).
say "svg.log: $(inwsl bash -c 'f=$1/logs/svg.log; for p in image_url base64 "<svg" "Received request" data:image; do printf "%s=%s " "$p" "$(grep -c -- "$p" "$f")"; done' scan "$LROOT")"

# 3. A held start, then the whole tree killed hard (a Farm app that dies): what does WSL keep?
guard
HOLD=1 MSYS_NO_PATHCONV=1 node "$RUN" "$LROOT" "$WOUT/run2" > "$OUT/run2.log" 2>&1 &
RUN2=$!
# Waits for the hold, a refused start, or the node gone (a crash prints neither line).
for i in $(seq 1 240); do grep -q "holding: this node" "$OUT/run2.log" && break; grep -q "start: {\"ok\":false" "$OUT/run2.log" && break; kill -0 "$RUN2" 2>/dev/null || break; sleep 5; done
NODE=$(sed -n 's/.*holding: this node \([0-9]*\),.*/\1/p' "$OUT/run2.log" | head -1)
if [ -n "$NODE" ]; then
  say "run 2: up; killing the tree of node $NODE"
  taskkill //F //T //PID "$NODE" >> "$OUT/run.log" 2>&1
  sleep 20
  say "20 s after the kill, left in WSL: $(left | tr '\n' ';')"
  inwsl env LOL_VLLM_ROOT="$LROOT" LOL_VLLM_INSTANCE=svg bash "$STOP" >> "$OUT/run.log" 2>&1
  say "after stop.sh: $(left | tr '\n' ';')"
else
  say "run 2 did not come up: $(tail -3 "$OUT/run2.log" | tr '\n' ' ')"
fi
unguard

# 4. The lifecycle suite's step 24 (a fake vLLM, the farm's sizing on the real free memory).
say "lifecycle step 24"
(cd "$REPO/farm" && LOL_VLLM_FAKE=1 node test/vllm-lifecycle.js 24) 2>&1 | tail -8 | tee -a "$OUT/run.log"
say "done; left in WSL: $(left | tr '\n' ';')"
