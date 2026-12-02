#!/bin/bash
# SVG_TRACE_PLAN step 0: serve Unlimited-SVG from the trial root through trial_serve.sh (never production's root).
#   serve.sh <weights folder> <cache GiB> <max requests at once> [2048|default [more vllm serve flags...]]
# Pictures at 2048 x 2048 without tiles through hook/sitecustomize.py; `default` leaves vLLM's own sizes (1024 + 640
# tiles), for the comparison run. No --trust-remote-code: vLLM has the config (deepseek_vl_v2) and the model
# (DeepseekOCRForCausalLM) itself, so none of the repository's Python runs. The card's env: the V1 model runner,
# Triton's non-constexpr globals (the encoder's attention kernel), and the venv's cuDNN first.
# Keep a pipe open on stdin (trial_serve.sh says why). Stop: LOL_VLLM_ROOT=~/lol-vllm-033 bash farm/vllm/stop.sh
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=$HOME/lol-vllm-033
WEIGHTS=$1; CACHE_GIB=$2; SEQS=$3; MODE=${4:-2048}; shift $(( $# < 4 ? $# : 4 ))
export VLLM_USE_V2_MODEL_RUNNER=0 TRITON_ALLOW_NON_CONSTEXPR_GLOBALS=1
CUDNN=$(ls -d "$ROOT"/.venv/lib/python3*/site-packages/nvidia/cudnn/lib | head -1)
export LD_LIBRARY_PATH="$CUDNN${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}"
[ "$MODE" = default ] || export PYTHONPATH="$HERE/../../../../farm/vllm/svg_hook${PYTHONPATH:+:$PYTHONPATH}"
export LOL_VLLM_ROOT="$ROOT" LOL_VLLM_PORT=8190
# --max-num-batched-tokens 2048: a request is ~1,070 prompt tokens (1,057 for the picture), then one token a step. vLLM's
# default 8192 sized its start-up warm-up and FlashInfer's MoE autotune to 8192 tokens, and the start took ~11.2 GiB
# (2026-12-02 14:55: the guard stopped it at 8,699 MiB free).
exec bash "$HERE/../trial_serve.sh" "$WEIGHTS" unlimited-svg 32768 "$CACHE_GIB" \
  --max-num-seqs "$SEQS" --max-num-batched-tokens 2048 --no-enable-prefix-caching --mm-processor-cache-gb 0 \
  --limit-mm-per-prompt '{"image":1}' \
  --compilation-config '{"cudagraph_mode":"FULL_DECODE_ONLY","cudagraph_capture_sizes":[1,2,4,8]}' "$@"
