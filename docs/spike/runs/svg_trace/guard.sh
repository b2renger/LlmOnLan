#!/bin/bash
# SVG_TRACE_PLAN step 0: stops the trial vLLM (the trial root only, through stop.sh) the moment the live farm has a
# client, stops answering (a restart must find its memory free), or the GPU has less free than document reading's
# reserve (vllm.ocrReserveGib, 9 GiB). Runs until the trial server is gone.
#   [LOL_VLLM_INSTANCE=svg] guard.sh [min free MiB, default 9216]   (an instance: the farm plugin's own vLLM, run/svg.pgid)
# LOL_FARM_CLOSED=1: the owner closed the Farm app for the day (2026-12-03: "no use of the farm is scheduled for today"),
# so a farm that does not answer is the expected state; a farm that answers again with a client still stops the trial.
set -u
ROOT=$HOME/lol-vllm-033
MIN_FREE=${1:-9216}
INST=${LOL_VLLM_INSTANCE:-}; NAME=${INST:-vllm}
STOP="$(cd "$(dirname "$0")/../../../.." && pwd)/farm/vllm/stop.sh"
seen=0
while sleep 3; do
  if [ -f "$ROOT/run/$NAME.pgid" ]; then seen=1; elif [ "$seen" = 1 ]; then echo "[guard] $(date -Is) the trial server is gone"; exit 0; fi
  clients=$(curl -s -m 4 http://127.0.0.1:41997/lol/self | python3 -c 'import json,sys; print(json.load(sys.stdin)["usage"]["clients"])' 2>/dev/null)
  read -r used total < <(nvidia-smi --query-gpu=memory.used,memory.total --format=csv,noheader,nounits | tr -d ',' | head -1)
  free=$((total - used))
  why=
  [ -z "$clients" ] && [ "${LOL_FARM_CLOSED:-}" != 1 ] && why="the farm does not answer"
  [ -n "$clients" ] && [ "$clients" != 0 ] && why="$clients client(s) on the farm"
  [ "$free" -lt "$MIN_FREE" ] && why="${why:+$why, }${free} MiB free < $MIN_FREE"
  if [ -n "$why" ]; then
    echo "[guard] $(date -Is) $why: stopping the trial"
    [ "$seen" = 1 ] && LOL_VLLM_ROOT=$ROOT LOL_VLLM_INSTANCE=$INST bash "$STOP"
    exit 1
  fi
done
